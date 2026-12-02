package com.basmat.erp.Controller;

import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Service.InvoicesService;
import com.basmat.erp.dto.InvoiceActivityRequest;
import com.basmat.erp.dto.InvoicesInitializeRequest;
import com.basmat.erp.dto.InvoiceStatusRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/invoices")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class InvoicesController {

    private final InvoicesService invoicesService;

    @GetMapping
    public List<InvoiceRecord> listInvoices() {
        return invoicesService.listInvoices();
    }

    @PostMapping("/initialize")
    @PreAuthorize("hasAnyRole('ADMIN', 'PM', 'ENGINEER', 'PROCUREMENT', 'FINANCE', 'ACCOUNTANT')")
    public List<InvoiceRecord> initializeInvoices(@RequestBody InvoicesInitializeRequest request) {
        return invoicesService.initializeInvoices(request == null ? null : request.invoices());
    }

    @GetMapping("/{id}")
    public InvoiceRecord getInvoice(@PathVariable String id) {
        return invoicesService.getInvoice(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'PM', 'ENGINEER', 'PROCUREMENT', 'FINANCE', 'ACCOUNTANT')")
    public InvoiceRecord createInvoice(
            @RequestBody InvoiceRecord invoice,
            Authentication authentication
    ) {
        return invoicesService.createInvoice(invoice, authentication);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'PM', 'ENGINEER', 'PROCUREMENT', 'FINANCE', 'ACCOUNTANT')")
    public InvoiceRecord updateInvoice(
            @PathVariable String id,
            @RequestBody InvoiceRecord invoice,
            Authentication authentication
    ) {
        return invoicesService.updateInvoice(id, invoice, authentication);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'PM', 'ENGINEER', 'PROCUREMENT', 'FINANCE', 'ACCOUNTANT')")
    public InvoiceRecord transitionInvoice(
            @PathVariable String id,
            @Valid @RequestBody InvoiceStatusRequest request,
            Authentication authentication
    ) {
        return invoicesService.transitionInvoice(id, request.status(), authentication);
    }

    @PostMapping("/{id}/activity")
    @PreAuthorize("hasAnyRole('ADMIN', 'PM', 'ENGINEER', 'PROCUREMENT', 'FINANCE', 'ACCOUNTANT')")
    public InvoiceRecord recordActivity(
            @PathVariable String id,
            @Valid @RequestBody InvoiceActivityRequest request,
            Authentication authentication
    ) {
        return invoicesService.recordActivity(id, request.title(), authentication);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteInvoice(@PathVariable String id) {
        invoicesService.deleteInvoice(id);
    }
}
