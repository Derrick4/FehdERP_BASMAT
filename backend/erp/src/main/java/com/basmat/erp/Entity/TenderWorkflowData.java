package com.basmat.erp.Entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "tender_workflow_data")
@Getter
@Setter
@NoArgsConstructor
public class TenderWorkflowData {

    @Id
    private Long tenderId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "tender_id", nullable = false)
    private TenderRecord tender;

    @Column(nullable = false)
    private Integer activeStageIndex = 0;
    @Column(nullable = false)
    private Integer unlockedStageIndex = 0;
    @Column(length = 12)
    private String workflowOutcome;
    @Column(nullable = false)
    private Boolean decisionMatrixSaved = false;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal totalCost = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal totalBidValue = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal grossProfit = BigDecimal.ZERO;
    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal grossProfitPercent = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal vat = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal totalIncludingVat = BigDecimal.ZERO;

    @OneToMany(mappedBy = "workflowData", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TenderWorkflowStage> workflowStages = new ArrayList<>();
    @OneToMany(mappedBy = "workflowData", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TenderDecisionCriterion> decisionCriteria = new ArrayList<>();
    @OneToMany(mappedBy = "workflowData", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TenderBoqItem> boqItems = new ArrayList<>();
    @OneToMany(mappedBy = "workflowData", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TenderTechnicalOfferSection> technicalOfferSections = new ArrayList<>();
    @OneToMany(mappedBy = "workflowData", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TenderTechnicalOfferTemplate> technicalOfferTemplates = new ArrayList<>();
}
