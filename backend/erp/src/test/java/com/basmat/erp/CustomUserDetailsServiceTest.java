package com.basmat.erp;

import com.basmat.erp.Entity.User;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Service.CustomUserDetailsService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CustomUserDetailsService userDetailsService;

    @Test
    void loadsFinanceTeamAsCanonicalAuthenticationAuthority() {
        User user = User.builder()
                .email("finance-team@example.com")
                .password("encoded")
                .role("Finance Team")
                .enabled(true)
                .build();
        when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.of(user));

        var userDetails = userDetailsService.loadUserByUsername(user.getEmail());

        assertEquals("ROLE_FINANCE_TEAM",
                userDetails.getAuthorities().iterator().next().getAuthority());
    }

    @Test
    void rejectsAccountsWithUnsupportedStoredRoles() {
        User user = User.builder()
                .email("invalid@example.com")
                .password("encoded")
                .role("Finance Executive")
                .enabled(true)
                .build();
        when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.of(user));

        assertThrows(UsernameNotFoundException.class,
                () -> userDetailsService.loadUserByUsername(user.getEmail()));
    }
}
