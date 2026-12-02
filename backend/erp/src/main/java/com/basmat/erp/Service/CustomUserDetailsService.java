package com.basmat.erp.Service;


import com.basmat.erp.Entity.User;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Security.UserRole;
import lombok.RequiredArgsConstructor;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService
        implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String email)
            throws UsernameNotFoundException {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "User not found"
                        )
                );

        UserRole role;
        try {
            role = UserRole.fromValue(user.getRole());
        } catch (IllegalArgumentException exception) {
            throw new UsernameNotFoundException("User has an unsupported role.");
        }

        return new org.springframework.security.core.userdetails.User(
                user.getEmail(),
                user.getPassword(),
                user.isEnabled(),
                true,
                true,
                true,
                List.of(
                        new SimpleGrantedAuthority(role.authority())
                )
        );
    }
}