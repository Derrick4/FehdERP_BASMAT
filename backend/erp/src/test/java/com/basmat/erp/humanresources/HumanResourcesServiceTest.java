package com.basmat.erp.humanresources;

import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Entity.HumanResourcesDocument;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.HumanResourcesDocumentRepository;
import com.basmat.erp.Service.HumanResourcesService;
import com.basmat.erp.dto.HumanResourcesDocumentResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentCaptor.forClass;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class HumanResourcesServiceTest {

    @Mock
    private HumanResourcesDataRepository dataRepository;

    @Mock
    private HumanResourcesDocumentRepository documentRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private HumanResourcesService service;

    @BeforeEach
    void setUp() {
        service = new HumanResourcesService(dataRepository, documentRepository, objectMapper);
    }

    @Test
    void storesTheCompleteSnapshotUnderTheNormalizedAccount() {
        ObjectNode data = completeData();
        when(dataRepository.findByUserEmail("hr@example.com")).thenReturn(Optional.empty());
        when(dataRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.saveData(" HR@Example.com ", data);

        var savedRecord = forClass(HumanResourcesData.class);
        verify(dataRepository).saveAndFlush(savedRecord.capture());
        assertEquals("hr@example.com", savedRecord.getValue().getUserEmail());
        assertEquals(data.toString(), savedRecord.getValue().getData().toString());
    }

    @Test
    void convertsPersistedJacksonDataBackToTheApiJsonTree() throws Exception {
        ObjectNode expectedData = completeData();
        HumanResourcesData storedRecord = new HumanResourcesData();
        storedRecord.setData(new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(expectedData.toString()));
        when(dataRepository.findByUserEmail("hr@example.com")).thenReturn(Optional.of(storedRecord));

        var response = service.getData(" HR@Example.com ");

        assertEquals(expectedData, response.data());
    }

    @Test
    void acceptsAJsonEncodedSnapshotAndStoresItAsAnObject() {
        ObjectNode data = completeData();
        when(dataRepository.findByUserEmail("hr@example.com")).thenReturn(Optional.empty());
        when(dataRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.saveData("hr@example.com", objectMapper.writeValueAsString(data));

        var savedRecord = forClass(HumanResourcesData.class);
        verify(dataRepository).saveAndFlush(savedRecord.capture());
        assertEquals(data.toString(), savedRecord.getValue().getData().toString());
    }

    @Test
    void acceptsAnObjectSnapshotFromTheHttpRequest() {
        ObjectNode data = completeData();
        Object requestData = objectMapper.readValue(objectMapper.writeValueAsString(data), Object.class);
        when(dataRepository.findByUserEmail("hr@example.com")).thenReturn(Optional.empty());
        when(dataRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.saveData("hr@example.com", requestData);

        var savedRecord = forClass(HumanResourcesData.class);
        verify(dataRepository).saveAndFlush(savedRecord.capture());
        assertEquals(data.toString(), savedRecord.getValue().getData().toString());
    }

    @Test
    void rejectsMalformedJsonEncodedSnapshots() {
        assertThrows(
                HumanResourcesService.HumanResourcesValidationException.class,
                () -> service.saveData("hr@example.com", "{\"employees\":")
        );
    }

    @Test
    void rejectsSnapshotsMissingCollections() throws Exception {
        ObjectNode data = objectMapper.createObjectNode();
        data.putArray("employees");

        assertThrows(
                HumanResourcesService.HumanResourcesValidationException.class,
                () -> service.saveData("hr@example.com", data)
        );
    }

    @Test
    void storesDocumentBytesAndReturnsDownloadMetadata() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "passport.pdf",
                "application/pdf",
                new byte[] { 1, 2, 3 }
        );
        when(documentRepository.save(any(HumanResourcesDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        HumanResourcesDocumentResponse response = service.saveDocument(
                " HR@Example.com ",
                " EMP-100 ",
                " Passport ",
                file
        );

        assertEquals("EMP-100", response.employeeNumber());
        assertEquals("passport.pdf", response.fileName());
        assertEquals(3, response.sizeBytes());
        var savedDocument = forClass(HumanResourcesDocument.class);
        verify(documentRepository).save(savedDocument.capture());
        assertEquals("hr@example.com", savedDocument.getValue().getUserEmail());
        assertArrayEquals(new byte[] { 1, 2, 3 }, savedDocument.getValue().getFileData());
    }

    @Test
    void doesNotReturnAnotherAccountsDocument() {
        when(documentRepository.findByStorageKeyAndUserEmail("private-key", "other@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(
                HumanResourcesService.HumanResourcesNotFoundException.class,
                () -> service.getDocument("other@example.com", "private-key")
        );
    }

    private ObjectNode completeData() {
        ObjectNode data = objectMapper.createObjectNode();
        for (String field : new String[] {
                "employees", "employeeProfiles", "employeeDocuments", "employeeTerminations",
                "employeeAuditEntries", "masterCategories", "masterRecords", "onboardingTasks",
                "recruitmentRequisitions", "recruitmentCandidates", "recruitmentInterviews",
                "recruitmentOnboardingTasks", "recruitmentDepartments", "offboardingRequests",
                "clearanceCards", "settlements", "accessRecords", "archiveRecords", "payrollRuns",
                "payrollCompensation", "payrollProcessingDrafts", "payrollAttendanceAdjustments",
                "payrollBonuses", "payrollUnpaidLeaves", "payrollMasterItems", "payrollLoans",
                "payrollGosiSettings", "payrollEmploymentSettings", "payrollSalaryHistory",
                "payrollAuditEvents", "costCenters", "alertStatuses", "alertActionNotes", "alertEmailLog"
        }) {
            data.putArray(field);
        }
        data.putObject("offboardingWizardDraft");
        data.put("offboardingWizardStep", 0);
        data.put("alertDaysBeforeExpiry", 60);
        ObjectNode alertSettings = data.putObject("alertSettings");
        alertSettings.put("probationAlertDays", 15);
        alertSettings.put("dailyExpiredAlerts", true);
        alertSettings.put("weeklySummaryEmails", true);
        alertSettings.put("instantEmailNotifications", true);
        return data;
    }
}
