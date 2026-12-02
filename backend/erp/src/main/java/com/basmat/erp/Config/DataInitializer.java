package com.basmat.erp.Config;


import com.basmat.erp.Entity.User;
import com.basmat.erp.Repository.RefreshTokenRepository;
import com.basmat.erp.Repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration
@Profile("development")
@ConditionalOnProperty(
        prefix = "app.demo-accounts",
        name = "enabled",
        havingValue = "true"
)
@RequiredArgsConstructor
public class DataInitializer {

    private final UserRepository userRepository;

    private final RefreshTokenRepository refreshTokenRepository;

    private final PasswordEncoder passwordEncoder;

    private final PlatformTransactionManager transactionManager;

    @Bean
    CommandLineRunner createAdminUser() {

        return args -> {

            // Create the seven supported development accounts when explicitly enabled.
            ensureDemoUser("admin@basmat.sa", "ADMIN", "Ahmed Al-Otaibi",
                "+966 50 123 4567", "IT & Security");
            ensureDemoUser("gm@basmat.sa", "GM", "Tariq Al-Ghamdi",
                "+966 55 987 6543", "Executive Office");
            ensureDemoUser("finance@basmat.sa", "FINANCE", "Faisal Al-Dosari",
                "+966 54 321 9876", "Finance & Accounting");
            ensureDemoUser("accountant@basmat.sa", "ACCOUNTANT", "Mona Al-Qahtani",
                "+966 56 456 7890", "Finance & Accounting");
            ensureDemoUser("pm@basmat.sa", "PM", "Khalid Al-Shehri",
                "+966 59 111 2233", "Site Operations");
            ensureDemoUser("site@basmat.sa", "ENGINEER", "Omar Al-Mansoor",
                "+966 58 777 8899", "Engineering");
            ensureDemoUser("procurement@basmat.sa", "PROCUREMENT", "Sarah Al-Harbi",
                "+966 53 444 5566", "Supply Chain", "Pending");

            // The canonical administrator account is admin@basmat.sa.
            new TransactionTemplate(transactionManager).executeWithoutResult(status ->
                userRepository.findByEmail("admin@basmat.com")
                    .ifPresent(legacyAdmin -> {
                        refreshTokenRepository.deleteByUserId(legacyAdmin.getId());
                        refreshTokenRepository.flush();
                        userRepository.delete(legacyAdmin);
                        userRepository.flush();
                    })
            );
        };
    }

    private void ensureDemoUser(String email, String role, String name,
            String phone, String department) {
        ensureDemoUser(email, role, name, phone, department, "Active");
    }

    private void ensureDemoUser(String email, String role, String name,
            String phone, String department, String status) {
        User existingUser = userRepository.findByEmail(email).orElse(null);
        if (existingUser != null) {
            boolean changed = false;
            if (existingUser.getName() == null || existingUser.getName().isBlank()) {
                existingUser.setName(name);
                changed = true;
            }
            if (existingUser.getDepartment() == null || existingUser.getDepartment().isBlank()) {
                existingUser.setDepartment(department);
                changed = true;
            }
            if (changed) {
                userRepository.save(existingUser);
            }
            return;
        }

        String local = email.substring(0, email.indexOf('@'));
        userRepository.save(User.builder()
                .email(email)
                .role(role)
                .name(name)
                .phone(phone)
                .department(department)
                .status(status)
                .enabled(!"Pending".equalsIgnoreCase(status)
                        && !"Suspended".equalsIgnoreCase(status))
                .password(passwordEncoder.encode(local + "123"))
                .build());
    }
}
