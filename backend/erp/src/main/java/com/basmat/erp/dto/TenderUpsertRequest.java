package com.basmat.erp.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TenderUpsertRequest(
        @NotBlank @Size(max = 40) String reference,
        @NotBlank @Size(max = 300) String title,
        @NotBlank @Size(max = 240) String clientAuthority,
        @NotBlank @Size(max = 80) String sector,
        @NotBlank @Size(max = 40) String status,
        @Size(max = 20) String currency,
        @NotNull @DecimalMin("0.00") BigDecimal tenderValue,
        @NotNull @DecimalMin("0.00") BigDecimal bidBond,
        TenderFormDataRequest formData
) {}