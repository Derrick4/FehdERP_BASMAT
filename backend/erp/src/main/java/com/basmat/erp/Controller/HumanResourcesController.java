package com.basmat.erp.Controller;

import com.basmat.erp.Entity.HumanResourcesDocument;
import com.basmat.erp.Service.HumanResourcesService;
import com.basmat.erp.dto.HumanResourcesDataRequest;
import com.basmat.erp.dto.HumanResourcesDataResponse;
import com.basmat.erp.dto.HumanResourcesDocumentResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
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

import java.nio.charset.StandardCharsets;

@RestController
@Validated
@RequestMapping("/api/human-resources")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class HumanResourcesController {

    private final HumanResourcesService service;

    @GetMapping
    public HumanResourcesDataResponse getData(Authentication authentication) {
        return service.getData(authentication.getName());
    }

    @PutMapping
    public HumanResourcesDataResponse saveData(
            @Valid @RequestBody HumanResourcesDataRequest request,
            Authentication authentication
    ) {
        return service.saveData(authentication.getName(), request.data());
    }

    @PostMapping(value = "/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<HumanResourcesDocumentResponse> uploadDocument(
            @RequestParam String employeeNumber,
            @RequestParam String type,
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        return ResponseEntity.status(201)
                .cacheControl(CacheControl.noStore())
                .body(service.saveDocument(authentication.getName(), employeeNumber, type, file));
    }

    @GetMapping("/documents/{storageKey}")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable String storageKey,
            Authentication authentication
    ) {
        HumanResourcesDocument document = service.getDocument(authentication.getName(), storageKey).document();
        MediaType contentType = parseMediaType(document.getContentType());
        ByteArrayResource file = new ByteArrayResource(document.getFileData());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(contentType)
                .contentLength(document.getSizeBytes())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(document.getFileName(), StandardCharsets.UTF_8)
                        .build().toString())
                .body(file);
    }

    @DeleteMapping("/documents/{storageKey}")
    public ResponseEntity<Void> deleteDocument(
            @PathVariable String storageKey,
            Authentication authentication
    ) {
        service.deleteDocument(authentication.getName(), storageKey);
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
