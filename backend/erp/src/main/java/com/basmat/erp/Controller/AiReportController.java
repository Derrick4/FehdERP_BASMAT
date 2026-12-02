package com.basmat.erp.Controller;

import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.dto.GeminiReportResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/ai-reports")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')")
public class AiReportController {

    private final TenderIntelligenceService tenderIntelligenceService;

    @GetMapping
    public List<GeminiReportResponse> previousReports(
            @RequestParam String targetReference,
            @RequestParam(required = false) String reportType
    ) {
        return tenderIntelligenceService.previousReports(targetReference, reportType);
    }

    @GetMapping("/{targetReference}/{reportId}")
    public GeminiReportResponse previousReport(
            @PathVariable String targetReference,
            @PathVariable String reportId
    ) {
        return tenderIntelligenceService.previousReport(targetReference, reportId);
    }
}