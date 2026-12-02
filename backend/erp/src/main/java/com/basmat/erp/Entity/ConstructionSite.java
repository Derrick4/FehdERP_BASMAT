package com.basmat.erp.Entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "construction_sites")
@Getter
@Setter
@NoArgsConstructor
public class ConstructionSite {

    @Id
    @Column(name = "project_code", length = 40, nullable = false)
    private String code;

    @Version
    @Getter(AccessLevel.NONE)
    private Long version;

    @Column(name = "origin_tender_reference", length = 40, unique = true)
    private String originTenderReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "origin_tender_reference", referencedColumnName = "reference",
            insertable = false, updatable = false)
    @Getter(AccessLevel.NONE)
    @Setter(AccessLevel.NONE)
    private TenderRecord originTender;

    @Column(nullable = false, length = 300)
    private String name = "";
    @Column(name = "name_arabic", length = 300)
    private String nameArabic = "";
    @Column(nullable = false, length = 240)
    private String client = "";
    @Column(name = "client_arabic", length = 240)
    private String clientArabic = "";
    @Column(nullable = false, length = 240)
    private String location = "";
    @Column(nullable = false, length = 80)
    private String sector = "";
    @Column(nullable = false, length = 40)
    private String status = "Planning";
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal budget = BigDecimal.ZERO;
    @Column(name = "actual_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal actualCost = BigDecimal.ZERO;
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal progress = BigDecimal.ZERO;
    @Column(nullable = false, length = 240)
    private String manager = "";
    @Column(name = "manager_arabic", length = 240)
    private String managerArabic = "";
    @Column(nullable = false, length = 240)
    private String consultant = "";
    @Column(nullable = false, length = 80)
    private String duration = "";
    @Column(name = "planned_start_date", length = 40)
    private String plannedStartDate = "";
    @Column(nullable = false, length = 40)
    private String handover = "";

    @Column(name = "contract_reference", nullable = false, length = 80)
    private String contractReference = "";
    @Column(name = "contract_signing_date", nullable = false, length = 40)
    private String contractSigningDate = "";
    @Column(name = "contract_terms", nullable = false, columnDefinition = "text")
    private String contractTerms = "";
    @Column(name = "retention_percent", nullable = false, precision = 7, scale = 3)
    private BigDecimal retentionPercent = BigDecimal.ZERO;
    @Column(name = "retention_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal retentionAmount = BigDecimal.ZERO;
    @Column(name = "scope_description", nullable = false, columnDefinition = "text")
    private String scopeDescription = "";
    @Column(name = "scope_arabic_description", nullable = false, columnDefinition = "text")
    private String scopeArabicDescription = "";

    @Column(name = "report_reference", nullable = false, length = 80)
    private String reportReference = "";
    @Column(name = "report_date", nullable = false, length = 40)
    private String reportDate = "";
    @Column(name = "report_project", nullable = false, length = 300)
    private String reportProject = "";
    @Column(name = "report_prepared_by", nullable = false, length = 240)
    private String reportPreparedBy = "";
    @Column(name = "report_temperature", nullable = false)
    private Integer reportTemperature = 0;
    @Column(name = "report_wind_speed", nullable = false)
    private Integer reportWindSpeed = 0;
    @Column(name = "report_weather", nullable = false, length = 80)
    private String reportWeather = "";
    @Column(name = "report_workforce", nullable = false)
    private Integer reportWorkforce = 0;
    @Column(name = "report_consultant_note", nullable = false, columnDefinition = "text")
    private String reportConsultantNote = "";
    @Column(name = "report_next_day_plan", nullable = false, columnDefinition = "text")
    private String reportNextDayPlan = "";
    @Column(name = "report_status", nullable = false, length = 30)
    private String reportStatus = "Submitted";
    @Column(name = "weighted_schedule_progress", nullable = false, precision = 5, scale = 2)
    private BigDecimal weightedScheduleProgress = BigDecimal.ZERO;

    @ElementCollection
    @CollectionTable(name = "construction_site_milestones", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Milestone> milestones = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_team", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<TeamMember> teamMembers = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_boq_items", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<BoqItem> boqItems = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_risks", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Risk> risks = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_change_orders", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<ChangeOrder> changeOrders = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_documents", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<ProjectDocument> documents = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_photos", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<SitePhoto> sitePhotos = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_invoices", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Invoice> invoices = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_invoice_boq_lines", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<InvoiceBoqLine> invoiceBoqLines = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_materials", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Material> materials = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_subcontractors", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Subcontractor> subcontractors = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_observations", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Observation> observations = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_snags", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<SnagItem> snagItems = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_handover_certificates", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<HandoverCertificate> handoverCertificates = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_schedule_activities", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<ScheduleActivity> scheduleActivities = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_report_workforce", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<WorkforceGroup> reportWorkforceBreakdown = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_report_equipment", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<Equipment> reportEquipment = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_report_materials", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<DailyMaterial> reportMaterials = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "construction_site_report_executed_works", joinColumns = @JoinColumn(name = "project_code"))
    @OrderColumn(name = "display_order")
    private List<ExecutedWork> reportExecutedWorks = new ArrayList<>();

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Milestone {
        @Column(name = "milestone_name", nullable = false, length = 300) private String name = "";
        @Column(nullable = false, length = 40) private String date = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class TeamMember {
        @Column(nullable = false, length = 240) private String name = "";
        @Column(nullable = false, length = 160) private String role = "";
        @Column(nullable = false, length = 80) private String phone = "";
        @Column(nullable = false, length = 240) private String email = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class BoqItem {
        @Column(nullable = false, length = 80) private String code = "";
        @Column(nullable = false, columnDefinition = "text") private String description = "";
        @Column(nullable = false, length = 40) private String unit = "";
        @Column(nullable = false, precision = 19, scale = 4) private BigDecimal quantity = BigDecimal.ZERO;
        @Column(name = "unit_price", nullable = false, precision = 19, scale = 4) private BigDecimal unitPrice = BigDecimal.ZERO;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Risk {
        @Column(nullable = false, length = 40) private String level = "";
        @Column(nullable = false, length = 300) private String title = "";
        @Column(nullable = false, columnDefinition = "text") private String description = "";
        @Column(nullable = false, length = 240) private String owner = "";
        @Column(nullable = false, length = 40) private String status = "";
        @Column(nullable = false, length = 120) private String category = "";
        @Column(nullable = false, length = 80) private String probability = "";
        @Column(nullable = false, columnDefinition = "text") private String mitigation = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class ChangeOrder {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(name = "request_date", nullable = false, length = 40) private String requestDate = "";
        @Column(nullable = false, length = 300) private String title = "";
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal amount = BigDecimal.ZERO;
        @Column(name = "extension_days", nullable = false) private Integer extensionDays = 0;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class ProjectDocument {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, length = 120) private String type = "";
        @Column(nullable = false, length = 300) private String subject = "";
        @Column(nullable = false, length = 240) private String sender = "";
        @Column(nullable = false, length = 240) private String recipient = "";
        @Column(nullable = false, length = 40) private String date = "";
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class SitePhoto {
        @Column(nullable = false, length = 300) private String title = "";
        @Column(nullable = false, columnDefinition = "text") private String url = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Invoice {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, length = 30) private String type = "";
        @Column(nullable = false, length = 240) private String party = "";
        @Column(name = "submission_date", nullable = false, length = 40) private String submissionDate = "";
        @Column(name = "due_date", nullable = false, length = 40) private String dueDate = "";
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal gross = BigDecimal.ZERO;
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal deductions = BigDecimal.ZERO;
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal net = BigDecimal.ZERO;
        @Column(nullable = false, length = 30) private String status = "";
        @Column(nullable = false, length = 120) private String period = "";
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal vat = BigDecimal.ZERO;
        @Column(name = "payment_terms_days") private Integer paymentTermsDays = 0;
        @Column(name = "advance_recovery_rate", precision = 7, scale = 3)
        private BigDecimal advanceRecoveryRate = BigDecimal.ZERO;
        @Column(name = "retention_rate", precision = 7, scale = 3)
        private BigDecimal retentionRate = BigDecimal.ZERO;
        @Column(precision = 19, scale = 2) private BigDecimal penalties = BigDecimal.ZERO;
        @Column(name = "vat_rate", precision = 7, scale = 3)
        private BigDecimal vatRate = BigDecimal.ZERO;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class InvoiceBoqLine {
        @Column(name = "invoice_reference", nullable = false, length = 80)
        private String invoiceReference = "";
        @Column(nullable = false, length = 80) private String code = "";
        @Column(nullable = false, columnDefinition = "text") private String description = "";
        @Column(nullable = false, length = 40) private String unit = "";
        @Column(name = "unit_price", nullable = false, precision = 19, scale = 4)
        private BigDecimal unitPrice = BigDecimal.ZERO;
        @Column(name = "previous_quantity", nullable = false, precision = 19, scale = 4)
        private BigDecimal previousQuantity = BigDecimal.ZERO;
        @Column(name = "current_quantity", nullable = false, precision = 19, scale = 4)
        private BigDecimal currentQuantity = BigDecimal.ZERO;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Material {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, length = 300) private String name = "";
        @Column(nullable = false, length = 240) private String supplier = "";
        @Column(nullable = false, length = 80) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Subcontractor {
        @Column(nullable = false, length = 300) private String name = "";
        @Column(nullable = false, length = 160) private String trade = "";
        @Column(nullable = false, precision = 19, scale = 2) private BigDecimal value = BigDecimal.ZERO;
        @Column(nullable = false, precision = 5, scale = 2) private BigDecimal progress = BigDecimal.ZERO;
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Observation {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, length = 120) private String category = "";
        @Column(nullable = false, columnDefinition = "text") private String details = "";
        @Column(nullable = false, length = 60) private String severity = "";
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class SnagItem {
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, columnDefinition = "text") private String description = "";
        @Column(nullable = false, length = 240) private String location = "";
        @Column(name = "responsible_party", nullable = false, length = 240) private String responsibleParty = "";
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class HandoverCertificate {
        @Column(nullable = false, length = 160) private String type = "";
        @Column(nullable = false, length = 80) private String reference = "";
        @Column(nullable = false, columnDefinition = "text") private String notes = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class ScheduleActivity {
        @Column(name = "phase_code", nullable = false, length = 80) private String phaseCode = "";
        @Column(name = "phase_name", nullable = false, length = 300) private String phaseName = "";
        @Column(name = "phase_weight", nullable = false, precision = 5, scale = 2) private BigDecimal phaseWeight = BigDecimal.ZERO;
        @Column(name = "phase_progress", nullable = false, precision = 5, scale = 2) private BigDecimal phaseProgress = BigDecimal.ZERO;
        @Column(name = "activity_code", nullable = false, length = 80) private String code = "";
        @Column(name = "activity_name", nullable = false, length = 300) private String name = "";
        @Column(name = "title_arabic", nullable = false, length = 300) private String titleArabic = "";
        @Column(name = "start_date", nullable = false, length = 40) private String startDate = "";
        @Column(name = "end_date", nullable = false, length = 40) private String endDate = "";
        @Column(name = "actual_start_date", nullable = false, length = 40) private String actualStartDate = "";
        @Column(name = "actual_end_date", nullable = false, length = 40) private String actualEndDate = "";
        @Column(nullable = false) private Integer duration = 0;
        @Column(nullable = false, length = 80) private String dependency = "";
        @Column(nullable = false, length = 240) private String assignee = "";
        @Column(name = "assignee_arabic", nullable = false, length = 240) private String assigneeArabic = "";
        @Column(name = "role_title", nullable = false, length = 160) private String roleTitle = "";
        @Column(nullable = false, precision = 5, scale = 2) private BigDecimal weight = BigDecimal.ZERO;
        @Column(nullable = false, precision = 5, scale = 2) private BigDecimal progress = BigDecimal.ZERO;
        @Column(nullable = false, length = 40) private String status = "";
        @Column(nullable = false) private boolean critical;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class WorkforceGroup {
        @Column(nullable = false, length = 160) private String role = "";
        @Column(nullable = false) private Integer count = 0;
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Equipment {
        @Column(nullable = false, length = 240) private String name = "";
        @Column(nullable = false, precision = 8, scale = 2) private BigDecimal hours = BigDecimal.ZERO;
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class DailyMaterial {
        @Column(nullable = false, length = 240) private String name = "";
        @Column(nullable = false, length = 120) private String quantity = "";
        @Column(nullable = false, length = 240) private String supplier = "";
        @Column(nullable = false, length = 40) private String status = "";
    }

    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class ExecutedWork {
        @Column(nullable = false, columnDefinition = "text") private String description = "";
        @Column(nullable = false, length = 120) private String zone = "";
        @Column(nullable = false, length = 120) private String quantity = "";
        @Column(nullable = false, precision = 5, scale = 2) private BigDecimal progress = BigDecimal.ZERO;
    }
}
