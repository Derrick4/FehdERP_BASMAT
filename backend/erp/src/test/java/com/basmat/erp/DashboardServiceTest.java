package com.basmat.erp;

import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.Service.DashboardService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private TenderRepository tenderRepository;

    @Mock
    private ConstructionSitesRepository constructionSitesRepository;

    @Mock
    private InvoiceRepository invoiceRepository;

    @Mock
    private HumanResourcesDataRepository humanResourcesDataRepository;

    private DashboardService service;

    @BeforeEach
    void setUp() {
        service = new DashboardService(
                tenderRepository,
                constructionSitesRepository,
                invoiceRepository,
                humanResourcesDataRepository
        );
        when(tenderRepository.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of());
        when(constructionSitesRepository.findAllByOrderByCodeAsc()).thenReturn(List.of());
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of());
    }

    @Test
    void countsEmployeesFromTheAuthenticatedUsersStoredHrData() throws Exception {
        HumanResourcesData storedData = new HumanResourcesData();
        storedData.setData(new com.fasterxml.jackson.databind.ObjectMapper().readTree("""
                {
                  "employees": [
                    {"status": "Active"},
                    {"status": " active "},
                    {"status": "On Leave"},
                    {"status": "Terminated"}
                  ]
                }
                """));
        when(humanResourcesDataRepository.findByUserEmail("hr@example.com"))
                .thenReturn(Optional.of(storedData));

        var summary = service.getSummary(" HR@Example.com ");

        assertEquals(4, summary.metrics().totalEmployees());
        assertEquals(2, summary.metrics().activeEmployees());
        verify(humanResourcesDataRepository).findByUserEmail("hr@example.com");
    }

    @Test
    void returnsZeroEmployeesWhenTheAuthenticatedAccountHasNoHrData() {
        when(humanResourcesDataRepository.findByUserEmail("hr@example.com"))
                .thenReturn(Optional.empty());

        var summary = service.getSummary("hr@example.com");

        assertEquals(0, summary.metrics().totalEmployees());
        assertEquals(0, summary.metrics().activeEmployees());
    }
}
