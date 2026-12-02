package com.basmat.erp;

import com.basmat.erp.dto.AssistantChatRequest;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;

class AssistantChatRequestValidationTest {

    @Test
    void acceptsLongChatAndHistoryContent() {
        String longContent = "x".repeat(5000);
        AssistantChatRequest request = new AssistantChatRequest(
                longContent,
                List.of(new AssistantChatRequest.HistoryMessage("assistant", longContent))
        );

        try (var validatorFactory = Validation.buildDefaultValidatorFactory()) {
            assertTrue(validatorFactory.getValidator().validate(request).isEmpty());
        }
    }
}
