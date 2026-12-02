package com.basmat.erp.Security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    @Value("${jwt.secret}")
    private String secret;

    /*
     * Access token lifetime.
     *
     * 900000 milliseconds = 15 minutes.
     */
    @Value("${jwt.access-token-expiration}")
    private long accessTokenExpiration;

    /*
     * Refresh token lifetime.
     *
     * 2592000000 milliseconds = 30 days.
     */
    @Value("${jwt.refresh-token-expiration}")
    private long refreshTokenExpiration;


    /**
     * Creates the signing key used for JWT.
     */
    private SecretKey getSigningKey() {

        return Keys.hmacShaKeyFor(
                secret.getBytes(StandardCharsets.UTF_8)
        );
    }


    /**
     * Generates a short-lived ACCESS TOKEN.
     *
     * This token is used by Angular when calling
     * protected ERP API endpoints.
     */
    public String generateToken(
            UserDetails userDetails
    ) {

        return Jwts.builder()

                .subject(
                        userDetails.getUsername()
                )

                .issuedAt(
                        new Date()
                )

                .expiration(
                        new Date(
                                System.currentTimeMillis()
                                        + accessTokenExpiration
                        )
                )

                .signWith(
                        getSigningKey()
                )

                .compact();
    }


    /**
     * Generates a long-lived REFRESH TOKEN.
     *
     * This token is intended to be stored in an
     * HttpOnly cookie by the backend.
     */
    public String generateRefreshToken(
            UserDetails userDetails
    ) {

        return Jwts.builder()

                .subject(
                        userDetails.getUsername()
                )

                .issuedAt(
                        new Date()
                )

                .expiration(
                        new Date(
                                System.currentTimeMillis()
                                        + refreshTokenExpiration
                        )
                )

                .signWith(
                        getSigningKey()
                )

                .compact();
    }


    /**
     * Extracts the username/email from a JWT.
     */
    public String extractUsername(
            String token
    ) {

        Claims claims = getClaims(token);

        return claims.getSubject();
    }


    /**
     * Checks whether the token belongs to the
     * authenticated user and is not expired.
     */
    public boolean isTokenValid(
            String token,
            UserDetails userDetails
    ) {

        try {

            String username =
                    extractUsername(token);

            return username.equals(
                    userDetails.getUsername()
            )
                    && !isTokenExpired(token);

        } catch (Exception e) {

            return false;
        }
    }


    /**
     * Checks whether a JWT has expired.
     */
    private boolean isTokenExpired(
            String token
    ) {

        return getClaims(token)
                .getExpiration()
                .before(new Date());
    }


    /**
     * Parses and verifies the JWT.
     *
     * If the token has been modified,
     * has an invalid signature, or is malformed,
     * this method throws an exception.
     */
    private Claims getClaims(
            String token
    ) {

        return Jwts.parser()

                .verifyWith(
                        getSigningKey()
                )

                .build()

                .parseSignedClaims(token)

                .getPayload();
    }
}