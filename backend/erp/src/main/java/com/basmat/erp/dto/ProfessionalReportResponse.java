package com.basmat.erp.dto;

import java.time.Instant;
import java.util.List;

public record ProfessionalReportResponse(
        String reportId,
        String reportType,
        String targetReference,
        String targetName,
        String reportTitle,
        String content,
        String financialAnalysis,
        String riskAssessment,
        String recommendations,
        List<GeminiReportSource> sources,
        List<String> assumptions,
        Instant generatedAt,
        String createdBy
) {}