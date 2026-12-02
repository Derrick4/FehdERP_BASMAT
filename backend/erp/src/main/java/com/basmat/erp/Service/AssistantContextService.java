package com.basmat.erp.Service;

import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.TenderBoqItem;
import com.basmat.erp.Entity.TenderDecisionCriterion;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Entity.TenderWorkflowData;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.TenderRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.fasterxml.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class AssistantContextService {

    private static final Pattern TENDER_REFERENCE =
            Pattern.compile("\\bTND-[A-Z0-9][A-Z0-9-]*\\b", Pattern.CASE_INSENSITIVE);
    private static final int MAX_TENDER_TEXT_LENGTH = 6000;
    private static final int MAX_CONTEXT_RECORDS = 50;

    private final TenderRepository tenderRepository;
    private final ConstructionSitesRepository projectRepository;
    private final InvoiceRepository invoiceRepository;
    private final HumanResourcesDataRepository humanResourcesRepository;

    public AssistantContextService(
            TenderRepository tenderRepository,
            ConstructionSitesRepository projectRepository,
            InvoiceRepository invoiceRepository,
            HumanResourcesDataRepository humanResourcesRepository
    ) {
        this.tenderRepository = tenderRepository;
        this.projectRepository = projectRepository;
        this.invoiceRepository = invoiceRepository;
        this.humanResourcesRepository = humanResourcesRepository;
    }

    @Transactional(readOnly = true)
    public ContextSnapshot buildContext(String prompt, Authentication authentication) {
        Set<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
        String query = prompt.toLowerCase(Locale.ROOT);
        Map<String, Object> context = new LinkedHashMap<>();
        List<String> sources = new ArrayList<>();

        boolean allBusinessData = containsAny(query, "all data", "all records", "database",
                "everything", "entire erp", "whole system", "all modules");
        boolean executiveOverview = allBusinessData
                || containsAny(query, "company", "executive", "kpi", "performance");
        boolean tenderQuestion = executiveOverview || containsAny(query, "tender", "bid", "boq", "procurement");
        boolean projectQuestion = executiveOverview || containsAny(query, "project", "construction", "site",
                "precast", "concrete", "curing", "production", "material", "delay", "progress");
        boolean financialQuestion = executiveOverview || containsAny(query, "financial", "invoice", "payment",
                "budget", "cash flow", "cost", "forecast", "hedge", "price", "payroll");
        boolean hrQuestion = allBusinessData || containsAny(query, "hr", "human resource", "employee",
                "recruitment", "attendance", "payroll", "salary", "candidate");

        if (tenderQuestion && canViewTenderOperations(roles)) {
            addTenders(context, sources, canViewBidValues(roles), prompt);
        }
        if (projectQuestion && canViewProjectOperations(roles)) {
            addProjects(context, sources, canViewBudgets(roles));
        }
        if (financialQuestion && canViewFinancialReports(roles)) {
            addInvoices(context, sources);
        }
        if (hrQuestion && canViewHrAggregates(roles)) {
            addHrAggregates(context, sources, authentication.getName(), canViewPayroll(roles));
        }

        context.put("dataBoundary",
                "Only role-authorized ERP business records and aggregates were retrieved for this authenticated user. "
                        + "No frontend-supplied identity was used. Record detail is capped at "
                        + MAX_CONTEXT_RECORDS + " records per module; counts and supported totals use all rows. "
                        + "The authenticated user's own HR workspace is the only HR workspace included. "
                        + "Credentials, refresh tokens, account-security data, HR document bytes, and uploaded file "
                        + "contents are not sent to the model. The operational business schema is single-company "
                        + "and has no company-ID partition.");
        return new ContextSnapshot(Map.copyOf(context), List.copyOf(sources));
    }

    private void addTenders(
            Map<String, Object> context,
            List<String> sources,
            boolean includeValues,
            String prompt
    ) {
        List<TenderRecord> tenders = tenderRepository.findAllByOrderByUpdatedAtDesc();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        tenders.forEach(tender -> byStatus.merge(label(tender.getStatus()), 1L, Long::sum));
        List<Map<String, Object>> records = tenders.stream().limit(MAX_CONTEXT_RECORDS)
                .map(tender -> {
                    Map<String, Object> record = new LinkedHashMap<>();
                    record.put("reference", tender.getReference());
                    record.put("title", tender.getTitle());
                    record.put("clientAuthority", tender.getClientAuthority());
                    record.put("sector", tender.getSector());
                    record.put("status", tender.getStatus());
                    if (includeValues) {
                        record.put("tenderValue", tender.getTenderValue());
                        record.put("currency", tender.getCurrency());
                    }
                    return record;
                })
                .toList();
        context.put("tenders", Map.of(
                "source", "PostgreSQL tenders table",
                "recordCount", tenders.size(),
                "recordDetailsReturned", records.size(),
                "recordDetailsOmitted", Math.max(0, tenders.size() - records.size()),
                "statusCounts", byStatus,
                "records", records,
                "valuesIncluded", includeValues
        ));
        sources.add("PostgreSQL tenders");
        if (includeValues) {
            Matcher referenceMatcher = TENDER_REFERENCE.matcher(prompt);
            if (referenceMatcher.find()) {
                tenderRepository.findByReference(referenceMatcher.group().toUpperCase(Locale.ROOT))
                        .ifPresent(tender -> addTenderDetails(context, sources, tender));
            }
        }
    }

    private void addTenderDetails(
            Map<String, Object> context,
            List<String> sources,
            TenderRecord tender
    ) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("reference", tender.getReference());
        detail.put("status", tender.getStatus());
        detail.put("currency", tender.getCurrency());
        detail.put("recordedTenderValue", tender.getTenderValue());

        if (tender.getFormData() != null) {
            Map<String, Object> form = new LinkedHashMap<>();
            form.put("scopeDescription", limit(tender.getFormData().getScopeDescription()));
            form.put("submissionDeadline", tender.getFormData().getSubmissionDeadline());
            form.put("siteVisitDate", tender.getFormData().getSiteVisitDate());
            form.put("riskLevel", tender.getFormData().getRiskLevel());
            form.put("recordedWinProbability", tender.getFormData().getWinProbability());
            detail.put("savedTenderRequirements", form);
        }

        TenderWorkflowData workflow = tender.getWorkflowData();
        if (workflow != null) {
            detail.put("workflowOutcome", workflow.getWorkflowOutcome());
            detail.put("activeStageIndex", workflow.getActiveStageIndex());
            detail.put("decisionCriteria", workflow.getDecisionCriteria().stream()
                    .map(this::decisionCriterion).toList());
            detail.put("boqItems", workflow.getBoqItems().stream()
                    .limit(100)
                    .map(this::boqItem)
                    .toList());
            detail.put("technicalOfferSections", workflow.getTechnicalOfferSections().stream()
                    .limit(30)
                    .map(section -> Map.of(
                            "title", label(section.getTitle()),
                            "progressPercent", section.getProgress(),
                            "documentNames", section.getDocuments().stream().limit(20).toList()
                    ))
                    .toList());
            detail.put("savedTechnicalOfferTemplates", workflow.getTechnicalOfferTemplates().stream()
                    .filter(template -> Boolean.TRUE.equals(template.getSaved()))
                    .limit(20)
                    .map(template -> Map.of(
                            "name", label(template.getName()),
                            "draft", limit(template.getDraft())
                    ))
                    .toList());
        } else {
            detail.put("workflowData", "No saved tender workflow or BOQ is available.");
        }
        detail.put("documentContentAvailability",
                "Only structured data saved in PostgreSQL is included. Uploaded document contents are not extracted.");
        context.put("tenderDetail", detail);
        sources.add("PostgreSQL tender form and saved BOQ (requested reference)");
    }

    private Map<String, Object> boqItem(TenderBoqItem item) {
        Map<String, Object> line = new LinkedHashMap<>();
        line.put("description", limit(item.getDescription()));
        line.put("specialty", item.getSpecialty());
        line.put("vendor", item.getVendor());
        line.put("quantity", item.getQuantity());
        line.put("unit", item.getUnit());
        line.put("unitCost", item.getUnitCost());
        line.put("marginPercent", item.getMargin());
        line.put("risk", item.getRisk());
        line.put("materialCostPerUnit", item.getMaterialCost());
        line.put("laborCostPerUnit", item.getLaborCost());
        line.put("equipmentCostPerUnit", item.getEquipmentCost());
        line.put("savedSellingUnitPrice", item.getSellingUnitPrice());
        line.put("savedLineTotal", item.getLineTotal());
        return line;
    }

    private Map<String, Object> decisionCriterion(TenderDecisionCriterion item) {
        Map<String, Object> criterion = new LinkedHashMap<>();
        criterion.put("name", item.getName());
        criterion.put("category", item.getCategory());
        criterion.put("weight", item.getWeight());
        criterion.put("rating", item.getRating());
        criterion.put("notes", limit(item.getNotes()));
        return criterion;
    }

    private String limit(String value) {
        if (value == null) return "";
        return value.length() <= MAX_TENDER_TEXT_LENGTH
                ? value
                : value.substring(0, MAX_TENDER_TEXT_LENGTH);
    }

    private void addProjects(Map<String, Object> context, List<String> sources, boolean includeBudgets) {
        List<ConstructionSite> projects = projectRepository.findAllByOrderByCodeAsc();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        projects.forEach(project -> byStatus.merge(label(project.getStatus()), 1L, Long::sum));
        BigDecimal totalBudget = includeBudgets
                ? projects.stream().map(ConstructionSite::getBudget).filter(value -> value != null)
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                : null;
        BigDecimal totalActualCost = includeBudgets
                ? projects.stream().map(ConstructionSite::getActualCost).filter(value -> value != null)
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                : null;
        List<Map<String, Object>> records = projects.stream()        .limit(MAX_CONTEXT_RECORDS)
                .map(project -> {
                    Map<String, Object> record = new LinkedHashMap<>();
                    record.put("code", project.getCode());
                    record.put("name", project.getName());
            record.put("client", project.getClient());
            record.put("location", project.getLocation());
            record.put("sector", project.getSector());
                    record.put("status", project.getStatus());
                    record.put("progressPercent", project.getProgress());
                    record.put("weightedScheduleProgressPercent", project.getWeightedScheduleProgress());
            record.put("plannedStartDate", project.getPlannedStartDate());
            record.put("handoverDate", project.getHandover());
            record.put("duration", project.getDuration());
            record.put("latestReportDate", project.getReportDate());
            record.put("latestReportStatus", project.getReportStatus());
            record.put("latestReportWeather", project.getReportWeather());
            record.put("reportedWorkforceCount", project.getReportWorkforce());
            record.put("milestoneCount", sizeOf(project.getMilestones()));
            record.put("riskCount", sizeOf(project.getRisks()));
            record.put("materialCount", sizeOf(project.getMaterials()));
            record.put("scheduleActivityCount", sizeOf(project.getScheduleActivities()));
            record.put("scopeDescription", limit(project.getScopeDescription()));
                    if (includeBudgets) {
                        record.put("budget", project.getBudget());
                        record.put("actualCost", project.getActualCost());
                record.put("retentionAmount", project.getRetentionAmount());
                    }
                    return record;
                })
                .toList();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("source", "PostgreSQL construction_sites table");
        data.put("recordCount", projects.size());
        data.put("recordDetailsReturned", records.size());
        data.put("recordDetailsOmitted", Math.max(0, projects.size() - records.size()));
        data.put("statusCounts", byStatus);
        data.put("projects", records);
        if (includeBudgets) {
            data.put("totalRecordedBudget", totalBudget);
            data.put("totalRecordedActualCost", totalActualCost);
        }
        context.put("projects", data);
        sources.add("PostgreSQL construction projects");
    }

    private void addInvoices(Map<String, Object> context, List<String> sources) {
        List<InvoiceRecord> invoices = invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        BigDecimal totalGross = BigDecimal.ZERO;
        BigDecimal totalNet = BigDecimal.ZERO;
        BigDecimal outstandingNet = BigDecimal.ZERO;
        long parseableOutstandingCount = 0;
        for (InvoiceRecord invoice : invoices) {
            byStatus.merge(label(invoice.getStatus()), 1L, Long::sum);
            if (invoice.getGrossValue() != null) totalGross = totalGross.add(invoice.getGrossValue());
            if (invoice.getNetAmountValue() != null) {
                totalNet = totalNet.add(invoice.getNetAmountValue());
                if (!Set.of("Paid", "Rejected", "Draft").contains(invoice.getStatus())) {
                    outstandingNet = outstandingNet.add(invoice.getNetAmountValue());
                    parseableOutstandingCount++;
                }
            }
        }
        List<Map<String, Object>> records = invoices.stream()
                .limit(MAX_CONTEXT_RECORDS)
                .map(this::invoiceRecord)
                .toList();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("source", "PostgreSQL invoices table");
        data.put("recordCount", invoices.size());
        data.put("recordDetailsReturned", records.size());
        data.put("recordDetailsOmitted", Math.max(0, invoices.size() - records.size()));
        data.put("statusCounts", byStatus);
        data.put("grossAmountTotal", totalGross);
        data.put("netAmountTotal", totalNet);
        data.put("outstandingNetAmountForNonDraftUnpaidRecords", outstandingNet);
        data.put("outstandingRecordCount", parseableOutstandingCount);
        data.put("currency", "SAR");
        data.put("records", records);
        context.put("invoices", data);
        sources.add("PostgreSQL invoices (authorized records and aggregates)");
    }

    private int sizeOf(List<?> values) {
        return values == null ? 0 : values.size();
    }

    private Map<String, Object> invoiceRecord(InvoiceRecord invoice) {
        Map<String, Object> record = new LinkedHashMap<>();
        record.put("reference", invoice.getId());
        record.put("reportMonth", invoice.getReportMonth());
        record.put("type", invoice.getType());
        record.put("projectCode", invoice.getProjectCode());
        record.put("project", invoice.getProject());
        record.put("client", invoice.getClient());
        record.put("period", invoice.getPeriod());
        record.put("submittedDate", invoice.getSubmittedDate());
        record.put("dueDate", invoice.getDueDate());
        record.put("approvalDate", invoice.getApprovalDate());
        record.put("status", invoice.getStatus());
        record.put("grossAmount", invoice.getGrossValue());
        record.put("deductions", invoice.getDeductions());
        record.put("vat", invoice.getVat());
        record.put("netAmount", invoice.getNetAmountValue());
        record.put("paymentTermsDays", invoice.getPaymentTermsDays());
        record.put("paidDate", invoice.getPaidDate());
        record.put("agingDays", invoice.getAgingDays());
        record.put("penalties", invoice.getPenalties());
        record.put("warning", invoice.getHasWarning());
        return record;
    }

    private void addHrAggregates(
            Map<String, Object> context,
            List<String> sources,
            String authenticatedEmail,
            boolean includePayroll
    ) {
        humanResourcesRepository.findByUserEmail(authenticatedEmail.trim().toLowerCase(Locale.ROOT))
                .ifPresent(record -> {
                    JsonNode data = record.getData();
                    Map<String, Object> hr = new LinkedHashMap<>();
                    hr.put("scope", "Authenticated account's own HR workspace only; not company-wide.");
                    hr.put("employeeCount", data.path("employees").size());
                    hr.put("recruitmentRequisitionCount", data.path("recruitmentRequisitions").size());
                    hr.put("candidateCount", data.path("recruitmentCandidates").size());
                    hr.put("candidateStatusCounts", countBy(data.path("recruitmentCandidates"), "status"));
                    hr.put("attendanceAdjustmentCount", data.path("payrollAttendanceAdjustments").size());
                    hr.put("recordedOvertimeHours", sum(data.path("payrollAttendanceAdjustments"), "overtimeHours"));
                    hr.put("recordedAbsenceDays", sum(data.path("payrollAttendanceAdjustments"), "absenceDays"));
                    hr.put("recordedLateDays", sum(data.path("payrollAttendanceAdjustments"), "lateDays"));
                    if (includePayroll) {
                        hr.put("payrollRunCount", data.path("payrollRuns").size());
                        hr.put("payrollRunGrossTotal", sum(data.path("payrollRuns"), "grossPay"));
                        hr.put("payrollRunDeductionTotal", sum(data.path("payrollRuns"), "deductions"));
                        hr.put("payrollScope",
                                "Aggregated saved payroll runs only; employee-level compensation is excluded.");
                    }
                    context.put("humanResources", hr);
                    sources.add("Authenticated user's PostgreSQL HR workspace (aggregate only)");
                });
    }

    private Map<String, Long> countBy(JsonNode array, String field) {
        Map<String, Long> counts = new LinkedHashMap<>();
        if (array.isArray()) {
            array.forEach(item -> counts.merge(label(item.path(field).asText("")), 1L, Long::sum));
        }
        return counts;
    }

    private BigDecimal sum(JsonNode array, String field) {
        BigDecimal total = BigDecimal.ZERO;
        if (array.isArray()) {
            for (JsonNode item : array) {
                JsonNode value = item.path(field);
                if (value.isNumber()) total = total.add(value.decimalValue());
            }
        }
        return total;
    }

    private boolean canViewTenderOperations(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "PM", "PROCUREMENT")::contains);
    }

    private boolean canViewBidValues(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "PROCUREMENT")::contains);
    }

    private boolean canViewProjectOperations(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "PM", "PROCUREMENT")::contains);
    }

    private boolean canViewBudgets(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "FINANCE")::contains);
    }

    private boolean canViewFinancialReports(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "FINANCE", "ACCOUNTANT", "FINANCE_TEAM")::contains);
    }

    private boolean canViewHrAggregates(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM")::contains);
    }

    private boolean canViewPayroll(Set<String> roles) {
        return roles.stream().anyMatch(Set.of("ADMIN", "GM", "FINANCE", "ACCOUNTANT")::contains);
    }

    private boolean containsAny(String text, String... words) {
        for (String word : words) if (text.contains(word)) return true;
        return false;
    }

    private String label(String value) {
        return value == null || value.isBlank() ? "Unspecified" : value;
    }

    public record ContextSnapshot(Map<String, Object> data, List<String> sources) {}
}
