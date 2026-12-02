package com.basmat.erp.dto;

import java.math.BigDecimal;

public record TenderFormDataRequest(
        String referenceNumber,
        String titleAr,
        String titleEn,
        String masterClient,
        String clientAr,
        String clientEn,
        String platform,
        String category,
        String location,
        String sector,
        String scopeDescription,
        BigDecimal estimatedValue,
        String currency,
        BigDecimal initialBond,
        BigDecimal rfpDocumentCost,
        Integer executionDurationMonths,
        String publicationDate,
        String siteVisitDate,
        String inquiriesDeadline,
        String submissionDeadline,
        String envelopeOpeningDate,
        String awardDate,
        String responsibleManager,
        Integer winProbability,
        String riskLevel,
        String initialStatus,
        String supervision
) {}
