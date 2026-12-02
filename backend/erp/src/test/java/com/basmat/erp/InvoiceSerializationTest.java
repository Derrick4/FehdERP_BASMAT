package com.basmat.erp;

import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Service.InvoicesService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class InvoiceSerializationTest {

    @Autowired
    private InvoiceRepository repository;

    @Autowired
    private InvoicesService service;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void serializesInvoiceListAndDetailAfterReadTransactionHasClosed() {
        String id = "IPC-SERIALIZATION-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        InvoiceRecord invoice = new InvoiceRecord();
        invoice.setId(id);
        invoice.setReportMonth("Dec 2026");
        invoice.setType("Client Invoice");
        invoice.setProjectCode("PRJ-101");
        invoice.setProject("Invoice serialization test");
        invoice.setClient("Basmat");
        invoice.setPeriod("December 2026");
        invoice.setSubmittedDate("2026-12-01");
        invoice.setGross("SAR 1");
        invoice.setGrossValue(BigDecimal.ONE);
        invoice.setDeductions("SAR 0");
        invoice.setNetAmount("SAR 1");
        invoice.setNetAmountValue(BigDecimal.ONE);
        invoice.setDueDate("2026-12-31");

        repository.saveAndFlush(invoice);

        try {
            String listJson = assertDoesNotThrow(
                    () -> objectMapper.writeValueAsString(service.listInvoices()));
            String detailJson = assertDoesNotThrow(
                    () -> objectMapper.writeValueAsString(service.getInvoice(id)));

            assertTrue(listJson.contains(id));
            assertTrue(detailJson.contains(id));
        } finally {
            repository.deleteById(id);
        }
    }
}
