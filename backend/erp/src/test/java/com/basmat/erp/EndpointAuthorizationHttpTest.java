package com.basmat.erp;

import com.basmat.erp.Controller.AiAssistantController;
import com.basmat.erp.Controller.ConstructionSitesController;
import com.basmat.erp.Controller.InvoicesController;
import com.basmat.erp.Controller.TenderController;
import com.basmat.erp.Controller.UserController;
import com.basmat.erp.Config.SecurityConfig;
import com.basmat.erp.Service.AiAssistantService;
import com.basmat.erp.Service.CustomUserDetailsService;
import com.basmat.erp.Service.ConstructionSitesService;
import com.basmat.erp.Service.InvoicesService;
import com.basmat.erp.Service.TenderIntelligenceService;
import com.basmat.erp.Service.TenderService;
import com.basmat.erp.Service.UserService;
import com.basmat.erp.Security.JwtService;
import com.basmat.erp.dto.AssistantChatResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = {
                UserController.class,
                AiAssistantController.class,
                TenderController.class,
                ConstructionSitesController.class,
                InvoicesController.class
        },
        properties = "app.cors.allowed-origin=https://erp.example.test"
)
@Import(SecurityConfig.class)
class EndpointAuthorizationHttpTest {

    private static final List<String> ALL_ROLES = List.of(
            "ADMIN", "GM", "FINANCE", "FINANCE_TEAM",
            "ACCOUNTANT", "PM", "ENGINEER", "PROCUREMENT"
    );

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private AiAssistantService aiAssistantService;

    @MockitoBean
    private TenderService tenderService;

    @MockitoBean
    private TenderIntelligenceService tenderIntelligenceService;

    @MockitoBean
    private ConstructionSitesService constructionSitesService;

    @MockitoBean
    private InvoicesService invoicesService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @Test
    void protectedApiRejectsAnonymousRequestsAndUnknownAuthPaths() throws Exception {
        mockMvc.perform(get("/api/users"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/unknown"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void userAdministrationAllowsOnlyAdminAndGeneralManager() throws Exception {
        when(userService.getAllUsers()).thenReturn(List.of());

        for (String role : ALL_ROLES) {
            var result = mockMvc.perform(get("/api/users").with(user("test-user").roles(role)))
                    .andReturn();
            int expected = List.of("ADMIN", "GM").contains(role) ? 200 : 403;
            assertEquals(expected, result.getResponse().getStatus(),
                    "Unexpected /api/users result for " + role);
        }
    }

    @Test
    void assistantEndpointAllowsEveryConfiguredRoleExceptEngineer() throws Exception {
        when(aiAssistantService.chat(any(), any())).thenReturn(
                new AssistantChatResponse("ok", "test", "test", List.of(), List.of())
        );

        for (String role : ALL_ROLES) {
            var result = mockMvc.perform(post("/api/ai-assistant/chat")
                            .with(user("test-user").roles(role))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"message\":\"hello\",\"history\":[]}"))
                    .andReturn();
            int expected = "ENGINEER".equals(role) ? 403 : 200;
            assertEquals(expected, result.getResponse().getStatus(),
                    "Unexpected assistant endpoint result for " + role);
        }
    }

    @Test
    void protectedMutationRoutesEnforceTheirRoleMatricesForEveryRole() throws Exception {
        for (String role : ALL_ROLES) {
            int tenderDeleteStatus = mockMvc.perform(
                            org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                    .delete("/api/tenders/TND-TEST")
                                    .with(user("test-user").roles(role)))
                    .andReturn().getResponse().getStatus();
            int expectedTenderDelete = List.of("ADMIN", "GM", "PROCUREMENT").contains(role) ? 204 : 403;
            assertEquals(expectedTenderDelete, tenderDeleteStatus,
                    "Unexpected tender delete result for " + role);

            int projectDeleteStatus = mockMvc.perform(
                            org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                    .delete("/api/construction-sites/projects/PRJ-TEST")
                                    .with(user("test-user").roles(role)))
                    .andReturn().getResponse().getStatus();
            int expectedProjectDelete = List.of("ADMIN", "GM", "PM").contains(role) ? 204 : 403;
            assertEquals(expectedProjectDelete, projectDeleteStatus,
                    "Unexpected project delete result for " + role);

            int invoiceDeleteStatus = mockMvc.perform(
                            org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                    .delete("/api/invoices/INV-TEST")
                                    .with(user("test-user").roles(role)))
                    .andReturn().getResponse().getStatus();
            int expectedInvoiceDelete = "ADMIN".equals(role) ? 204 : 403;
            assertEquals(expectedInvoiceDelete, invoiceDeleteStatus,
                    "Unexpected invoice delete result for " + role);
        }
    }

    @Test
    void corsAllowsOnlyTheConfiguredFrontendOrigin() throws Exception {
        mockMvc.perform(options("/api/users")
                        .header("Origin", "https://erp.example.test")
                        .header("Access-Control-Request-Method", HttpMethod.GET.name()))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://erp.example.test"));

        mockMvc.perform(options("/api/users")
                        .header("Origin", "https://untrusted.example.test")
                        .header("Access-Control-Request-Method", HttpMethod.GET.name()))
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

}
