package com.basmat.erp.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record TenderResponse(
        Long id,
        String reference,
        String title,
        String clientAuthority,
        String sector,
        String status,
        String currency,
        BigDecimal tenderValue,
        BigDecimal bidBond,
        Integer currentStage,
        Long version,
        Instant createdAt,
        Instant updatedAt
) {}