package com.basmat.erp.Service;

import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.dto.dashboard.DashboardSummaryResponse;
import com.basmat.erp.dto.dashboard.DashboardSummaryResponse.ActivityItem;
import com.basmat.erp.dto.dashboard.DashboardSummaryResponse.DashboardMetrics;
import com.basmat.erp.dto.dashboard.DashboardSummaryResponse.MonthlyRevenue;
import com.basmat.erp.dto.dashboard.DashboardSummaryResponse.ProjectHub;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final int RECENT_ACTIVITY_LIMIT = 8;

    private final TenderRepository tenderRepository;
    private final ConstructionSitesRepository constructionSitesRepository;
    private final InvoiceRepository invoiceRepository;
    private final HumanResourcesDataRepository humanResourcesDataRepository;

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(String authenticatedEmail) {
        YearMonth currentMonth = YearMonth.now();
        List<TenderRecord> tenders = tenderRepository.findAllByOrderByUpdatedAtDesc();
        List<ConstructionSite> projects = constructionSitesRepository.findAllByOrderByCodeAsc();
        List<InvoiceRecord> invoices = invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc();
        String normalizedEmail = authenticatedEmail.trim().toLowerCase(Locale.ROOT);
        JsonNode employees = humanResourcesDataRepository.findByUserEmail(normalizedEmail)
                .map(data -> data.getData().path("employees"))
                .orElse(null);

        long wonTenders = countTenderStatus(tenders, "won");
        long lostTenders = countTenderStatus(tenders, "lost");
        long draftTenders = countTenderStatus(tenders, "draft");
        long underReviewTenders = countTenderStatus(tenders, "under review");
        long categorizedTenderCount = wonTenders + lostTenders + draftTenders + underReviewTenders;
        long otherTenders = Math.max(0L, (long) tenders.size() - categorizedTenderCount);

        BigDecimal activeProjectValue = projects.stream()
                .filter(this::isActiveProject)
                .map(ConstructionSite::getBudget)
                .filter(value -> value != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long activeProjects = projects.stream().filter(this::isActiveProject).count();

        BigDecimal[] revenueByMonth = monthlyRevenue(invoices, currentMonth);
        List<MonthlyRevenue> monthlyRevenue = IntStream.range(0, 12)
                .mapToObj(index -> new MonthlyRevenue(
                        index + 1,
                        java.time.Month.of(index + 1).getDisplayName(TextStyle.SHORT, Locale.ENGLISH),
                        revenueByMonth[index]
                ))
                .toList();

        DashboardMetrics metrics = new DashboardMetrics(
                tenders.size(),
                wonTenders,
                lostTenders,
                draftTenders,
                underReviewTenders,
                otherTenders,
                activeProjects,
                activeProjectValue,
                countEmployees(employees),
                countActiveEmployees(employees),
                revenueByMonth[currentMonth.getMonthValue() - 1],
                currentMonth.getYear(),
                currentMonth.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH) + " " + currentMonth.getYear()
        );

        return new DashboardSummaryResponse(
                metrics,
                monthlyRevenue,
                projectHubs(projects),
                recentActivity(tenders, projects, invoices)
        );
    }

    private long countEmployees(JsonNode employees) {
        return employees != null && employees.isArray() ? employees.size() : 0;
    }

    private long countActiveEmployees(JsonNode employees) {
        if (employees == null || !employees.isArray()) {
            return 0;
        }
        long activeCount = 0;
        for (JsonNode employee : employees) {
            if ("active".equalsIgnoreCase(employee.path("status").asText().trim())) {
                activeCount++;
            }
        }
        return activeCount;
    }

    private long countTenderStatus(List<TenderRecord> tenders, String status) {
        return tenders.stream()
                .filter(tender -> tender.getStatus() != null
                        && status.equalsIgnoreCase(tender.getStatus().trim()))
                .count();
    }

    private boolean isActiveProject(ConstructionSite project) {
        return "Active".equalsIgnoreCase(project.getStatus())
                || "At Risk".equalsIgnoreCase(project.getStatus());
    }

    private BigDecimal[] monthlyRevenue(List<InvoiceRecord> invoices, YearMonth currentMonth) {
        BigDecimal[] amounts = IntStream.range(0, 12)
                .mapToObj(index -> BigDecimal.ZERO)
                .toArray(BigDecimal[]::new);

        // Client invoice gross amounts are the available revenue source in the current data model.
        for (InvoiceRecord invoice : invoices) {
            if (!"Client Invoice".equalsIgnoreCase(invoice.getType())
                    || "Draft".equalsIgnoreCase(invoice.getStatus())
                    || "Rejected".equalsIgnoreCase(invoice.getStatus())) {
                continue;
            }

            try {
                LocalDate submittedDate = LocalDate.parse(invoice.getSubmittedDate());
                if (submittedDate.getYear() == currentMonth.getYear() && invoice.getGrossValue() != null) {
                    int monthIndex = submittedDate.getMonthValue() - 1;
                    amounts[monthIndex] = amounts[monthIndex].add(invoice.getGrossValue());
                }
            } catch (DateTimeParseException ignored) {
                // Legacy invoice rows with non-ISO dates cannot be assigned to a revenue month.
            }
        }
        return amounts;
    }

    private List<ProjectHub> projectHubs(List<ConstructionSite> projects) {
        Map<String, Long> countsByLocation = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for (ConstructionSite project : projects) {
            String location = project.getLocation() == null || project.getLocation().isBlank()
                    ? "Unspecified location"
                    : project.getLocation().trim();
            countsByLocation.merge(location, 1L, Long::sum);
        }
        return countsByLocation.entrySet().stream()
                .map(entry -> new ProjectHub(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparingLong(ProjectHub::projectCount).reversed()
                        .thenComparing(ProjectHub::location, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private List<ActivityItem> recentActivity(
            List<TenderRecord> tenders,
            List<ConstructionSite> projects,
            List<InvoiceRecord> invoices
    ) {
        List<ActivityItem> activity = new ArrayList<>();

        tenders.stream()
                .filter(tender -> tender.getUpdatedAt() != null)
                .forEach(tender -> activity.add(new ActivityItem(
                        "tender",
                        tender.getReference(),
                        "Tender status: " + tender.getStatus() + " — " + tender.getTitle(),
                        tender.getUpdatedAt()
                )));

        projects.stream()
                .filter(project -> !project.getReportReference().isBlank())
                .map(project -> new ActivityItem(
                        "project",
                        project.getReportReference(),
                        "Site report (" + project.getReportStatus() + "): " + project.getName(),
                        parseDate(project.getReportDate())
                ))
                .filter(item -> item.occurredAt() != null)
                .forEach(activity::add);

        invoices.stream()
                .filter(invoice -> invoice.getAuditTrail() != null)
                .forEach(invoice -> invoice.getAuditTrail().stream()
                        .map(entry -> new ActivityItem(
                                "invoice",
                                invoice.getId(),
                                entry.getTitle() + " — " + invoice.getProject(),
                                parseDate(entry.getDate())
                        ))
                        .filter(item -> item.occurredAt() != null)
                        .forEach(activity::add));

        return activity.stream()
                .sorted(Comparator.comparing(ActivityItem::occurredAt).reversed())
                .limit(RECENT_ACTIVITY_LIMIT)
                .toList();
    }

    private Instant parseDate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException ignored) {
            try {
                return LocalDate.parse(value).atStartOfDay(java.time.ZoneOffset.UTC).toInstant();
            } catch (DateTimeParseException invalidDate) {
                return null;
            }
        }
    }
}
