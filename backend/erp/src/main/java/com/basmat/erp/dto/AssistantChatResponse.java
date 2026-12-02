package com.basmat.erp.dto;

import java.util.List;

public record AssistantChatResponse(
        String message,
        String provider,
        String model,
        List<GeminiReportSource> sources,
        List<String> dataSources
) {}
