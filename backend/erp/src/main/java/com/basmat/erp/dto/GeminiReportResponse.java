package com.basmat.erp.dto;

import java.util.List;

public record GeminiReportResponse(
		String report,
		List<GeminiReportSource> sources,
		String reportId,
		String reportType,
		String targetReference,
		String targetName,
		String reportTitle,
		String generatedAt,
		String createdBy,
		String financialAnalysis,
		String riskAssessment,
		String recommendations,
		List<String> assumptions
) {
	public GeminiReportResponse(String report, List<GeminiReportSource> sources) {
		this(report, sources, null, null, null, null, null, null, null, "{}", "{}", "[]", List.of());
	}
}
