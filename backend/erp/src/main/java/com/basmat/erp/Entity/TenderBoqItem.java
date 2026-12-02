package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "tender_boq_items")
@Getter
@Setter
@NoArgsConstructor
public class TenderBoqItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long rowId;
    @Version
    @Column(nullable = false)
    private Long version;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workflow_data_id", nullable = false)
    private TenderWorkflowData workflowData;
    @Column(name = "item_id", nullable = false, length = 80)
    private String itemId;
    @Column(name = "item_number", nullable = false, length = 80)
    private String itemNumber;
    @Column(name = "tender_reference", nullable = false, length = 40)
    private String tenderReference;
    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;
    @Column(nullable = false, columnDefinition = "text")
    private String description;
    @Column(nullable = false, length = 160)
    private String specialty;
    @Column(nullable = false, length = 240)
    private String vendor;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal quantity;
    @Column(nullable = false, length = 40)
    private String unit;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal unitCost;
    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal margin;
    @Column(nullable = false, length = 16)
    private String risk;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal materialCost;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal laborCost;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal equipmentCost;
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal sellingUnitPrice;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal lineTotal;
}
