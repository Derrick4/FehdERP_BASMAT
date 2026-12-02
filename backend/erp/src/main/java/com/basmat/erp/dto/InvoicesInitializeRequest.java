package com.basmat.erp.dto;

import com.basmat.erp.Entity.InvoiceRecord;

import java.util.List;

public record InvoicesInitializeRequest(List<InvoiceRecord> invoices) {}
