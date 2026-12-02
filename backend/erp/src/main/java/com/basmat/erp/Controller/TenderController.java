package com.basmat.erp.Controller;

import com.basmat.erp.Entity.TenderDocument;
import com.basmat.erp.Service.TenderService;
import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.dto.GeminiReportResponse;
import com.basmat.erp.dto.TenderDetailResponse;
import com.basmat.erp.dto.TenderDocumentResponse;
import com.basmat.erp.dto.TenderResponse;
import com.basmat.erp.dto.TenderUpsertRequest;
import com.basmat.erp.dto.TenderWorkflowDataRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import java.security.Principal;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/tenders")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class TenderController {

    private final TenderService tenderService;
    private final TenderIntelligenceService tenderIntelligenceService;

    @GetMapping
    public List<TenderResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String sector,
            @RequestParam(required = false) String status
    ) {
        return tenderService.list(q, sector, status);
    }

    @GetMapping("/{reference}")
    public TenderDetailResponse get(@PathVariable String reference) {
        return tenderService.get(reference);
    }

    @PostMapping("/{reference}/ai/risk-feasibility")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')")
    public GeminiReportResponse analyzeRiskAndFeasibility(@PathVariable String reference, Principal principal) {
        return tenderIntelligenceService.analyzeRiskAndFeasibility(reference, principal.getName());
    }

    @PostMapping("/{reference}/ai/cost-estimate")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')")
    public GeminiReportResponse estimateCostSheet(@PathVariable String reference, Principal principal) {
        return tenderIntelligenceService.estimateCostSheet(reference, principal.getName());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public ResponseEntity<TenderResponse> create(@Valid @RequestBody TenderUpsertRequest request) {
        return ResponseEntity.status(201).body(tenderService.create(request));
    }

    @PutMapping("/{reference}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public TenderResponse update(
            @PathVariable String reference,
            @Valid @RequestBody TenderUpsertRequest request
    ) {
        return tenderService.update(reference, request);
    }

    @DeleteMapping("/{reference}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PROCUREMENT')")
    public ResponseEntity<Void> delete(@PathVariable String reference) {
        tenderService.delete(reference);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{reference}/workflow-data")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public TenderWorkflowDataRequest saveWorkflowData(
            @PathVariable String reference,
            @RequestBody TenderWorkflowDataRequest workflowData
    ) {
        return tenderService.saveWorkflowData(reference, workflowData);
    }

    @GetMapping("/{reference}/documents")
    public List<TenderDocumentResponse> listDocuments(@PathVariable String reference) {
        return tenderService.documents(reference);
    }

    @PostMapping(value = "/{reference}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public ResponseEntity<TenderDocumentResponse> uploadDocument(
            @PathVariable String reference,
            @RequestParam(defaultValue = "General") String section,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.status(201).body(tenderService.upload(reference, section, file));
    }

    @GetMapping("/{reference}/documents/{documentId}")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable String reference,
            @PathVariable String documentId
    ) {
        TenderService.DownloadedTenderDocument downloaded = tenderService.download(reference, documentId);
        TenderDocument document = downloaded.document();
        return ResponseEntity.ok()
                .contentType(parseMediaType(document.getContentType()))
                .contentLength(document.getSizeBytes())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(document.getOriginalFileName(), StandardCharsets.UTF_8)
                        .build().toString())
                .body(downloaded.resource());
    }

    @DeleteMapping("/{reference}/documents/{documentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public ResponseEntity<Void> deleteDocument(@PathVariable String reference, @PathVariable String documentId) {
        tenderService.deleteDocument(reference, documentId);
        return ResponseEntity.noContent().build();
    }

    private MediaType parseMediaType(String contentType) {
        try {
            return MediaType.parseMediaType(contentType);
        } catch (IllegalArgumentException exception) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }
}