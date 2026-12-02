package com.basmat.erp.tenders;

import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.Service.TenderService;
import com.basmat.erp.dto.TenderDetailResponse;
import com.basmat.erp.dto.TenderFormDataRequest;
import com.basmat.erp.dto.TenderUpsertRequest;
import com.basmat.erp.dto.TenderWorkflowDataRequest;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@Transactional
class TenderPersistenceTest {

    @Autowired
    private TenderService tenderService;

    @Autowired
    private TenderRepository tenderRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void persistsTenderFormWorkflowAndCalculatedBoqAcrossReload() {
        String reference = "TND-DB-TEST-001";
        TenderFormDataRequest formData = new TenderFormDataRequest(
                reference, "اختبار", "Persistence test", "Basmat", "عميل", "Client",
                "Etimad", "Public", "Riyadh", "Construction", "Scope",
                new BigDecimal("1000"), "SAR", new BigDecimal("50"), new BigDecimal("25"),
                12, "2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04",
                "2026-01-05", "2026-01-06", "Manager", 70, "Low", "Draft", "Yes"
        );
        tenderService.create(new TenderUpsertRequest(
                reference, "Persistence test", "Client", "Construction", "Draft", "SAR",
                new BigDecimal("1000"), new BigDecimal("50"), formData
        ));

        TenderWorkflowDataRequest workflow = new TenderWorkflowDataRequest(
                1, 2, null, true,
                List.of(new TenderWorkflowDataRequest.WorkflowStage(1, List.of(true, false), false)),
                List.of(new TenderWorkflowDataRequest.DecisionCriterion(
                        "Technical compliance", "Technical", new BigDecimal("40"),
                        new BigDecimal("5"), "Reviewed"
                )),
                List.of(new TenderWorkflowDataRequest.BoqItem(
                        "1.01", "Concrete", "Concrete", "Supplier", new BigDecimal("2"), "m3",
                        new BigDecimal("999"), new BigDecimal("20"), "Low",
                        new BigDecimal("10"), new BigDecimal("2"), new BigDecimal("3"),
                        new BigDecimal("999"), new BigDecimal("999")
                )),
                List.of(new TenderWorkflowDataRequest.TechnicalOfferSection(
                        "Method statement", "Engineer", 75, List.of("method.pdf")
                )),
                List.of(new TenderWorkflowDataRequest.TechnicalOfferTemplate(
                        "Cover letter", "Draft content", true
                )),
                null, null, null, null, null, null
        );
        tenderService.saveWorkflowData(reference, workflow);
        entityManager.flush();
        entityManager.clear();

        TenderDetailResponse reloaded = tenderService.get(reference);

        assertEquals("Persistence test", reloaded.formData().titleEn());
        assertEquals(new BigDecimal("1000.00"), reloaded.formData().estimatedValue());
        assertNotNull(reloaded.workflowData());
        assertEquals(1, reloaded.workflowData().activeStageIndex());
        assertEquals(List.of(true, false), reloaded.workflowData().workflowStages().get(0).checkedCriteria());
        assertEquals(new BigDecimal("15.0000"), reloaded.workflowData().boqItems().get(0).unitCost());
        assertEquals(new BigDecimal("18.0000"), reloaded.workflowData().boqItems().get(0).sellingUnitPrice());
        assertEquals(new BigDecimal("36.00"), reloaded.workflowData().boqItems().get(0).lineTotal());
        assertEquals(new BigDecimal("30.00"), reloaded.workflowData().totalCost());
        assertEquals(new BigDecimal("36.00"), reloaded.workflowData().totalBidValue());
        assertEquals(new BigDecimal("5.40"), reloaded.workflowData().vat());
        assertEquals("method.pdf", reloaded.workflowData().technicalOfferSections().get(0).documents().get(0));
        assertEquals("Draft content", reloaded.workflowData().technicalOfferTemplates().get(0).draft());

        TenderFormDataRequest updatedForm = new TenderFormDataRequest(
                reference, "اختبار", "Updated persistence test", "Basmat", "عميل", "Client",
                "Etimad", "Public", "Jeddah", "Construction", "Updated scope",
                new BigDecimal("2000"), "SAR", new BigDecimal("75"), new BigDecimal("30"),
                18, "2026-02-01", "2026-02-02", "2026-02-03", "2026-02-04",
                "2026-02-05", "2026-02-06", "Updated manager", 80, "Medium", "Under Review", "No"
        );
        tenderService.update(reference, new TenderUpsertRequest(
                reference, "Updated persistence test", "Client", "Construction", "Under Review", "SAR",
                new BigDecimal("2000"), new BigDecimal("75"), updatedForm
        ));
        entityManager.flush();
        entityManager.clear();
        assertEquals("Updated scope", tenderService.get(reference).formData().scopeDescription());

        tenderService.delete(reference);
        entityManager.flush();
        entityManager.clear();
        assertThrows(
                TenderService.TenderNotFoundException.class,
                () -> tenderService.get(reference)
        );
    }

