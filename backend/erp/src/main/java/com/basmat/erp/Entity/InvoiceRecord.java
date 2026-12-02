package com.basmat.erp.Entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "invoices")
@Getter
@Setter
@NoArgsConstructor
public class InvoiceRecord {

    @Id
    @Column(name = "invoice_id", nullable = false, length = 80)
    private String id;

    @Version
    private Long version;

    @Column(name = "report_month", nullable = false, length = 20)
    private String reportMonth = "";

    @Column(nullable = false, length = 30)
    private String type = "";

    @Column(name = "project_code", nullable = false, length = 80)
    private String projectCode = "";

    @Column(nullable = false, length = 300)
    private String project = "";

    @Column(nullable = false, length = 240)
    private String client = "";

    @Column(nullable = false, length = 120)
    private String period = "";

    @Column(name = "submitted_date", nullable = false, length = 40)
    private String submittedDate = "";

    @Column(nullable = false, length = 80)
    private String gross = "";

    @Column(name = "gross_value", nullable = false, precision = 19, scale = 2)
    private BigDecimal grossValue = BigDecimal.ZERO;

    @Column(nullable = false, length = 80)
    private String deductions = "";

    @Column(length = 80)
    private String vat;

    @Column(name = "net_amount", nullable = false, length = 80)
    private String netAmount = "";

    @Column(name = "net_amount_value", nullable = false, precision = 19, scale = 2)
    private BigDecimal netAmountValue = BigDecimal.ZERO;

    @Column(name = "due_date", nullable = false, length = 40)
    private String dueDate = "";

    @Column(name = "approval_date", length = 40)
    private String approvalDate;

    @Column(nullable = false, length = 30)
    private String status = "Draft";

    private Integer paymentTermsDays;
    private Boolean hasWarning;

    @Column(precision = 19, scale = 2)
    private BigDecimal penalties;

    @Column(length = 40)
    private String paidDate;

    private Integer agingDays;

    @Embedded
    @AttributeOverrides({
            @AttributeOverride(name = "cumulativeGross",
                    column = @Column(name = "details_cumulative_gross", nullable = false, precision = 19, scale = 2)),
            @AttributeOverride(name = "advanceRecovery",
                    column = @Column(name = "details_advance_recovery", nullable = false, precision = 19, scale = 2)),
            @AttributeOverride(name = "retention",
                    column = @Column(name = "details_retention", nullable = false, precision = 19, scale = 2)),
            @AttributeOverride(name = "penalties",
                    column = @Column(name = "details_penalties", precision = 19, scale = 2)),
            @AttributeOverride(name = "vatRate",
                    column = @Column(name = "details_vat_rate", precision = 7, scale = 3))
    })
    private InvoiceDetails details = new InvoiceDetails();

    @ElementCollection
    @CollectionTable(name = "invoice_audit_trail", joinColumns = @JoinColumn(name = "invoice_id"))
    @OrderColumn(name = "display_order")
    private List<InvoiceAuditEntry> auditTrail = new ArrayList<>();

    @Embeddable
    @Getter
    @Setter
    @NoArgsConstructor
    public static class InvoiceDetails {
        @Column(nullable = false, precision = 19, scale = 2)
        private BigDecimal cumulativeGross = BigDecimal.ZERO;

        @Column(nullable = false, precision = 19, scale = 2)
        private BigDecimal advanceRecovery = BigDecimal.ZERO;

        @Column(nullable = false, precision = 19, scale = 2)
        private BigDecimal retention = BigDecimal.ZERO;

        @Column(precision = 19, scale = 2)
        private BigDecimal penalties;

        @Column(precision = 7, scale = 3)
        private BigDecimal vatRate;

        @ElementCollection
        @CollectionTable(name = "invoice_boq_lines", joinColumns = @JoinColumn(name = "invoice_id"))
        @OrderColumn(name = "display_order")
        private List<InvoiceBoqLine> boq = new ArrayList<>();

        @ElementCollection
        @CollectionTable(name = "invoice_documents", joinColumns = @JoinColumn(name = "invoice_id"))
        @OrderColumn(name = "display_order")
        private List<InvoiceDocument> documents = new ArrayList<>();

        @ElementCollection
        @CollectionTable(name = "invoice_detail_audit_trail", joinColumns = @JoinColumn(name = "invoice_id"))
        @OrderColumn(name = "display_order")
        private List<InvoiceAuditEntry> auditTrail = new ArrayList<>();
    }

    @Embeddable
    @Getter
    @Setter
    @NoArgsConstructor
    public static class InvoiceBoqLine {
        @Column(name = "item_number", nullable = false, length = 40)
        private String itemNumber = "";
        @Column(nullable = false, length = 500)
        private String description = "";
        @Column(nullable = false, length = 80)
        private String unit = "";
        @Column(nullable = false, precision = 19, scale = 4)
        private BigDecimal price = BigDecimal.ZERO;
        @Column(name = "previous_quantity", nullable = false, precision = 19, scale = 4)
        private BigDecimal previousQuantity = BigDecimal.ZERO;
        @Column(name = "current_quantity", nullable = false, precision = 19, scale = 4)
        private BigDecimal currentQuantity = BigDecimal.ZERO;
        @Column(name = "cumulative_quantity", nullable = false, precision = 19, scale = 4)
        private BigDecimal cumulativeQuantity = BigDecimal.ZERO;
        @Column(name = "current_amount", nullable = false, precision = 19, scale = 2)
        private BigDecimal currentAmount = BigDecimal.ZERO;
    }

    @Embeddable
    @Getter
    @Setter
    @NoArgsConstructor
    public static class InvoiceDocument {
        @Column(length = 30)
        private String kind;
        @Column(nullable = false, length = 60)
        private String icon = "";
        @Column(nullable = false, length = 120)
        private String title = "";
        @Column(nullable = false, length = 160)
        private String reference = "";
    }

    @Embeddable
    @Getter
    @Setter
    @NoArgsConstructor
    public static class InvoiceAuditEntry {
        @Column(nullable = false, length = 300)
        private String title = "";
        @Column(name = "actor_label", nullable = false, length = 240)
        private String user = "";
        @Column(nullable = false, length = 50)
        private String date = "";
    }
}
