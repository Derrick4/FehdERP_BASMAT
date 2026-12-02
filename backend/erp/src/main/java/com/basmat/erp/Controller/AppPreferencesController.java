package com.basmat.erp.Controller;

import com.basmat.erp.Service.AppPreferencesService;
import com.basmat.erp.dto.AppPreferenceRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/preferences")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class AppPreferencesController {

    private final AppPreferencesService preferencesService;

    @GetMapping
    public Map<String, String> getPreferences(Authentication authentication) {
        return preferencesService.getPreferences(authentication.getName());
    }

    @PutMapping("/{key}")
    public void savePreference(
            @PathVariable String key,
            @Valid @RequestBody AppPreferenceRequest request,
            Authentication authentication
    ) {
        preferencesService.savePreference(authentication.getName(), key, request.value());
    }
}
