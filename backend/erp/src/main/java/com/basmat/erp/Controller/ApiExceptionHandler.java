package com.basmat.erp.Controller;

import com.basmat.erp.Service.TenderService;
import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.Service.ConstructionSitesService;
import com.basmat.erp.Service.InvoicesService;
import com.basmat.erp.Service.AppPreferencesService;
import com.basmat.erp.Service.HumanResourcesService;
import com.basmat.erp.Service.AiAssistantService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(TenderService.TenderNotFoundException.class)
    public ResponseEntity<Map<String, String>> notFound(TenderService.TenderNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TenderService.TenderConflictException.class)
    public ResponseEntity<Map<String, String>> conflict(TenderService.TenderConflictException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TenderService.TenderValidationException.class)
    public ResponseEntity<Map<String, String>> badRequest(TenderService.TenderValidationException exception) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TenderService.TenderStorageException.class)
    public ResponseEntity<Map<String, String>> storageFailure(TenderService.TenderStorageException exception) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TenderIntelligenceService.GeminiNotConfiguredException.class)
    public ResponseEntity<Map<String, String>> geminiNotConfigured(
            TenderIntelligenceService.GeminiNotConfiguredException exception
    ) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TenderIntelligenceService.GeminiReportException.class)
    public ResponseEntity<Map<String, String>> geminiReportFailure(
            TenderIntelligenceService.GeminiReportException exception
    ) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(AiAssistantService.AssistantRequestException.class)
    public ResponseEntity<Map<String, String>> assistantRequestFailure(
            AiAssistantService.AssistantRequestException exception
    ) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> invalidRequest(MethodArgumentNotValidException exception) {
        String message = exception.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .orElse("Invalid request.");
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> dataConflict() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "A record with these values already exists."));
    }

    @ExceptionHandler(ConstructionSitesService.ConstructionSitesNotFoundException.class)
    public ResponseEntity<Map<String, String>> constructionSiteNotFound(
            ConstructionSitesService.ConstructionSitesNotFoundException exception
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(ConstructionSitesService.ConstructionSitesValidationException.class)
    public ResponseEntity<Map<String, String>> constructionSiteValidation(
            ConstructionSitesService.ConstructionSitesValidationException exception
    ) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(ConstructionSitesService.ConstructionSitesConflictException.class)
    public ResponseEntity<Map<String, String>> constructionSiteConflict(
            ConstructionSitesService.ConstructionSitesConflictException exception
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(InvoicesService.InvoiceNotFoundException.class)
    public ResponseEntity<Map<String, String>> invoiceNotFound(
            InvoicesService.InvoiceNotFoundException exception
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(InvoicesService.InvoiceValidationException.class)
    public ResponseEntity<Map<String, String>> invoiceValidation(
            InvoicesService.InvoiceValidationException exception
    ) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(InvoicesService.InvoiceConflictException.class)
    public ResponseEntity<Map<String, String>> invoiceConflict(
            InvoicesService.InvoiceConflictException exception
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(InvoicesService.InvoiceForbiddenException.class)
    public ResponseEntity<Map<String, String>> invoiceForbidden(
            InvoicesService.InvoiceForbiddenException exception
    ) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(AppPreferencesService.PreferenceValidationException.class)
    public ResponseEntity<Map<String, String>> preferenceValidation(
            AppPreferencesService.PreferenceValidationException exception
    ) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(HumanResourcesService.HumanResourcesValidationException.class)
    public ResponseEntity<Map<String, String>> humanResourcesValidation(
            HumanResourcesService.HumanResourcesValidationException exception
    ) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(HumanResourcesService.HumanResourcesNotFoundException.class)
    public ResponseEntity<Map<String, String>> humanResourcesNotFound(
            HumanResourcesService.HumanResourcesNotFoundException exception
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(HumanResourcesService.HumanResourcesStorageException.class)
    public ResponseEntity<Map<String, String>> humanResourcesStorageFailure(
            HumanResourcesService.HumanResourcesStorageException exception
    ) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("message", exception.getMessage()));
    }
}