package com.basmat.erp.constructionsites.service;

import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import com.basmat.erp.Service.ConstructionSitesService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class ConstructionSitesListSerializationTest {

    @Autowired
    private ConstructionSitesRepository repository;

    @Autowired
    private ConstructionSitesService service;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void serializesProjectListAfterReadTransactionHasClosed() {
        String code = "PRJ-LIST-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        ConstructionSite project = new ConstructionSite();
        project.setCode(code);
        project.setName("Project list serialization test");
        repository.saveAndFlush(project);

        try {
            String json = assertDoesNotThrow(() -> objectMapper.writeValueAsString(service.listProjects()));
            assertTrue(json.contains(code));
            assertTrue(json.contains("\"reportWorkforceBreakdown\":[]"));
        } finally {
            repository.deleteById(code);
        }
    }
}
