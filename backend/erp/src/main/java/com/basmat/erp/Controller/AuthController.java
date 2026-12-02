package com.basmat.erp.Controller;

import com.basmat.erp.Entity.RefreshToken;
import com.basmat.erp.Entity.User;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Security.JwtService;
import com.basmat.erp.Security.UserRole;
import com.basmat.erp.Service.RefreshTokenService;
import com.basmat.erp.Service.UserService;
import com.basmat.erp.dto.CurrentUserResponse;
import com.basmat.erp.dto.LoginRequest;
import com.basmat.erp.dto.LoginResponse;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@CrossOrigin(
        origins = "http://localhost:4200",
        allowCredentials = "true"
)
public class AuthController {

    private final AuthenticationManager authenticationManager;

    private final UserDetailsService userDetailsService;

    private final JwtService jwtService;

    private final UserRepository userRepository;

    private final RefreshTokenService refreshTokenService;
    private final UserService userService;

    @GetMapping("/me")
    public CurrentUserResponse currentUser(Authentication authentication) {
        User user = userRepository.findByEmail(authentication.getName()).orElseThrow();
        return new CurrentUserResponse(
                user.getEmail(),
                UserRole.fromValue(user.getRole()).code(),
                user.getName(),
                user.getNameArabic(),
                user.getDepartment(),
                user.isHasProfilePicture()
        );
    }

    @GetMapping("/me/profile-picture")
    public ResponseEntity<byte[]> currentUserProfilePicture(Authentication authentication) {
        UserService.ProfilePicture picture = userService.getProfilePictureByEmail(authentication.getName());
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .contentType(MediaType.parseMediaType(picture.contentType()))
                .body(picture.data());
    }

    /**
     * LOGIN
     */
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse response
    ) {
        /*
         * 1. Authenticate email + password
         */
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );


        /*
         * 2. Load authenticated user
         */
        UserDetails userDetails =
                userDetailsService.loadUserByUsername(
                        request.getEmail()
                );


        /*
         * 3. Get actual User entity from database
         */
        User user =
                userRepository
                        .findByEmail(request.getEmail())
                        .orElseThrow();


        /*
         * 4. Generate short-lived access token
         */
        String token =
                jwtService.generateToken(
                        userDetails
                );


        /*
         * 5. Always create a refresh token.
         *
         * Without a refresh token the browser has no way to
         * restore the session after the short-lived access
         * token expires (or after a page reload), so the user
         * would be sent back to the login page.
         *
         * "Remember me" only decides how long the cookie
         * lives: 30 days when checked, browser session
         * otherwise.
         */
        RefreshToken refreshToken =
                refreshTokenService
                        .createRefreshToken(user);

        user.setLastLogin(Instant.now().toString());
        userRepository.save(user);


        /*
         * Store refresh token inside
         * an HttpOnly cookie.
         */
        Cookie cookie =
                createRefreshCookie(
                        refreshToken.getToken(),
                        request.isRemember()
                );

        response.addCookie(cookie);


        /*
         * 6. Send access token + user information
         *
         * Refresh token is NOT returned here.
         */
        LoginResponse loginResponse = loginResponse(token, user);


        return ResponseEntity.ok(
                loginResponse
        );
    }


    /**
     * REFRESH ACCESS TOKEN
     */
    @PostMapping("/refresh")
    public ResponseEntity<LoginResponse> refreshToken(
            @CookieValue(
                    name = "refresh_token",
                    required = false
            )
            String token
    ) {

        /*
         * No refresh token found.
         */
        if (token == null || token.isBlank()) {

            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .build();
        }


        try {

            /*
             * Verify refresh token
             * against the database.
             */
            RefreshToken refreshToken =
                    refreshTokenService
                            .verifyRefreshToken(token);


            /*
             * Get the user associated
             * with the refresh token.
             */
            User user =
                    refreshToken.getUser();


            /*
             * Load UserDetails.
             */
            UserDetails userDetails =
                    userDetailsService
                            .loadUserByUsername(
                                    user.getEmail()
                            );


            /*
             * Generate a NEW access token.
             */
            String newToken =
                    jwtService.generateToken(
                            userDetails
                    );


            /*
             * Return the same LoginResponse
             * structure you already use.
             */
            LoginResponse response = loginResponse(newToken, user);


            return ResponseEntity.ok(
                    response
            );

        } catch (RuntimeException e) {

            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .build();
        }
    }


    /**
     * LOGOUT
     */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(
                    name = "refresh_token",
                    required = false
            )
            String token,
            HttpServletResponse response
    ) {

        /*
         * Revoke refresh token in database.
         */
        if (token != null && !token.isBlank()) {

            refreshTokenService.revokeToken(
                    token
            );
        }


        /*
         * Delete refresh-token cookie
         * from the browser.
         */
        Cookie cookie =
                new Cookie(
                        "refresh_token",
                        null
                );

        cookie.setHttpOnly(true);

        /*
         * false during localhost development.
         * Change to true in HTTPS production.
         */
        cookie.setSecure(false);

        cookie.setPath("/");

        cookie.setMaxAge(0);

        response.addCookie(cookie);


        return ResponseEntity.noContent()
                .build();
    }


    /**
     * Creates the refresh-token cookie.
     *
     * @param remember when true the cookie survives the
     *                 browser session for 30 days,
     *                 otherwise it is a session cookie.
     */
    private Cookie createRefreshCookie(
            String token,
            boolean remember
    ) {

        Cookie cookie =
                new Cookie(
                        "refresh_token",
                        token
                );

        /*
         * JavaScript cannot access this cookie.
         */
        cookie.setHttpOnly(true);


        /*
         * localhost = false
         *
         * Production HTTPS = true
         */
        cookie.setSecure(false);


        /*
         * Cookie available to
         * /api/auth/refresh and logout.
         */
        cookie.setPath("/");


        /*
         * 30 days when "Remember me" is checked,
         * browser session otherwise.
         */
        cookie.setMaxAge(
                remember
                        ? 60 * 60 * 24 * 30
                        : -1
        );


        return cookie;
    }

    private LoginResponse loginResponse(String token, User user) {
        return new LoginResponse(
                token,
                user.getEmail(),
                UserRole.fromValue(user.getRole()).code(),
                user.getName(),
                user.getNameArabic(),
                user.getDepartment(),
                user.isHasProfilePicture()
        );
    }
}