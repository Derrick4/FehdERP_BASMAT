package com.basmat.erp.dto;

import jakarta.validation.constraints.NotBlank;

public record InvoiceActivityRequest(@NotBlank String title) {}
