package com.basmat.erp;

import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.Service.TenderService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class AiAssistantGeminiProviderTest {

    private HttpServer server;
    private AtomicReference<String> apiKey;
    private AtomicReference<String> requestBody;
    private AtomicInteger primaryCalls;
    private AtomicInteger fallbackCalls;
    private AtomicInteger primaryResponseStatus;
    private AtomicInteger fallbackResponseStatus;

    @BeforeEach
    void startProviderStub() throws IOException {
        apiKey = new AtomicReference<>();
        requestBody = new AtomicReference<>();
        primaryCalls = new AtomicInteger();
        fallbackCalls = new AtomicInteger();
        primaryResponseStatus = new AtomicInteger(503);
        fallbackResponseStatus = new AtomicInteger(200);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1beta/models/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            apiKey.set(exchange.getRequestHeaders().getFirst("x-goog-api-key"));
            int status;
            if (path.contains("primary")) {
                primaryCalls.incrementAndGet();
                status = primaryResponseStatus.get();
            } else {
                fallbackCalls.incrementAndGet();
                status = fallbackResponseStatus.get();
            }
            String body = status == 200
                    ? """
                      {"candidates":[{"content":{"parts":[{"text":"## ERP summary\\n\\n- Database-backed answer."}]}}]}
                      """
                    : """
                      {"error":{"message":"temporary overload"}}
                      """;
            byte[] response = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopProviderStub() {
        server.stop(0);
    }

    @Test
    void usesConfiguredGeminiAndFallbackModelWithoutAddingTenderReportText() {
        TenderIntelligenceService service = service("server-only-key");

        var answer = service.generateAssistantResponse("Summarize saved ERP records.");

        assertEquals("## ERP summary\n\n- Database-backed answer.", answer.message());
        assertEquals("Gemini", answer.provider());
        assertEquals("test-fallback", answer.model());
        assertEquals(2, primaryCalls.get());
        assertEquals(1, fallbackCalls.get());
        assertEquals("server-only-key", apiKey.get());
        assertTrue(requestBody.get().contains("Summarize saved ERP records."));
        assertFalse(answer.message().contains("Market Price Comparison"));
    }

    @Test
    void retriesRateLimitedPrimaryOnceThenUsesFallbackModel() {
        primaryResponseStatus.set(429);
        TenderIntelligenceService service = service("server-only-key");

        var answer = service.generateAssistantResponse("Summarize saved ERP records.");

        assertEquals("test-fallback", answer.model());
        assertEquals(2, primaryCalls.get());
        assertEquals(1, fallbackCalls.get());
    }

    @Test
    void boundsRetriesWhenBothGeminiModelsAreUnavailable() {
        fallbackResponseStatus.set(503);
        TenderIntelligenceService service = service("server-only-key");

        assertThrows(
                TenderIntelligenceService.GeminiReportException.class,
                () -> service.generateAssistantResponse("Summarize saved ERP records.")
        );

        assertEquals(2, primaryCalls.get());
        assertEquals(2, fallbackCalls.get());
    }

    @Test
    void assistantDoesNotCallGeminiWhenServerApiKeyIsMissing() {
        TenderIntelligenceService service = service("");

        assertThrows(
                TenderIntelligenceService.GeminiNotConfiguredException.class,
                () -> service.generateAssistantResponse("Test")
        );
        assertEquals(0, primaryCalls.get());
        assertEquals(0, fallbackCalls.get());
    }

    private TenderIntelligenceService service(String key) {
        TenderIntelligenceService service =
                new TenderIntelligenceService(mock(TenderService.class), new ObjectMapper());
        ReflectionTestUtils.setField(service, "apiKey", key);
        ReflectionTestUtils.setField(service, "model", "test-primary");
        ReflectionTestUtils.setField(service, "fallbackModel", "test-fallback");
        ReflectionTestUtils.setField(service, "initialRetryDelayMs", 0L);
        ReflectionTestUtils.setField(
                service,
                "apiBaseUrl",
                "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta"
        );
        return service;
    }
}
