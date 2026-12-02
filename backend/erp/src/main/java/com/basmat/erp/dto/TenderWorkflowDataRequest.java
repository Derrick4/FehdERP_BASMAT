package com.basmat.erp.dto;

import java.math.BigDecimal;
import java.util.List;

public record TenderWorkflowDataRequest(
        Integer activeStageIndex,
        Integer unlockedStageIndex,
        String workflowOutcome,
        Boolean decisionMatrixSaved,
        List<WorkflowStage> workflowStages,
        List<DecisionCriterion> decisionCriteria,
        List<BoqItem> boqItems,
        List<TechnicalOfferSection> technicalOfferSections,
        List<TechnicalOfferTemplate> technicalOfferTemplates,
        BigDecimal totalCost,
        BigDecimal totalBidValue,
        BigDecimal grossProfit,
        BigDecimal grossProfitPercent,
        BigDecimal vat,
        BigDecimal totalIncludingVat
) {
    public record WorkflowStage(Integer stageIndex, List<Boolean> checkedCriteria, Boolean completed) {}

    public record DecisionCriterion(
            String name, String category, BigDecimal weight, BigDecimal rating, String notes
    ) {}

    public record BoqItem(
            String id,
            String description,
            String specialty,
            String vendor,
            BigDecimal quantity,
            String unit,
            BigDecimal unitCost,
            BigDecimal margin,
            String risk,
            BigDecimal materialCost,
            BigDecimal laborCost,
            BigDecimal equipmentCost,
            BigDecimal sellingUnitPrice,
            BigDecimal lineTotal
    ) {}

    public record TechnicalOfferSection(String title, String owner, Integer progress, List<String> documents) {}

    public record TechnicalOfferTemplate(String name, String draft, Boolean saved) {}
}
