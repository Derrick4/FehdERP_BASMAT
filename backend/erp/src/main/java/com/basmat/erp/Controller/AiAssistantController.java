package com.basmat.erp.Controller;

import com.basmat.erp.Service.AiAssistantService;
import com.basmat.erp.dto.AssistantChatRequest;
import com.basmat.erp.dto.AssistantChatResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/ai-assistant")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')")
public class AiAssistantController {

    private final AiAssistantService assistantService;

    @PostMapping("/chat")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')")
    public AssistantChatResponse chat(
            @Valid @RequestBody AssistantChatRequest request,
            Authentication authentication
    ) {
        return assistantService.chat(request, authentication);
    }
}
