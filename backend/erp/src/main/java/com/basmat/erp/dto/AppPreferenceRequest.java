package com.basmat.erp.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AppPreferenceRequest(
        @NotNull
        @Size(max = 500)
        String value
) {
}
