package com.basmat.erp;

import com.basmat.erp.Config.DataInitializer;
import com.basmat.erp.Repository.RefreshTokenRepository;
import com.basmat.erp.Repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class DataInitializerConfigurationTest {

    private final ApplicationContextRunner contextRunner =
            new ApplicationContextRunner()
                    .withUserConfiguration(DataInitializer.class)
                    .withBean(UserRepository.class, () -> mock(UserRepository.class))
                    .withBean(RefreshTokenRepository.class,
                            () -> mock(RefreshTokenRepository.class))
                    .withBean(BCryptPasswordEncoder.class, BCryptPasswordEncoder::new)
                    .withBean(PlatformTransactionManager.class,
                            () -> mock(PlatformTransactionManager.class));

    @Test
    void demoAccountsAreNotSeededWhenFeatureIsNotEnabled() {
        contextRunner.run(context ->
                assertFalse(context.containsBean("createAdminUser"))
        );
    }

    @Test
    void productionProfileCannotSeedDemoAccountsEvenWhenFeatureIsEnabled() {
        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=production",
                        "app.demo-accounts.enabled=true"
                )
                .run(context ->
                        assertFalse(context.containsBean("createAdminUser"))
                );
    }

    @Test
    void demoAccountsCanBeSeededWhenExplicitlyEnabledForDevelopment() {
        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=development",
                        "app.demo-accounts.enabled=true"
                )
                .run(context ->
                        assertTrue(context.containsBean("createAdminUser"))
                );
    }
}
