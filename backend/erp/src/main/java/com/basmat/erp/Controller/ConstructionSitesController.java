package com.basmat.erp.Controller;

import com.basmat.erp.dto.construction.ConstructionSitesSaveRequest;
import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Service.ConstructionSitesService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/construction-sites/projects")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class ConstructionSitesController {

    private final ConstructionSitesService service;

    @GetMapping
    public List<ConstructionSite> listProjects() {
        return service.listProjects();
    }

    @PutMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'ENGINEER', 'PROCUREMENT')")
    public List<ConstructionSite> saveProjects(@RequestBody ConstructionSitesSaveRequest request) {
        return service.saveProjects(request == null ? null : request.projects());
    }

    @PostMapping("/from-tender/{reference}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM', 'PROCUREMENT')")
    public ResponseEntity<ConstructionSite> convertWonTender(@PathVariable String reference) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.convertWonTender(reference));
    }

    @DeleteMapping("/{code}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GM', 'PM')")
    public ResponseEntity<Void> deleteProject(@PathVariable String code) {
        service.deleteProject(code);
        return ResponseEntity.noContent().build();
    }
}
