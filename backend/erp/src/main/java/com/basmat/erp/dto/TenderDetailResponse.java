package com.basmat.erp.dto;

import java.util.List;

public record TenderDetailResponse(
        TenderResponse tender,
        TenderFormDataRequest formData,
        TenderWorkflowDataRequest workflowData,
        List<TenderDocumentResponse> documents
) {}