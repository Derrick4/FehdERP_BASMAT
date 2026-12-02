package com.basmat.erp.constructionsites.service;

import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Service.ConstructionSitesService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

@SpringBootTest
@Transactional
class ConstructionSitesServiceTest {

    @Autowired
    private ConstructionSitesService service;

    @Autowired
    private ConstructionSitesRepository repository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void createsUpdatesReloadsAndDeletesProjectWithRelatedBoq() {
        ConstructionSite project = new ConstructionSite();
        project.setCode("PRJ-TEST-DB-001");
        project.setName("Database persistence test");
        project.setStatus("Planning");
        project.setBudget(new BigDecimal("125000.00"));
        project.setActualCost(new BigDecimal("25000.00"));
        project.setProgress(new BigDecimal("20.00"));
        project.setRetentionAmount(BigDecimal.ZERO);
        project.setRetentionPercent(BigDecimal.ZERO);
        project.setWeightedScheduleProgress(BigDecimal.ZERO);
        project.setNameArabic("مشروع اختبار");
        project.setClientArabic("العميل");
        project.setManagerArabic("مدير المشروع");
        project.setPlannedStartDate("2026-01-15");

        ConstructionSite.BoqItem boqItem = new ConstructionSite.BoqItem();
        boqItem.setCode("BOQ-001");
        boqItem.setDescription("Concrete");
        boqItem.setUnit("m3");
        boqItem.setQuantity(new BigDecimal("10"));
        boqItem.setUnitPrice(new BigDecimal("250.50"));
        project.setBoqItems(List.of(boqItem));

        ConstructionSite.Invoice invoice = new ConstructionSite.Invoice();
        invoice.setReference("IPC-TEST-001");
        invoice.setType("Client");
        invoice.setParty("Test Client");
        invoice.setSubmissionDate("2026-02-01");
        invoice.setDueDate("2026-03-03");
        invoice.setGross(new BigDecimal("1500.00"));
        invoice.setDeductions(new BigDecimal("100.00"));
        invoice.setNet(new BigDecimal("1550.00"));
        invoice.setStatus("Draft");
        invoice.setPeriod("February 2026");
        invoice.setVat(new BigDecimal("150.00"));
        invoice.setPaymentTermsDays(30);
        invoice.setAdvanceRecoveryRate(new BigDecimal("5.000"));
        invoice.setRetentionRate(new BigDecimal("2.500"));
        invoice.setPenalties(new BigDecimal("25.00"));
        invoice.setVatRate(new BigDecimal("15.000"));
        project.setInvoices(List.of(invoice));

        ConstructionSite.InvoiceBoqLine invoiceLine = new ConstructionSite.InvoiceBoqLine();
        invoiceLine.setInvoiceReference("IPC-TEST-001");
        invoiceLine.setCode("BOQ-001");
        invoiceLine.setDescription("Concrete work");
        invoiceLine.setUnit("m3");
        invoiceLine.setUnitPrice(new BigDecimal("250.50"));
        invoiceLine.setPreviousQuantity(new BigDecimal("2"));
        invoiceLine.setCurrentQuantity(new BigDecimal("4"));
        project.setInvoiceBoqLines(List.of(invoiceLine));

        service.saveProjects(List.of(project));
        entityManager.flush();
        entityManager.clear();

        ConstructionSite loaded = repository.findById("PRJ-TEST-DB-001").orElseThrow();
        assertEquals("Database persistence test", loaded.getName());
        assertEquals("مشروع اختبار", loaded.getNameArabic());
        assertEquals("2026-01-15", loaded.getPlannedStartDate());
        assertEquals(1, loaded.getBoqItems().size());
        assertEquals(new BigDecimal("250.5000"), loaded.getBoqItems().get(0).getUnitPrice());
        assertEquals(30, loaded.getInvoices().get(0).getPaymentTermsDays());
        assertEquals(new BigDecimal("5.000"), loaded.getInvoices().get(0).getAdvanceRecoveryRate());
        assertEquals(1, loaded.getInvoiceBoqLines().size());
        assertEquals("IPC-TEST-001", loaded.getInvoiceBoqLines().get(0).getInvoiceReference());
        assertEquals(new BigDecimal("4.0000"), loaded.getInvoiceBoqLines().get(0).getCurrentQuantity());

        loaded.setName("Updated persistence test");
        service.saveProjects(List.of(loaded));
        entityManager.flush();
        entityManager.clear();

        assertEquals(
                "Updated persistence test",
                repository.findById("PRJ-TEST-DB-001").orElseThrow().getName()
        );

        service.deleteProject("PRJ-TEST-DB-001");
        entityManager.flush();
        entityManager.clear();
        assertFalse(repository.existsById("PRJ-TEST-DB-001"));
    }
}
