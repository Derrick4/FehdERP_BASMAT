package com.basmat.erp.dto;

import java.time.Instant;

public record TenderDocumentResponse(
        String id,
        String tenderReference,
        String originalFileName,
        String contentType,
        long sizeBytes,
        String sectionName,
        Instant uploadedAt
) {}