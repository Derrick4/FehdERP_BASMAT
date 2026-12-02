package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "ai_reports", indexes = {
        @Index(name = "idx_ai_reports_target_type_date", columnList = "target_reference, report_type, generated_at")
})
@Getter
@Setter
@NoArgsConstructor
public class AiReport {

    @Id
    @Column(length = 36, nullable = false)
    private String id;

    @Column(name = "report_type", nullable = false, length = 30)
    private String reportType;

    @Column(name = "target_reference", nullable = false, length = 80)
    private String targetReference;

    @Column(name = "target_name", nullable = false, length = 300)
    private String targetName;

    @Column(name = "report_title", nullable = false, length = 300)
    private String reportTitle;

    @Column(nullable = false, columnDefinition = "text")
    private String content;

    @Column(name = "financial_analysis", nullable = false, columnDefinition = "text")
    private String financialAnalysis;

    @Column(name = "risk_assessment", nullable = false, columnDefinition = "text")
    private String riskAssessment;

    @Column(nullable = false, columnDefinition = "text")
    private String recommendations;

    @Column(nullable = false, columnDefinition = "text")
    private String sources;

    @Column(nullable = false, columnDefinition = "text")
    private String assumptions;

    @Column(name = "generated_at", nullable = false)
    private Instant generatedAt;

    @Column(name = "created_by", nullable = false, length = 240)
    private String createdBy;
}