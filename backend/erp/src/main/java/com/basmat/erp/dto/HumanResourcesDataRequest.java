package com.basmat.erp.dto;

import jakarta.validation.constraints.NotNull;

public record HumanResourcesDataRequest(
        @NotNull Object data
) {
}
