package com.basmat.erp.dto;

public record HumanResourcesDocumentResponse(
        String employeeNumber,
        String type,
        String fileName,
        String uploadedAt,
        String storageKey,
        String contentType,
        long sizeBytes
) {
}
