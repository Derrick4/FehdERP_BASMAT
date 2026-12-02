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
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "tender_decision_criteria")
@Getter
@Setter
@NoArgsConstructor
public class TenderDecisionCriterion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workflow_data_id", nullable = false)
    private TenderWorkflowData workflowData;
    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;
    @Column(nullable = false, length = 240)
    private String name;
    @Column(nullable = false, length = 120)
    private String category;
    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal weight;
    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal rating;
    @Column(nullable = false, columnDefinition = "text")
    private String notes;
}
