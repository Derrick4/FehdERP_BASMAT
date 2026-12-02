package com.basmat.erp.dto;

import tools.jackson.databind.JsonNode;

import java.time.Instant;

public record HumanResourcesDataResponse(
        boolean exists,
        JsonNode data,
        Instant updatedAt
) {
}
