package com.basmat.erp;

import com.basmat.erp.Controller.AuthController;
import com.basmat.erp.Entity.RefreshToken;
import com.basmat.erp.Entity.User;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Security.JwtService;
import com.basmat.erp.Service.RefreshTokenService;
import com.basmat.erp.dto.LoginRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.Optional;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private UserDetailsService userDetailsService;

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenService refreshTokenService;

    @InjectMocks
    private AuthController authController;

    @Test
    void loginReturnsCanonicalFinanceTeamRole() {
        String email = "finance-team@example.com";
        User user = User.builder()
                .email(email)
                .password("encoded")
                .role("Finance Team")
                .name("Noura Al-Salem")
                .department("Finance")
                .enabled(true)
                .build();
        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername(email)
                .password("encoded")
                .authorities("ROLE_FINANCE_TEAM")
                .build();
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setToken("refresh-token");
        LoginRequest request = new LoginRequest();
        request.setEmail(email);
        request.setPassword("password");

        when(authenticationManager.authenticate(any())).thenReturn(null);
        when(userDetailsService.loadUserByUsername(email)).thenReturn(userDetails);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
        when(jwtService.generateToken(userDetails)).thenReturn("access-token");
        when(refreshTokenService.createRefreshToken(user)).thenReturn(refreshToken);

        var response = authController.login(request, new org.springframework.mock.web.MockHttpServletResponse());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("FINANCE_TEAM", response.getBody().getRole());
        assertEquals("access-token", response.getBody().getToken());
        assertEquals("Noura Al-Salem", response.getBody().getName());
        assertEquals("Finance", response.getBody().getDepartment());
    }

    @Test
    void currentUserReturnsPersistedDisplayNameAndDepartment() {
        String email = "admin@basmat.sa";
        User user = User.builder()
                .email(email)
                .role("ADMIN")
                .name("Ahmed Al-Otaibi")
                .department("IT & Security")
                .build();
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));

        var response = authController.currentUser(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(email, "")
        );

        assertEquals(email, response.email());
        assertEquals("ADMIN", response.role());
        assertEquals("Ahmed Al-Otaibi", response.name());
        assertEquals("IT & Security", response.department());
    }

    @Test
    void persistedAccountAuthenticatesWithoutDevelopmentProfile() {
        String email = "gm@basmat.sa";
        User user = User.builder()
                .email(email)
                .password("encoded")
                .role("GM")
                .enabled(true)
                .build();
        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername(email)
                .password("encoded")
                .authorities("ROLE_GM")
                .build();
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setToken("refresh-token");
        LoginRequest request = new LoginRequest();
        request.setEmail(email);
        request.setPassword("gm123");

        when(authenticationManager.authenticate(any())).thenReturn(null);
        when(userDetailsService.loadUserByUsername(email)).thenReturn(userDetails);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
        when(jwtService.generateToken(userDetails)).thenReturn("access-token");
        when(refreshTokenService.createRefreshToken(user)).thenReturn(refreshToken);

        var response = authController.login(
                request,
                new org.springframework.mock.web.MockHttpServletResponse()
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("access-token", response.getBody().getToken());
        assertNotNull(user.getLastLogin());
        assertDoesNotThrow(() -> Instant.parse(user.getLastLogin()));
        verify(userRepository).save(user);
        verify(authenticationManager).authenticate(any());
    }
}
