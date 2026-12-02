package com.basmat.erp.Service;

import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.NotificationReadState;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.NotificationReadStateRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.dto.notification.NotificationResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private static final long HR_EXPIRY_WINDOW_DAYS = 30;
    private static final long TENDER_DEADLINE_WINDOW_DAYS = 30;
    private static final long INVOICE_DUE_WINDOW_DAYS = 7;
    private static final ZoneId BUSINESS_TIME_ZONE = ZoneId.of("Asia/Riyadh");

    private final TenderRepository tenderRepository;
    private final ConstructionSitesRepository constructionSitesRepository;
    private final InvoiceRepository invoiceRepository;
    private final HumanResourcesDataRepository humanResourcesDataRepository;
    private final NotificationReadStateRepository readStateRepository;

    @Transactional(readOnly = true)
    public List<NotificationResponse> getNotifications(String authenticatedEmail) {
        String email = normalizeEmail(authenticatedEmail);
        Set<String> readIds = new HashSet<>();
        readStateRepository.findAllByUserEmail(email)
                .forEach(state -> readIds.add(state.getNotificationId()));
        return createNotifications(email).stream()
                .sorted(Comparator.comparingInt((Notification alert) -> severityRank(alert.severity()))
                        .thenComparing(Notification::date)
                        .thenComparing(Notification::title, String.CASE_INSENSITIVE_ORDER))
                .map(alert -> new NotificationResponse(
                        alert.id(),
                        alert.title(),
                        alert.message(),
                        alert.date().toString(),
                        alert.severity(),
                        alert.route(),
                        readIds.contains(alert.id())
                ))
                .toList();
    }

    @Transactional
    public void markRead(String authenticatedEmail, String notificationId) {
        String email = normalizeEmail(authenticatedEmail);
        Notification alert = createNotifications(email).stream()
                .filter(item -> item.id().equals(notificationId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found."));
        readStateRepository.findByUserEmailAndNotificationId(email, alert.id())
                .ifPresentOrElse(
                        state -> {
                            if (state.getReadAt() == null) {
                                state.setReadAt(Instant.now());
                                readStateRepository.save(state);
                            }
                        },
                        () -> readStateRepository.save(readState(email, alert.id()))
                );
    }

    @Transactional
    public void markAllRead(String authenticatedEmail) {
        String email = normalizeEmail(authenticatedEmail);
        Set<String> existingIds = new HashSet<>();
        readStateRepository.findAllByUserEmail(email)
                .forEach(state -> existingIds.add(state.getNotificationId()));
        List<NotificationReadState> newStates = createNotifications(email).stream()
                .map(Notification::id)
                .filter(id -> !existingIds.contains(id))
                .map(id -> readState(email, id))
                .toList();
        if (!newStates.isEmpty()) {
            readStateRepository.saveAll(newStates);
        }
    }

    private List<Notification> createNotifications(String email) {
        LocalDate today = today();
        List<Notification> notifications = new ArrayList<>();
        addTenderNotifications(notifications, today);
        addInvoiceNotifications(notifications, today);
        addProjectNotifications(notifications);
        humanResourcesDataRepository.findByUserEmail(email)
                .map(HumanResourcesData::getData)
                .ifPresent(data -> addHumanResourcesNotifications(notifications, data, today));
        return notifications;
    }

    private void addTenderNotifications(List<Notification> notifications, LocalDate today) {
        for (TenderRecord tender : tenderRepository.findAllByOrderByUpdatedAtDesc()) {
            String reference = safe(tender.getReference(), "Tender");
            String title = safe(tender.getTitle(), reference);
            String status = safe(tender.getStatus(), "").toLowerCase(Locale.ROOT);

            if (status.contains("cancellation") && status.contains("pending")) {
                notifications.add(new Notification(
                        notificationId("tender-cancellation", reference, ""),
                        "Cancellation Pending: " + reference,
                        title + " is awaiting cancellation review.",
                        today,
                        "warning",
                        "/tenders"
                ));
            }
            if (status.contains("extension") && status.contains("requested")) {
                notifications.add(new Notification(
                        notificationId("tender-extension", reference, ""),
                        "Extension Requested: " + reference,
                        title + " has an extension request awaiting review.",
                        today,
                        "info",
                        "/tenders"
                ));
            }

            if (Set.of("won", "lost", "cancelled", "canceled", "closed", "rejected").contains(status)) {
                continue;
            }
            if (tender.getFormData() != null) {
                addTenderDeadlineNotification(notifications, reference, title, "submission",
                        tender.getFormData().getSubmissionDeadline(), today);
                addTenderDeadlineNotification(notifications, reference, title, "inquiry",
                        tender.getFormData().getInquiriesDeadline(), today);
            }
        }
    }

    private void addTenderDeadlineNotification(
            List<Notification> notifications,
            String reference,
            String title,
            String deadlineType,
            String deadlineValue,
            LocalDate today
    ) {
        LocalDate dueDate = parseDate(deadlineValue);
        if (dueDate == null) {
            return;
        }
        long daysLeft = ChronoUnit.DAYS.between(today, dueDate);
        if (daysLeft > TENDER_DEADLINE_WINDOW_DAYS) {
            return;
        }
        String timing = daysLeft < 0 ? "overdue by " + Math.abs(daysLeft) + "d"
                : daysLeft == 0 ? "due today" : "due in " + daysLeft + "d";
        notifications.add(new Notification(
                notificationId("tender-" + deadlineType + "-deadline", reference, dueDate.toString()),
                "Tender " + deadlineType + " deadline " + timing + ": " + reference,
                title + " · " + deadlineType + " deadline",
                dueDate,
                daysLeft <= 3 ? "critical" : "warning",
                "/tenders"
        ));
    }

    private void addInvoiceNotifications(List<Notification> notifications, LocalDate today) {
        for (InvoiceRecord invoice : invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()) {
            String status = safe(invoice.getStatus(), "").toLowerCase(Locale.ROOT);
            if (Set.of("draft", "paid", "rejected").contains(status)) {
                continue;
            }
            LocalDate dueDate = parseDate(invoice.getDueDate());
            if (dueDate != null) {
                long daysLeft = ChronoUnit.DAYS.between(today, dueDate);
                if (daysLeft <= INVOICE_DUE_WINDOW_DAYS) {
                    String timing = daysLeft < 0 ? "overdue by " + Math.abs(daysLeft) + "d"
                            : daysLeft == 0 ? "due today" : "due in " + daysLeft + "d";
                    notifications.add(new Notification(
                            notificationId("invoice-due", invoice.getId(), dueDate.toString()),
                            "Invoice " + timing + ": " + safe(invoice.getId(), "Invoice"),
                            safe(invoice.getProject(), "Project not specified") + " · " + status,
                            dueDate,
                            daysLeft < 0 ? "critical" : daysLeft <= 2 ? "warning" : "info",
                            "/invoices"
                    ));
                }
            }

            if (Set.of("submitted", "under review").contains(status)) {
                LocalDate submittedDate = parseDate(invoice.getSubmittedDate());
                if (submittedDate != null && ChronoUnit.DAYS.between(submittedDate, today) >= 3) {
                    notifications.add(new Notification(
                            notificationId("invoice-review", invoice.getId(), status),
                            "Invoice awaiting review: " + safe(invoice.getId(), "Invoice"),
                            safe(invoice.getClient(), "Client not specified") + " · " + status,
                            submittedDate,
                            "info",
                            "/invoices"
                    ));
                }
            }
        }
    }

    private void addProjectNotifications(List<Notification> notifications) {
        for (ConstructionSite project : constructionSitesRepository.findAllByOrderByCodeAsc()) {
            String code = safe(project.getCode(), "project");
            if ("at risk".equalsIgnoreCase(safe(project.getStatus(), "").trim())) {
                notifications.add(new Notification(
                        notificationId("project-risk", code, ""),
                        "Project at risk: " + safe(project.getName(), code),
                        safe(project.getClient(), "Client not specified") + " · " + safe(project.getLocation(), ""),
                        today(),
                        "critical",
                        "/construction-sites"
                ));
            }
        }
    }

    private void addHumanResourcesNotifications(
            List<Notification> notifications,
            JsonNode data,
            LocalDate today
    ) {
        Map<String, JsonNode> employees = new HashMap<>();
        JsonNode employeeRows = data.path("employees");
        if (employeeRows.isArray()) {
            employeeRows.forEach(employee -> {
                String number = employee.path("number").asText("");
                if (!number.isBlank()) {
                    employees.put(number, employee);
                }
            });
        }

        Map<String, ObjectNode> profiles = mergedEmployeeProfiles(data.path("employeeProfiles"));
        for (Map.Entry<String, ObjectNode> entry : profiles.entrySet()) {
            JsonNode employee = employees.get(entry.getKey());
            if (employee == null || Set.of("terminated", "suspended").contains(
                    employee.path("status").asText("").trim().toLowerCase(Locale.ROOT))) {
                continue;
            }
            ObjectNode profile = entry.getValue();
            String employeeName = firstNonBlank(
                    profile.path("englishName").asText(""),
                    profile.path("arabicName").asText(""),
                    employee.path("name").asText(""),
                    entry.getKey()
            );
            boolean nonSaudi = !employee.path("nationality").asText("").toLowerCase(Locale.ROOT).contains("saudi");
            addExpiryNotification(notifications, entry.getKey(), employeeName,
                    nonSaudi ? "Iqama" : "National ID", profile.path("nationalIdExpiry").asText(""), today);
            addExpiryNotification(notifications, entry.getKey(), employeeName,
                    "Passport", profile.path("passportExpiry").asText(""), today);
            addExpiryNotification(notifications, entry.getKey(), employeeName,
                    "Medical insurance", profile.path("medicalExpiry").asText(""), today);
            addExpiryNotification(notifications, entry.getKey(), employeeName,
                    "Professional license", profile.path("licenseExpiry").asText(""), today);
            addExpiryNotification(notifications, entry.getKey(), employeeName,
                    "Probation", profile.path("probationEndDate").asText(""), today);
        }

        addDueTaskNotifications(notifications, data.path("onboardingTasks"), today, false);
        addDueTaskNotifications(notifications, data.path("recruitmentOnboardingTasks"), today, true);
    }

    private void addExpiryNotification(
            List<Notification> notifications,
            String employeeNumber,
            String employeeName,
            String documentType,
            String dateValue,
            LocalDate today
    ) {
        LocalDate expiryDate = parseDate(dateValue);
        if (expiryDate == null) {
            return;
        }
        long daysLeft = ChronoUnit.DAYS.between(today, expiryDate);
        if (daysLeft > HR_EXPIRY_WINDOW_DAYS) {
            return;
        }
        String timing = daysLeft < 0 ? "expired " + Math.abs(daysLeft) + "d ago"
                : daysLeft == 0 ? "expires today" : "expires in " + daysLeft + "d";
        notifications.add(new Notification(
                notificationId("hr-expiry", employeeNumber + "-" + documentType, expiryDate.toString()),
                documentType + " " + timing + ": " + employeeName,
                "Renewal required · " + expiryDate,
                expiryDate,
                daysLeft <= 3 ? "critical" : daysLeft <= 14 ? "warning" : "info",
                "/human-resources"
        ));
    }

    private void addDueTaskNotifications(
            List<Notification> notifications,
            JsonNode tasks,
            LocalDate today,
            boolean recruitment
    ) {
        if (!tasks.isArray()) {
            return;
        }
        for (JsonNode task : tasks) {
            boolean complete = recruitment
                    ? Set.of("completed", "skipped").contains(task.path("status").asText("").toLowerCase(Locale.ROOT))
                    : task.path("completed").asBoolean(false);
            if (complete) {
                continue;
            }
            LocalDate dueDate = parseDate(task.path("dueDate").asText(""));
            if (dueDate == null) {
                continue;
            }
            long daysLeft = ChronoUnit.DAYS.between(today, dueDate);
            if (daysLeft > 7) {
                continue;
            }
            String taskId = firstNonBlank(task.path("id").asText(""), task.path("title").asText("Task"));
            String title = firstNonBlank(task.path("title").asText(""), "Onboarding task");
            notifications.add(new Notification(
                    notificationId(recruitment ? "recruitment-task" : "onboarding-task", taskId, dueDate.toString()),
                    (daysLeft < 0 ? "Overdue" : daysLeft == 0 ? "Due today" : "Due in " + daysLeft + "d")
                            + ": " + title,
                    firstNonBlank(task.path("employeeName").asText(""), "Employee onboarding"),
                    dueDate,
                    daysLeft <= 1 ? "warning" : "info",
                    "/human-resources"
            ));
        }
    }

    private Map<String, ObjectNode> mergedEmployeeProfiles(JsonNode profileRows) {
        Map<String, ObjectNode> profiles = new HashMap<>();
        if (!profileRows.isArray()) {
            return profiles;
        }
        for (JsonNode row : profileRows) {
            String employeeNumber = row.path("employeeNumber").asText("");
            JsonNode sourceProfile = row.path("profile");
            if (employeeNumber.isBlank() || !sourceProfile.isObject()) {
                continue;
            }
            ObjectNode merged = profiles.computeIfAbsent(employeeNumber, ignored -> JsonNodeFactory.instance.objectNode());
            sourceProfile.fields().forEachRemaining(field -> merged.set(field.getKey(), field.getValue()));
        }
        return profiles;
    }

    private NotificationReadState readState(String email, String notificationId) {
        NotificationReadState state = new NotificationReadState();
        state.setUserEmail(email);
        state.setNotificationId(notificationId);
        state.setReadAt(Instant.now());
        return state;
    }

    private LocalDate parseDate(String value) {
        if (value == null || value.isBlank() || "—".equals(value.trim())) {
            return null;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException ignored) {
            return null;
        }
    }

    private LocalDate today() {
        return LocalDate.now(BUSINESS_TIME_ZONE);
    }

    private int severityRank(String severity) {
        return switch (severity) {
            case "critical" -> 0;
            case "warning" -> 1;
            default -> 2;
        };
    }

    private String notificationId(String kind, String source, String discriminator) {
        String id = kind + "-" + slug(source) + (discriminator.isBlank() ? "" : "-" + slug(discriminator));
        return id.substring(0, Math.min(240, id.length()));
    }

    private String slug(String value) {
        return safe(value, "item").replaceAll("[^A-Za-z0-9-]", "-")
                .replaceAll("-{2,}", "-")
                .replaceAll("^-|-$", "");
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Authenticated user is required.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String safe(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank() && !"—".equals(value.trim())) {
                return value.trim();
            }
        }
        return "Not specified";
    }

    private record Notification(
            String id,
            String title,
            String message,
            LocalDate date,
            String severity,
            String route
    ) {}
}
