package com.basmat.erp.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AssistantChatRequest(
        @NotBlank String message,
        @Size(max = 12) List<@Valid HistoryMessage> history
) {
    public record HistoryMessage(
            @NotBlank @Size(max = 2000) String role,
            @NotBlank String content
    ) {}
}
