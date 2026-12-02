package com.basmat.erp.Service;

import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Entity.HumanResourcesDocument;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.HumanResourcesDocumentRepository;
import com.basmat.erp.dto.HumanResourcesDataResponse;
import com.basmat.erp.dto.HumanResourcesDocumentResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class HumanResourcesService {

    private static final com.fasterxml.jackson.databind.ObjectMapper HIBERNATE_JSON_MAPPER =
            new com.fasterxml.jackson.databind.ObjectMapper();
    private static final long MAX_DOCUMENT_SIZE = 25L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "doc", "docx", "xls", "xlsx", "png", "jpg", "jpeg", "txt"
    );
    private static final List<String> REQUIRED_ARRAYS = List.of(
            "employees",
            "employeeProfiles",
            "employeeDocuments",
            "employeeTerminations",
            "employeeAuditEntries",
            "masterCategories",
            "masterRecords",
            "onboardingTasks",
            "recruitmentRequisitions",
            "recruitmentCandidates",
            "recruitmentInterviews",
            "recruitmentOnboardingTasks",
            "recruitmentDepartments",
            "offboardingRequests",
            "clearanceCards",
            "settlements",
            "accessRecords",
            "archiveRecords",
            "payrollRuns",
            "payrollCompensation",
            "payrollProcessingDrafts",
            "payrollAttendanceAdjustments",
            "payrollBonuses",
            "payrollUnpaidLeaves",
            "payrollMasterItems",
            "payrollLoans",
            "payrollGosiSettings",
            "payrollEmploymentSettings",
            "payrollSalaryHistory",
            "payrollAuditEvents",
            "costCenters",
            "alertStatuses",
            "alertActionNotes",
            "alertEmailLog"
    );

    private final HumanResourcesDataRepository dataRepository;
    private final HumanResourcesDocumentRepository documentRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public HumanResourcesDataResponse getData(String authenticatedEmail) {
        return dataRepository.findByUserEmail(normalizeEmail(authenticatedEmail))
                .map(data -> new HumanResourcesDataResponse(
                        true,
                        toApiJson(data.getData()),
                        data.getUpdatedAt()
                ))
                .orElseGet(() -> new HumanResourcesDataResponse(false, null, null));
    }

    @Transactional
    public HumanResourcesDataResponse saveData(String authenticatedEmail, JsonNode data) {
        validateData(data);
        String email = normalizeEmail(authenticatedEmail);
        HumanResourcesData record = dataRepository.findByUserEmail(email)
                .orElseGet(HumanResourcesData::new);
        record.setUserEmail(email);
        record.setData(toHibernateJson(data));
        record.setUpdatedAt(java.time.Instant.now());
        HumanResourcesData saved = dataRepository.saveAndFlush(record);
        return new HumanResourcesDataResponse(true, toApiJson(saved.getData()), saved.getUpdatedAt());
    }

    public HumanResourcesDataResponse saveData(String authenticatedEmail, Object requestData) {
        JsonNode data;
        if (requestData instanceof JsonNode jsonNode) {
            data = jsonNode;
        } else if (requestData instanceof String serializedJson) {
            try {
                data = objectMapper.readTree(serializedJson);
            } catch (JacksonException exception) {
                throw new HumanResourcesValidationException(
                        "HR data must be a valid JSON object.",
                        exception
                );
            }
        } else {
            data = objectMapper.valueToTree(requestData);
        }
        return saveData(authenticatedEmail, data);
    }

    @Transactional
    public HumanResourcesDocumentResponse saveDocument(
            String authenticatedEmail,
            String employeeNumber,
            String type,
            MultipartFile file
    ) {
        String email = normalizeEmail(authenticatedEmail);
        String normalizedEmployeeNumber = employeeNumber == null ? "" : employeeNumber.trim();
        String normalizedType = type == null ? "" : type.trim();
        String fileName = safeFileName(file == null ? null : file.getOriginalFilename());

        if (normalizedEmployeeNumber.isEmpty() || normalizedEmployeeNumber.length() > 80) {
            throw new HumanResourcesValidationException("A valid employee number is required.");
        }
        if (normalizedType.isEmpty() || normalizedType.length() > 100) {
            throw new HumanResourcesValidationException("A valid document type is required.");
        }
        if (file == null || file.isEmpty()) {
            throw new HumanResourcesValidationException("Choose a non-empty document to upload.");
        }
        if (file.getSize() > MAX_DOCUMENT_SIZE) {
            throw new HumanResourcesValidationException("HR documents cannot exceed 25 MB.");
        }
        validateExtension(fileName);

        final byte[] fileData;
        try {
            fileData = file.getBytes();
        } catch (IOException exception) {
            throw new HumanResourcesStorageException("The HR document could not be read for storage.", exception);
        }

        String contentType = normalizeContentType(file.getContentType());
        HumanResourcesDocument document = new HumanResourcesDocument();
        document.setStorageKey(UUID.randomUUID().toString());
        document.setUserEmail(email);
        document.setEmployeeNumber(normalizedEmployeeNumber);
        document.setType(normalizedType);
        document.setFileName(fileName);
        document.setContentType(contentType);
        document.setSizeBytes(fileData.length);
        document.setUploadedAt(LocalDate.now(ZoneOffset.UTC));
        document.setFileData(fileData);

        return toDocumentResponse(documentRepository.save(document));
    }

    @Transactional(readOnly = true)
    public DownloadedDocument getDocument(String authenticatedEmail, String storageKey) {
        HumanResourcesDocument document = findDocument(authenticatedEmail, storageKey);
        return new DownloadedDocument(document);
    }

    @Transactional
    public void deleteDocument(String authenticatedEmail, String storageKey) {
        documentRepository.delete(findDocument(authenticatedEmail, storageKey));
    }

    private HumanResourcesDocument findDocument(String authenticatedEmail, String storageKey) {
        if (storageKey == null || storageKey.isBlank() || storageKey.length() > 36) {
            throw new HumanResourcesNotFoundException("HR document not found.");
        }
        return documentRepository.findByStorageKeyAndUserEmail(
                        storageKey,
                        normalizeEmail(authenticatedEmail)
                )
                .orElseThrow(() -> new HumanResourcesNotFoundException("HR document not found."));
    }

    private HumanResourcesDocumentResponse toDocumentResponse(HumanResourcesDocument document) {
        return new HumanResourcesDocumentResponse(
                document.getEmployeeNumber(),
                document.getType(),
                document.getFileName(),
                document.getUploadedAt().toString(),
                document.getStorageKey(),
                document.getContentType(),
                document.getSizeBytes()
        );
    }

    private void validateData(JsonNode data) {
        if (data == null || !data.isObject()) {
            throw new HumanResourcesValidationException("HR data must be a JSON object.");
        }
        for (String field : REQUIRED_ARRAYS) {
            JsonNode value = data.get(field);
            if (value == null || !value.isArray()) {
                throw new HumanResourcesValidationException("HR data field '" + field + "' must be an array.");
            }
            for (JsonNode entry : value) {
                if (!entry.isObject()) {
                    throw new HumanResourcesValidationException(
                            "Every item in HR data field '" + field + "' must be an object."
                    );
                }
            }
        }
        JsonNode alertSettings = data.path("alertSettings");
        if (!data.path("offboardingWizardDraft").isObject()
                || !data.path("offboardingWizardStep").isIntegralNumber()
                || !data.path("alertDaysBeforeExpiry").isNumber()
                || !Double.isFinite(data.path("alertDaysBeforeExpiry").doubleValue())
                || !alertSettings.isObject()
                || !alertSettings.path("probationAlertDays").isNumber()
                || !Double.isFinite(alertSettings.path("probationAlertDays").doubleValue())
                || !alertSettings.path("dailyExpiredAlerts").isBoolean()
                || !alertSettings.path("weeklySummaryEmails").isBoolean()
                || !alertSettings.path("instantEmailNotifications").isBoolean()) {
            throw new HumanResourcesValidationException("HR data is missing required settings or wizard state.");
        }
    }

    private com.fasterxml.jackson.databind.JsonNode toHibernateJson(JsonNode data) {
        try {
            return HIBERNATE_JSON_MAPPER.readTree(data.toString());
        } catch (com.fasterxml.jackson.core.JsonProcessingException exception) {
            throw new HumanResourcesStorageException(
                    "HR data could not be converted for PostgreSQL JSON storage.",
                    exception
            );
        }
    }

    private JsonNode toApiJson(com.fasterxml.jackson.databind.JsonNode data) {
        try {
            return objectMapper.readTree(data.toString());
        } catch (JacksonException exception) {
            throw new HumanResourcesStorageException(
                    "Stored HR data could not be converted for the API response.",
                    exception
            );
        }
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new HumanResourcesValidationException("Authenticated user is required.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String safeFileName(String originalFileName) {
        if (originalFileName == null || originalFileName.isBlank()) {
            throw new HumanResourcesValidationException("The uploaded document must have a file name.");
        }
        String normalized = originalFileName.replace('\\', '/');
        String fileName = normalized.substring(normalized.lastIndexOf('/') + 1).trim();
        if (fileName.isEmpty()
                || fileName.length() > 255
                || fileName.equals(".")
                || fileName.equals("..")
                || fileName.chars().anyMatch(Character::isISOControl)) {
            throw new HumanResourcesValidationException("The uploaded document file name is invalid.");
        }
        return fileName;
    }

    private void validateExtension(String fileName) {
        int extensionSeparator = fileName.lastIndexOf('.');
        String extension = extensionSeparator < 0
                ? ""
                : fileName.substring(extensionSeparator + 1).toLowerCase(Locale.ROOT);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new HumanResourcesValidationException(
                    "Unsupported HR document type. Use PDF, Office, image, or text files."
            );
        }
    }

    private String normalizeContentType(String contentType) {
        if (contentType == null || contentType.isBlank() || contentType.length() > 120) {
            return "application/octet-stream";
        }
        try {
            return MediaType.parseMediaType(contentType).toString();
        } catch (IllegalArgumentException exception) {
            return "application/octet-stream";
        }
    }

    public record DownloadedDocument(HumanResourcesDocument document) {
    }

    public static class HumanResourcesValidationException extends RuntimeException {
        public HumanResourcesValidationException(String message) {
            super(message);
        }

        public HumanResourcesValidationException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    public static class HumanResourcesNotFoundException extends RuntimeException {
        public HumanResourcesNotFoundException(String message) {
            super(message);
        }
    }

    public static class HumanResourcesStorageException extends RuntimeException {
        public HumanResourcesStorageException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