    @Test
    void migratesExistingJsonWorkflowDataToRelationalRecords() {
        String reference = "TND-LEGACY-TEST-001";
        TenderRecord legacy = TenderRecord.builder()
                .reference(reference)
                .title("Legacy tender")
                .clientAuthority("Basmat")
                .sector("Construction")
                .status("Draft")
                .currency("SAR")
                .tenderValue(new BigDecimal("1000"))
                .bidBond(new BigDecimal("50"))
                .currentStage(2)
                .workspaceJson("""
                        {
                          "currentStage": 2,
                          "workflowStageIndexes": {"active": 1, "unlocked": 2},
                          "workflowStages": [{"checkedCriteria": [true, false], "completed": false}],
                          "decisionCriteria": [],
                          "boqItems": [{
                            "id": "1.01", "description": "Concrete", "specialty": "Concrete",
                            "vendor": "Supplier", "quantity": 2, "unit": "m3",
                            "unitCost": 15, "margin": 20, "risk": "Low"
                          }],
                          "technicalOfferSections": [],
                          "technicalOfferTemplates": [],
                          "formData": {"titleEn": "Legacy registration"}
                        }
                        """)
                .createdAt(java.time.Instant.now())
                .updatedAt(java.time.Instant.now())
                .build();
        tenderRepository.saveAndFlush(legacy);
        entityManager.clear();

        TenderDetailResponse migrated = tenderService.get(reference);

        assertEquals("Legacy registration", migrated.formData().titleEn());
        assertEquals(1, migrated.workflowData().activeStageIndex());
        assertEquals(new BigDecimal("15"), migrated.workflowData().boqItems().get(0).unitCost());
        entityManager.flush();
        entityManager.clear();
        assertEquals("{}", tenderRepository.findByReference(reference).orElseThrow().getWorkspaceJson());
    }

    @Test
    void preservesLegacyCurrentStageWhenMigratingMinimalWorkspace() {
        String reference = "TND-LEGACY-STAGE-001";
        tenderRepository.saveAndFlush(TenderRecord.builder()
                .reference(reference)
                .title("Legacy stage tender")
                .clientAuthority("Basmat")
                .sector("Construction")
                .status("Under Review")
                .currency("SAR")
                .tenderValue(BigDecimal.ZERO)
                .bidBond(BigDecimal.ZERO)
                .currentStage(8)
                .workspaceJson("{\"schemaVersion\":1,\"currentStage\":8}")
                .createdAt(java.time.Instant.now())
                .updatedAt(java.time.Instant.now())
                .build());
        entityManager.clear();

        TenderDetailResponse migrated = tenderService.get(reference);

        assertNotNull(migrated.workflowData());
        assertEquals(7, migrated.workflowData().activeStageIndex());
        assertEquals(7, migrated.workflowData().unlockedStageIndex());
    }
}
