package com.basmat.erp.Service;

import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.Entity.ConstructionSite;
import com.basmat.erp.Repository.ConstructionSitesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ConstructionSitesService {

    private final ConstructionSitesRepository repository;
    private final TenderRepository tenderRepository;

    @Transactional(readOnly = true)
    public List<ConstructionSite> listProjects() {
        List<ConstructionSite> projects = repository.findAllByOrderByCodeAsc();
        projects.forEach(this::initializeProjectCollections);
        return projects;
    }

    @Transactional(readOnly = true)
    public ConstructionSite getProject(String code) {
        ConstructionSite project = repository.findById(normalizeCode(code))
                .orElseThrow(() -> new ConstructionSitesNotFoundException("Project not found: " + code));
        initializeProjectCollections(project);
        return project;
    }

    private void initializeProjectCollections(ConstructionSite project) {
        project.getMilestones().size();
        project.getTeamMembers().size();
        project.getBoqItems().size();
        project.getRisks().size();
        project.getChangeOrders().size();
        project.getDocuments().size();
        project.getSitePhotos().size();
        project.getInvoices().size();
        project.getInvoiceBoqLines().size();
        project.getMaterials().size();
        project.getSubcontractors().size();
        project.getObservations().size();
        project.getSnagItems().size();
        project.getHandoverCertificates().size();
        project.getScheduleActivities().size();
        project.getReportWorkforceBreakdown().size();
        project.getReportEquipment().size();
        project.getReportMaterials().size();
        project.getReportExecutedWorks().size();
    }

    @Transactional
    public List<ConstructionSite> saveProjects(List<ConstructionSite> projects) {
        if (projects == null) {
            throw new ConstructionSitesValidationException("Project list is required.");
        }

        Set<String> codes = new HashSet<>();
        for (ConstructionSite project : projects) {
            if (project != null) {
                normalizeCollections(project);
            }
            validate(project);
            String code = normalizeCode(project.getCode());
            if (!codes.add(code)) {
                throw new ConstructionSitesValidationException("Duplicate project code: " + code);
            }
        }

        try {
            List<ConstructionSite> saved = projects.stream()
                    .map(this::saveProject)
                    .toList();
            return repository.saveAllAndFlush(saved);
        } catch (DataIntegrityViolationException exception) {
            throw new ConstructionSitesConflictException(
                    "Project data conflicts with an existing project or tender conversion."
            );
        }
    }

    @Transactional
    public ConstructionSite convertWonTender(String reference) {
        String normalizedReference = normalizeReference(reference);
        TenderRecord tender = tenderRepository.findByReference(normalizedReference)
                .orElseThrow(() -> new ConstructionSitesNotFoundException(
                        "Tender not found: " + normalizedReference
                ));
        if (!"Won".equalsIgnoreCase(tender.getStatus())
                && !"Won/Awarded".equalsIgnoreCase(tender.getStatus())) {
            throw new ConstructionSitesValidationException(
                    "Only a won or awarded tender can be converted to a project."
            );
        }
        if (repository.existsByOriginTenderReference(normalizedReference)) {
            throw new ConstructionSitesConflictException("This tender has already been converted.");
        }

        String projectCode = "PRJ-" + normalizedReference.replaceFirst("^TND-", "");
        if (repository.existsById(projectCode)) {
            throw new ConstructionSitesConflictException("Project code already exists: " + projectCode);
        }
        ConstructionSite project = new ConstructionSite();
        project.setCode(projectCode);
        project.setOriginTenderReference(normalizedReference);
        project.setName(tender.getTitle());
        project.setClient(tender.getClientAuthority());
        project.setSector(tender.getSector());
        project.setBudget(tender.getTenderValue());
        project.setStatus("Planning");
        return repository.saveAndFlush(project);
    }

    @Transactional
    public void deleteProject(String code) {
        String normalizedCode = normalizeCode(code);
        ConstructionSite project = repository.findById(normalizedCode)
                .orElseThrow(() -> new ConstructionSitesNotFoundException(
                        "Project not found: " + normalizedCode
                ));
        repository.delete(project);
    }

    private ConstructionSite saveProject(ConstructionSite incoming) {
        String code = normalizeCode(incoming.getCode());
        incoming.setCode(code);
        normalizeCollections(incoming);
        ConstructionSite existing = repository.findById(code).orElse(null);
        if (existing == null) {
            validateTenderOrigin(incoming.getOriginTenderReference(), code);
            return incoming;
        }

        String originTenderReference = existing.getOriginTenderReference();
        BeanUtils.copyProperties(
                incoming, existing,
                "code", "version", "originTender", "originTenderReference"
        );
        existing.setOriginTenderReference(originTenderReference);
        return existing;
    }

    private void validateTenderOrigin(String reference, String projectCode) {
        if (reference == null || reference.isBlank()) {
            return;
        }
        String normalized = normalizeReference(reference);
        if (!tenderRepository.existsByReference(normalized)) {
            throw new ConstructionSitesValidationException("Origin tender does not exist.");
        }
        if (repository.existsByOriginTenderReference(normalized)) {
            throw new ConstructionSitesConflictException("This tender has already been converted.");
        }
        if (!projectCode.equals("PRJ-" + normalized.replaceFirst("^TND-", ""))) {
            throw new ConstructionSitesValidationException("Project code does not match the origin tender.");
        }
    }

    private void normalizeCollections(ConstructionSite project) {
        if (project.getMilestones() == null) project.setMilestones(List.of());
        if (project.getTeamMembers() == null) project.setTeamMembers(List.of());
        if (project.getBoqItems() == null) project.setBoqItems(List.of());
        if (project.getRisks() == null) project.setRisks(List.of());
        if (project.getChangeOrders() == null) project.setChangeOrders(List.of());
        if (project.getDocuments() == null) project.setDocuments(List.of());
        if (project.getSitePhotos() == null) project.setSitePhotos(List.of());
        if (project.getInvoices() == null) project.setInvoices(List.of());
        if (project.getInvoiceBoqLines() == null) project.setInvoiceBoqLines(List.of());
        if (project.getMaterials() == null) project.setMaterials(List.of());
        if (project.getSubcontractors() == null) project.setSubcontractors(List.of());
        if (project.getObservations() == null) project.setObservations(List.of());
        if (project.getSnagItems() == null) project.setSnagItems(List.of());
        if (project.getHandoverCertificates() == null) project.setHandoverCertificates(List.of());
        if (project.getScheduleActivities() == null) project.setScheduleActivities(List.of());
        if (project.getReportWorkforceBreakdown() == null) project.setReportWorkforceBreakdown(List.of());
        if (project.getReportEquipment() == null) project.setReportEquipment(List.of());
        if (project.getReportMaterials() == null) project.setReportMaterials(List.of());
        if (project.getReportExecutedWorks() == null) project.setReportExecutedWorks(List.of());
    }

    private void validate(ConstructionSite project) {
        if (project == null || project.getCode() == null || project.getCode().isBlank()
                || project.getName() == null || project.getName().isBlank()) {
            throw new ConstructionSitesValidationException("Project code and name are required.");
        }
        if (project.getCode().length() > 40 || project.getName().length() > 300) {
            throw new ConstructionSitesValidationException("Project code or name exceeds the allowed length.");
        }
        if (project.getBudget() == null || project.getBudget().signum() < 0
                || project.getActualCost() == null || project.getActualCost().signum() < 0
                || !isPercent(project.getProgress())
                || project.getRetentionAmount() == null || project.getRetentionAmount().signum() < 0
                || !isPercent(project.getRetentionPercent())
                || !isPercent(project.getWeightedScheduleProgress())) {
            throw new ConstructionSitesValidationException(
                    "Budget, actual cost, retention, and progress values must be valid."
            );
        }
        if (project.getStatus() == null
                || !Set.of("Active", "At Risk", "Planning").contains(project.getStatus())) {
            throw new ConstructionSitesValidationException("Invalid construction project status.");
        }

        for (ConstructionSite.Invoice invoice : project.getInvoices()) {
            if (invoice == null || invoice.getGross() == null || invoice.getGross().signum() < 0
                    || invoice.getDeductions() == null || invoice.getDeductions().signum() < 0
                    || invoice.getNet() == null || invoice.getNet().signum() < 0
                    || invoice.getVat() == null || invoice.getVat().signum() < 0
                    || (invoice.getPaymentTermsDays() != null && invoice.getPaymentTermsDays() < 0)
                    || !isOptionalPercent(invoice.getAdvanceRecoveryRate())
                    || !isOptionalPercent(invoice.getRetentionRate())
                    || !isOptionalPercent(invoice.getVatRate())
                    || (invoice.getPenalties() != null && invoice.getPenalties().signum() < 0)) {
                throw new ConstructionSitesValidationException("Invoice amounts cannot be negative or empty.");
            }
        }
        Set<String> invoiceReferences = new HashSet<>();
        for (ConstructionSite.Invoice invoice : project.getInvoices()) {
            if (invoice == null || invoice.getReference() == null || invoice.getReference().isBlank()
                    || !invoiceReferences.add(invoice.getReference().trim().toUpperCase(Locale.ROOT))) {
                throw new ConstructionSitesValidationException(
                        "Invoice references must be present and unique within a project."
                );
            }
        }
        for (ConstructionSite.InvoiceBoqLine line : project.getInvoiceBoqLines()) {
            if (line == null || line.getInvoiceReference() == null
                    || !invoiceReferences.contains(line.getInvoiceReference().trim().toUpperCase(Locale.ROOT))
                    || line.getUnitPrice() == null || line.getUnitPrice().signum() < 0
                    || line.getPreviousQuantity() == null || line.getPreviousQuantity().signum() < 0
                    || line.getCurrentQuantity() == null || line.getCurrentQuantity().signum() < 0) {
                throw new ConstructionSitesValidationException("Invoice BOQ line values are invalid.");
            }
        }
        for (ConstructionSite.ScheduleActivity activity : project.getScheduleActivities()) {
            if (activity == null || !isPercent(activity.getProgress()) || !isPercent(activity.getWeight())
                    || !isPercent(activity.getPhaseWeight()) || !isPercent(activity.getPhaseProgress())) {
                throw new ConstructionSitesValidationException(
                        "Schedule activity and phase percentages must be between 0 and 100."
                );
            }
        }
        for (ConstructionSite.Subcontractor subcontractor : project.getSubcontractors()) {
            if (subcontractor == null || subcontractor.getValue() == null || subcontractor.getValue().signum() < 0
                    || !isPercent(subcontractor.getProgress())) {
                throw new ConstructionSitesValidationException("Subcontractor value or progress is invalid.");
            }
        }
    }

    private boolean isPercent(BigDecimal value) {
        return value != null && value.signum() >= 0
                && value.compareTo(BigDecimal.valueOf(100)) <= 0;
    }

    private boolean isOptionalPercent(BigDecimal value) {
        return value == null || isPercent(value);
    }

    private String normalizeCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ConstructionSitesValidationException("Project code is required.");
        }
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeReference(String reference) {
        if (reference == null || reference.isBlank()) {
            throw new ConstructionSitesValidationException("Tender reference is required.");
        }
        return reference.trim().toUpperCase(Locale.ROOT);
    }

    public static class ConstructionSitesValidationException extends RuntimeException {
        public ConstructionSitesValidationException(String message) { super(message); }
    }

    public static class ConstructionSitesConflictException extends RuntimeException {
        public ConstructionSitesConflictException(String message) { super(message); }
    }

    public static class ConstructionSitesNotFoundException extends RuntimeException {
        public ConstructionSitesNotFoundException(String message) { super(message); }
    }
}
