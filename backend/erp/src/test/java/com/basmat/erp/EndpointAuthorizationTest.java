package com.basmat.erp;

import com.basmat.erp.Controller.AiReportController;
import com.basmat.erp.Controller.ConstructionSitesController;
import com.basmat.erp.Controller.InvoicesController;
import com.basmat.erp.Controller.TenderController;
import com.basmat.erp.Controller.UserController;
import com.basmat.erp.Controller.AppPreferencesController;
import com.basmat.erp.Controller.ConstructionSitesController;
import com.basmat.erp.Controller.DashboardController;
import com.basmat.erp.Controller.HumanResourcesController;
import com.basmat.erp.Controller.AiAssistantController;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EndpointAuthorizationTest {

    @Test
    void tenderAiEndpointsRejectRolesOutsideTheirAllowedSet() throws Exception {
        assertPreAuthorize(
                TenderController.class,
                "analyzeRiskAndFeasibility",
                "hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')"
        );
        assertPreAuthorize(
                TenderController.class,
                "estimateCostSheet",
                "hasAnyRole('ADMIN', 'GM', 'FINANCE', 'FINANCE_TEAM', 'ACCOUNTANT', 'PM', 'PROCUREMENT')"
        );
    }

    @Test
    void tenderMutationEndpointsHaveRoleRestrictions() throws Exception {
        assertPreAuthorize(TenderController.class, "create",
                "hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')");
        assertPreAuthorize(TenderController.class, "update",
                "hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')");
        assertPreAuthorize(TenderController.class, "delete",
                "hasAnyRole('ADMIN', 'GM', 'PROCUREMENT')");
        assertPreAuthorize(TenderController.class, "saveWorkflowData",
                "hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')");
    }

    @Test
    void aiReportsRequireTheAssistantRoleSetAtControllerLevel() {
        PreAuthorize annotation = AiReportController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(annotation);
        assertTrue(annotation.value().contains("'ENGINEER'") == false);
        assertTrue(annotation.value().contains("'ADMIN'"));
        assertTrue(annotation.value().contains("'PROCUREMENT'"));
    }

    @Test
    void constructionMutationsHaveExplicitRoleRestrictions() throws Exception {
        assertPreAuthorize(ConstructionSitesController.class, "saveProjects",
                "hasAnyRole('ADMIN', 'GM', 'PM', 'ENGINEER', 'PROCUREMENT')");
        assertPreAuthorize(ConstructionSitesController.class, "convertWonTender",
                "hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')");
        assertPreAuthorize(ConstructionSitesController.class, "deleteProject",
                "hasAnyRole('ADMIN', 'GM', 'PM')");
    }

    @Test
    void adminOnlyUserAndInvoiceOperationsRemainProtected() {
        PreAuthorize userDelete = UserController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(userDelete);
        assertTrue(userDelete.value().contains("ADMIN"));
        assertTrue(userDelete.value().contains("GM"));

        PreAuthorize invoiceDelete = findAnnotatedMethod(
                InvoicesController.class,
                DeleteMapping.class
        ).getAnnotation(PreAuthorize.class);
        assertNotNull(invoiceDelete);
        assertTrue(invoiceDelete.value().contains("hasRole('ADMIN')"));
    }

    @Test
    void applicationControllersRequireAuthenticationAtControllerLevel() {
        for (Class<?> controller : new Class<?>[] {
                DashboardController.class,
                AppPreferencesController.class,
                TenderController.class,
                ConstructionSitesController.class,
                InvoicesController.class,
                HumanResourcesController.class,
                AiReportController.class,
                AiAssistantController.class,
                UserController.class
        }) {
            PreAuthorize annotation = controller.getAnnotation(PreAuthorize.class);
            assertNotNull(annotation, "Missing controller-level security on " + controller.getSimpleName());
            assertTrue(
                    annotation.value().contains("isAuthenticated()")
                            || annotation.value().contains("hasAnyRole")
                            || annotation.value().contains("hasRole"),
                    "Unexpected controller security on " + controller.getSimpleName()
            );
        }
    }

    private void assertPreAuthorize(
            Class<?> controller,
            String methodName,
            String expected
    ) throws Exception {
        Method method = findMethod(controller, methodName);
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        assertNotNull(annotation, "Missing @PreAuthorize on " + controller.getSimpleName() + "." + methodName);
        assertTrue(annotation.value().contains(expected),
                "Unexpected authorization expression on " + controller.getSimpleName() + "." + methodName);
    }

    private Method findMethod(Class<?> controller, String methodName) {
        for (Method method : controller.getDeclaredMethods()) {
            if (method.getName().equals(methodName)) {
                return method;
            }
        }
        throw new AssertionError("Method not found: " + controller.getName() + "." + methodName);
    }

    private Method findAnnotatedMethod(Class<?> controller, Class<?> mappingAnnotation) {
        for (Method method : controller.getDeclaredMethods()) {
            if (method.isAnnotationPresent((Class<? extends java.lang.annotation.Annotation>) mappingAnnotation)
                    && method.isAnnotationPresent(PreAuthorize.class)) {
                return method;
            }
        }
        throw new AssertionError("Annotated method not found in " + controller.getName());
    }
}
