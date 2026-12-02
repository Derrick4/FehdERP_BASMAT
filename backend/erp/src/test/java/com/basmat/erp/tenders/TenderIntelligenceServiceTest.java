package com.basmat.erp.tenders;

import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.Service.TenderService;
import com.basmat.erp.dto.TenderDetailResponse;
import com.basmat.erp.dto.TenderResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TenderIntelligenceServiceTest {

    private static final String REFERENCE = "TND-AI-TEST-001";
    private HttpServer server;
    private AtomicReference<String> requestBody;
    private AtomicReference<String> apiKeyHeader;
    private AtomicInteger responseStatus;
    private AtomicInteger fallbackResponseStatus;
    private AtomicInteger failFirstRequests;
    private AtomicInteger requestCount;
    private AtomicInteger primaryRequestCount;
    private AtomicInteger fallbackRequestCount;

    @BeforeEach
    void startGeminiStub() throws IOException {
        requestBody = new AtomicReference<>();
        apiKeyHeader = new AtomicReference<>();
        responseStatus = new AtomicInteger(200);
        fallbackResponseStatus = new AtomicInteger(200);
        failFirstRequests = new AtomicInteger(0);
        requestCount = new AtomicInteger(0);
        primaryRequestCount = new AtomicInteger(0);
        fallbackRequestCount = new AtomicInteger(0);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1beta/models/", exchange -> {
            int currentRequest = requestCount.incrementAndGet();
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            requestBody.set(body);
            boolean primaryModel = exchange.getRequestURI().getPath().contains("gemini-3.8-flash");
            int modelRequestCount = primaryModel
                    ? primaryRequestCount.incrementAndGet()
                    : fallbackRequestCount.incrementAndGet();
            apiKeyHeader.set(exchange.getRequestHeaders().getFirst("x-goog-api-key"));
            int status = primaryModel
                    ? modelRequestCount <= failFirstRequests.get() ? responseStatus.get() : 200
                    : fallbackResponseStatus.get();
            String responseBody = switch (status) {
                case 200 -> """
                        {"candidates":[{"content":{"parts":[{"text":"AI-generated tender report"}]},"groundingMetadata":{"groundingChunks":[{"web":{"uri":"https://example.com/report","title":"Research source"}}]}}]}
                        """;
                case 503 -> """
                        {"error":{"message":"temporary overload"}}
                        """;
                default -> """
                        {"error":{"message":"permission denied"}}
                        """;
            };
            byte[] response = responseBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopGeminiStub() {
        server.stop(0);
    }

    @Test
    void generatesReportUsingSavedTenderAndServerSideApiKey() throws Exception {
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");

        var report = service.analyzeRiskAndFeasibility(REFERENCE);
        assertEquals("AI-generated tender report", report.report());

        verify(tenderService).get(REFERENCE);
        assertEquals("test-only-key", apiKeyHeader.get());
        assertTrue(requestBody.get().contains("Tender name: Tender for AI test"));
        assertTrue(requestBody.get().contains("\"maxOutputTokens\":2048"));
        assertTrue(requestBody.get().contains("## Executive Summary"));
        assertTrue(requestBody.get().contains("350 words maximum"));
        assertTrue(!requestBody.get().contains("google_search"));
        assertTrue(!requestBody.get().contains("workflowData"));
        assertTrue(requestBody.get().contains("clientAuthority"));
        assertEquals(1, report.sources().size());
        assertEquals("https://example.com/report", report.sources().get(0).url());
    }

    @Test
    void usesConciseCommercialSectionsForCostReports() {
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");

        service.estimateCostSheet(REFERENCE);

        assertTrue(requestBody.get().contains("## Cost Snapshot"));
        assertTrue(requestBody.get().contains("## Major Cost Drivers"));
        assertTrue(requestBody.get().contains("## Commercial Risks"));
        assertTrue(requestBody.get().contains("350 words maximum"));
        assertTrue(!requestBody.get().contains("14 numbered sections"));
    }

    @Test
    void returnsClearConfigurationErrorWithoutCallingProvider() {
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "");

        assertThrows(
                TenderIntelligenceService.GeminiNotConfiguredException.class,
                () -> service.estimateCostSheet(REFERENCE)
        );

        assertEquals(null, requestBody.get());
    }

    @Test
    void retriesTemporaryProviderFailureAndReturnsSuccessfulReport() {
        failFirstRequests.set(1);
        responseStatus.set(503);
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");

        assertEquals("AI-generated tender report", service.analyzeRiskAndFeasibility(REFERENCE).report());
        assertEquals(2, requestCount.get());
    }

    @Test
    void switchesToFallbackModelWhenPrimaryRemainsUnavailable() {
        failFirstRequests.set(4);
        responseStatus.set(503);
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");
        ReflectionTestUtils.setField(service, "initialRetryDelayMs", 1L);

        assertEquals(
                "AI-generated tender report",
                service.analyzeRiskAndFeasibility(REFERENCE).report()
        );
        assertEquals(2, primaryRequestCount.get());
        assertEquals(1, fallbackRequestCount.get());
    }

    @Test
    void reportsBothModelsWhenPrimaryAndFallbackAreUnavailable() {
        failFirstRequests.set(4);
        responseStatus.set(503);
        fallbackResponseStatus.set(503);
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");
        ReflectionTestUtils.setField(service, "initialRetryDelayMs", 1L);

        TenderIntelligenceService.GeminiReportException exception = assertThrows(
                TenderIntelligenceService.GeminiReportException.class,
                () -> service.analyzeRiskAndFeasibility(REFERENCE)
        );

        assertTrue(exception.getMessage().contains("gemini-3.8-flash"));
        assertTrue(exception.getMessage().contains("gemini-3.6-flash"));
        assertTrue(exception.getMessage().contains("temporary overload"));
        assertTrue(!exception.getMessage().contains("test-only-key"));
        assertEquals(2, primaryRequestCount.get());
        assertEquals(2, fallbackRequestCount.get());
    }

    @Test
    void explainsProviderAuthenticationFailureWithoutExposingCredentials() {
        responseStatus.set(403);
        fallbackResponseStatus.set(403);
        failFirstRequests.set(4);
        TenderService tenderService = mock(TenderService.class);
        when(tenderService.get(REFERENCE)).thenReturn(savedTender());
        TenderIntelligenceService service = service(tenderService, "test-only-key");

        TenderIntelligenceService.GeminiReportException exception = assertThrows(
                TenderIntelligenceService.GeminiReportException.class,
                () -> service.analyzeRiskAndFeasibility(REFERENCE)
        );

        assertTrue(exception.getMessage().contains("rejected the API key or access"));
        assertTrue(exception.getMessage().contains("HTTP 403"));
        assertTrue(exception.getMessage().contains("permission denied"));
        assertTrue(!exception.getMessage().contains("test-only-key"));
        assertEquals(2, requestCount.get());
    }

    private TenderIntelligenceService service(TenderService tenderService, String apiKey) {
        TenderIntelligenceService service = new TenderIntelligenceService(tenderService, new ObjectMapper());
        ReflectionTestUtils.setField(service, "apiKey", apiKey);
        ReflectionTestUtils.setField(service, "model", "gemini-3.8-flash");
        ReflectionTestUtils.setField(service, "fallbackModel", "gemini-3.6-flash");
        ReflectionTestUtils.setField(service, "initialRetryDelayMs", 1L);
        ReflectionTestUtils.setField(
                service, "apiBaseUrl", "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta"
        );
        return service;
    }

    private TenderDetailResponse savedTender() {
        TenderResponse tender = new TenderResponse(
                1L, REFERENCE, "Tender for AI test", "Basmat", "Construction", "Draft", "SAR",
                null, null, 1, 0L, Instant.now(), Instant.now()
        );
        return new TenderDetailResponse(tender, null, null, List.of());
    }
}
