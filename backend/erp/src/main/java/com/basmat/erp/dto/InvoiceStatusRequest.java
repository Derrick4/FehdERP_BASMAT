package com.basmat.erp.dto;

import jakarta.validation.constraints.NotBlank;

public record InvoiceStatusRequest(@NotBlank String status) {}
