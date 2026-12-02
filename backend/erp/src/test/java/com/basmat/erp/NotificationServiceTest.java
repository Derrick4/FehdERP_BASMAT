package com.basmat.erp;

import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.NotificationReadState;
import com.basmat.erp.Entity.TenderFormData;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.NotificationReadStateRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.Service.NotificationService;
import com.basmat.erp.dto.notification.NotificationResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    private static final ZoneId BUSINESS_TIME_ZONE = ZoneId.of("Asia/Riyadh");

    @Mock
    private TenderRepository tenderRepository;
    @Mock
    private ConstructionSitesRepository constructionSitesRepository;
    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private HumanResourcesDataRepository humanResourcesDataRepository;
    @Mock
    private NotificationReadStateRepository readStateRepository;

    private NotificationService service;

    @BeforeEach
    void setUp() {
        service = new NotificationService(
                tenderRepository,
                constructionSitesRepository,
                invoiceRepository,
                humanResourcesDataRepository,
                readStateRepository
        );
        when(tenderRepository.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of());
        when(constructionSitesRepository.findAllByOrderByCodeAsc()).thenReturn(List.of());
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of());
        when(humanResourcesDataRepository.findByUserEmail("user@example.com")).thenReturn(Optional.empty());
        when(readStateRepository.findAllByUserEmail("user@example.com")).thenReturn(List.of());
    }

    @Test
    void derivesTenderDeadlineAlertsFromPersistedTenderDataAndPersistsReadStatePerUser() {
        TenderFormData formData = new TenderFormData();
        formData.setSubmissionDeadline(businessDate().plusDays(2).toString());
        TenderRecord tender = TenderRecord.builder()
                .reference("TND-100")
                .title("Road improvement")
                .clientAuthority("City Authority")
                .status("Open")
                .formData(formData)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        when(tenderRepository.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of(tender));
        when(readStateRepository.findByUserEmailAndNotificationId("user@example.com",
                "tender-submission-deadline-TND-100-" + businessDate().plusDays(2)))
                .thenReturn(Optional.empty());

        List<NotificationResponse> notifications = service.getNotifications("USER@example.com");

        assertEquals(1, notifications.size());
        assertEquals("critical", notifications.get(0).severity());
        assertTrue(notifications.get(0).title().contains("due in 2d"));
        assertFalse(notifications.get(0).read());

        service.markRead("USER@example.com", notifications.get(0).id());

        ArgumentCaptor<NotificationReadState> savedState = ArgumentCaptor.forClass(NotificationReadState.class);
        verify(readStateRepository).save(savedState.capture());
        assertEquals("user@example.com", savedState.getValue().getUserEmail());
        assertEquals(notifications.get(0).id(), savedState.getValue().getNotificationId());
    }

    @Test
    void mergesPersistedEmployeeProfileEditsBeforeCreatingExpiryAlerts() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        HumanResourcesData data = new HumanResourcesData();
        data.setData(mapper.readTree("""
                {
                  "employees": [
                    {"number":"EMP-7","name":"Maya","status":"Active","nationality":"Jordanian"}
                  ],
                  "employeeProfiles": [
                    {"employeeNumber":"EMP-7","profile":{"englishName":"Maya Hassan","nationalIdExpiry":"%s"}},
                    {"employeeNumber":"EMP-7","profile":{"passportExpiry":"%s"}}
                  ],
                  "onboardingTasks": [],
                  "recruitmentOnboardingTasks": []
                }
                """.formatted(businessDate().plusDays(8), businessDate().plusDays(20))));
        when(humanResourcesDataRepository.findByUserEmail("user@example.com")).thenReturn(Optional.of(data));

        List<NotificationResponse> notifications = service.getNotifications("user@example.com");

        assertEquals(2, notifications.size());
        assertTrue(notifications.stream().anyMatch(alert ->
                alert.title().contains("Iqama") && alert.title().contains("Maya Hassan")));
        assertTrue(notifications.stream().anyMatch(alert ->
                alert.title().contains("Passport") && alert.title().contains("Maya Hassan")));
        assertTrue(notifications.stream().allMatch(alert -> alert.route().equals("/human-resources")));
    }

    @Test
    void keepsLongOverdueUnpaidInvoicesVisibleButExcludesPaidInvoices() {
        InvoiceRecord overdue = new InvoiceRecord();
        overdue.setId("INV-OVERDUE");
        overdue.setProject("North Road");
        overdue.setStatus("Delayed");
        overdue.setDueDate(businessDate().minusDays(40).toString());

        InvoiceRecord paid = new InvoiceRecord();
        paid.setId("INV-PAID");
        paid.setProject("East Bridge");
        paid.setStatus("Paid");
        paid.setDueDate(businessDate().minusDays(40).toString());

        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of(overdue, paid));

        List<NotificationResponse> notifications = service.getNotifications("user@example.com");

        assertEquals(1, notifications.size());
        assertTrue(notifications.get(0).title().contains("overdue by 40d"));
        assertEquals("critical", notifications.get(0).severity());
        assertEquals("/invoices", notifications.get(0).route());
    }

    private LocalDate businessDate() {
        return LocalDate.now(BUSINESS_TIME_ZONE);
    }
}
