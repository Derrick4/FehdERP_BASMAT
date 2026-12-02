package com.basmat.erp;

import com.basmat.erp.Entity.HumanResourcesData;
import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.TenderBoqItem;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Entity.TenderWorkflowData;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Repository.HumanResourcesDataRepository;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.Service.AssistantContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssistantContextServiceTest {

    @Mock
    private TenderRepository tenderRepository;
    @Mock
    private ConstructionSitesRepository projectRepository;
    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private HumanResourcesDataRepository humanResourcesRepository;

    @InjectMocks
    private AssistantContextService service;

    @Test
    void accountantReceivesInvoiceReportsButNotTenderValuesOrProjectBudgets() {
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of());

        var context = service.buildContext(
                "Company performance: summarize invoice cash flow, tender values and project budgets",
                authentication("ACCOUNTANT")
        );

        assertTrue(context.data().containsKey("invoices"));
        assertFalse(context.data().containsKey("tenders"));
        assertFalse(context.data().containsKey("projects"));
        verify(tenderRepository, never()).findAllByOrderByUpdatedAtDesc();
        verify(projectRepository, never()).findAllByOrderByCodeAsc();
    }

    @Test
    void broadDatabaseQuestionLoadsEveryBusinessModulePermittedForAdmin() {
        when(tenderRepository.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of());
        when(projectRepository.findAllByOrderByCodeAsc()).thenReturn(List.of());
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of());
        when(humanResourcesRepository.findByUserEmail("admin@basmat.sa")).thenReturn(Optional.empty());

        var context = service.buildContext(
                "Show all data in my database",
                authentication("ADMIN")
        );

        assertTrue(context.data().containsKey("tenders"));
        assertTrue(context.data().containsKey("projects"));
        assertTrue(context.data().containsKey("invoices"));
        verify(tenderRepository).findAllByOrderByUpdatedAtDesc();
        verify(projectRepository).findAllByOrderByCodeAsc();
        verify(invoiceRepository).findAllByOrderBySubmittedDateDescIdAsc();
        verify(humanResourcesRepository).findByUserEmail("admin@basmat.sa");
    }

    @Test
    void broadDatabaseQuestionStillRespectsRoleDataBoundaries() {
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of());

        var context = service.buildContext(
                "Show all data in my database",
                authentication("FINANCE_TEAM")
        );

        assertTrue(context.data().containsKey("invoices"));
        assertFalse(context.data().containsKey("tenders"));
        assertFalse(context.data().containsKey("projects"));
        assertFalse(context.data().containsKey("humanResources"));
        verify(tenderRepository, never()).findAllByOrderByUpdatedAtDesc();
        verify(projectRepository, never()).findAllByOrderByCodeAsc();
        verify(humanResourcesRepository, never()).findByUserEmail("finance_team@basmat.sa");
    }

    @Test
    void authorizedFinanceContextIncludesStoredInvoiceRecords() {
        InvoiceRecord invoice = new InvoiceRecord();
        invoice.setId("INV-AI-42");
        invoice.setProjectCode("PRJ-42");
        invoice.setStatus("Approved");
        invoice.setGrossValue(new BigDecimal("1250.00"));
        invoice.setNetAmountValue(new BigDecimal("1100.00"));
        when(invoiceRepository.findAllByOrderBySubmittedDateDescIdAsc()).thenReturn(List.of(invoice));

        var context = service.buildContext(
                "Summarize invoice records",
                authentication("FINANCE_TEAM")
        );

        Map<?, ?> invoiceData = (Map<?, ?>) context.data().get("invoices");
        List<?> records = (List<?>) invoiceData.get("records");
        Map<?, ?> record = (Map<?, ?>) records.get(0);
        assertEquals(1, invoiceData.get("recordCount"));
        assertEquals("INV-AI-42", record.get("reference"));
        assertEquals("PRJ-42", record.get("projectCode"));
        assertEquals(new BigDecimal("1250.00"), record.get("grossAmount"));
    }

    @Test
    void siteEngineerWithoutReportPermissionCannotReadOperationalOrHrData() {
        var context = service.buildContext(
                "Review construction project progress and summarize payroll and invoices",
                authentication("ENGINEER")
        );

        assertFalse(context.data().containsKey("projects"));
        assertFalse(context.data().containsKey("invoices"));
        assertFalse(context.data().containsKey("humanResources"));
        verify(projectRepository, never()).findAllByOrderByCodeAsc();
        verify(invoiceRepository, never()).findAllByOrderBySubmittedDateDescIdAsc();
        verify(humanResourcesRepository, never()).findByUserEmail("engineer@basmat.sa");
    }

    @Test
    void hrContextContainsAggregatesAndNeverIncludesEmployeeOrPayrollIdentifiers() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        HumanResourcesData stored = new HumanResourcesData();
        stored.setData(mapper.readTree("""
                {
                  "employees":[{"name":"Private Employee Name","status":"Active"}],
                  "recruitmentRequisitions":[{}],
                  "recruitmentCandidates":[{"name":"Private Candidate Name","status":"Applied"}],
                  "payrollRuns":[{"grossPay":1000,"deductions":100}],
                  "payrollCompensation":[{"employeeNumber":"SECRET-EMP-1","baseSalary":9000}]
                }
                """));
        when(humanResourcesRepository.findByUserEmail("admin@basmat.sa"))
                .thenReturn(Optional.of(stored));

        var context = service.buildContext(
                "Provide employee recruitment and payroll summary",
                authentication("ADMIN")
        );

        String serialized = mapper.writeValueAsString(context.data());
        assertTrue(serialized.contains("\"employeeCount\":1"));
        assertTrue(serialized.contains("\"payrollRunGrossTotal\":1000"));
        assertFalse(serialized.contains("Private Employee Name"));
        assertFalse(serialized.contains("Private Candidate Name"));
        assertFalse(serialized.contains("SECRET-EMP-1"));
        assertFalse(serialized.contains("9000"));
        verify(humanResourcesRepository).findByUserEmail("admin@basmat.sa");
    }

    @Test
    void authorizedTenderReferenceLoadsSavedBoqForTenderAnalysis() {
        TenderRecord tender = mock(TenderRecord.class);
        TenderWorkflowData workflow = mock(TenderWorkflowData.class);
        TenderBoqItem boq = mock(TenderBoqItem.class);
        when(tenderRepository.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of(tender));
        when(tender.getReference()).thenReturn("TND-AI-42");
        when(tender.getTitle()).thenReturn("Saved tender");
        when(tender.getClientAuthority()).thenReturn("Client");
        when(tender.getSector()).thenReturn("Construction");
        when(tender.getStatus()).thenReturn("Draft");
        when(tender.getTenderValue()).thenReturn(java.math.BigDecimal.valueOf(500));
        when(tender.getCurrency()).thenReturn("SAR");
        when(tender.getWorkflowData()).thenReturn(workflow);
        when(workflow.getDecisionCriteria()).thenReturn(List.of());
        when(workflow.getBoqItems()).thenReturn(List.of(boq));
        when(workflow.getTechnicalOfferSections()).thenReturn(List.of());
        when(workflow.getTechnicalOfferTemplates()).thenReturn(List.of());
        when(boq.getDescription()).thenReturn("Recorded concrete supply");
        when(boq.getQuantity()).thenReturn(java.math.BigDecimal.TEN);
        when(tenderRepository.findByReference("TND-AI-42")).thenReturn(Optional.of(tender));

        var context = service.buildContext(
                "Analyze tender TND-AI-42 BOQ requirements",
                authentication("ADMIN")
        );

        assertTrue(context.data().containsKey("tenderDetail"));
        assertTrue(context.data().get("tenderDetail").toString().contains("Recorded concrete supply"));
        verify(tenderRepository).findByReference("TND-AI-42");
    }

    private UsernamePasswordAuthenticationToken authentication(String role) {
        return new UsernamePasswordAuthenticationToken(
                "admin@basmat.sa".equals(role) ? role : role.toLowerCase() + "@basmat.sa",
                "n/a",
                List.of(new SimpleGrantedAuthority("ROLE_" + role))
        );
    }
}
