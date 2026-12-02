package com.basmat.erp.Service;

import com.basmat.erp.Entity.InvoiceRecord;
import com.basmat.erp.Entity.InvoiceRecord.InvoiceAuditEntry;
import com.basmat.erp.Entity.InvoiceRecord.InvoiceDetails;
import com.basmat.erp.Entity.InvoiceRecord.InvoiceDocument;
import com.basmat.erp.Repository.InvoiceRepository;
import com.basmat.erp.Repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class InvoicesService {

    private static final Set<String> STATUSES = Set.of(
            "Draft", "Submitted", "Under Review", "Approved", "Paid", "Delayed", "Rejected"
    );
    private static final Pattern ISO_DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    private final InvoiceRepository repository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<InvoiceRecord> listInvoices() {
        List<InvoiceRecord> invoices = repository.findAllByOrderBySubmittedDateDescIdAsc();
        invoices.forEach(this::initializeCollections);
        return invoices;
    }

    @Transactional
    public List<InvoiceRecord> initializeInvoices(List<InvoiceRecord> initialInvoices) {
        if (initialInvoices == null) {
            throw new InvoiceValidationException("Invoice list is required.");
        }
        if (repository.count() > 0) {
            return listInvoices();
        }

        Set<String> ids = new HashSet<>();
        for (InvoiceRecord invoice : initialInvoices) {
            normalizeAndValidate(invoice);
            String id = normalizeId(invoice.getId());
            if (!ids.add(id)) {
                throw new InvoiceValidationException("Duplicate invoice number: " + id);
            }
            invoice.setId(id);
            if (invoice.getAuditTrail() == null) invoice.setAuditTrail(new ArrayList<>());
            if (invoice.getDetails().getAuditTrail() == null) {
                invoice.getDetails().setAuditTrail(new ArrayList<>());
            }
            invoice.getDetails().setDocuments(generateDocuments(invoice));
        }
        List<InvoiceRecord> savedInvoices = repository.saveAllAndFlush(initialInvoices);
        savedInvoices.forEach(this::initializeCollections);
        return savedInvoices;
    }

    @Transactional(readOnly = true)
    public InvoiceRecord getInvoice(String id) {
        InvoiceRecord invoice = repository.findById(normalizeId(id))
                .orElseThrow(() -> new InvoiceNotFoundException("Invoice not found: " + id));
        initializeCollections(invoice);
        return invoice;
    }

    private void initializeCollections(InvoiceRecord invoice) {
        invoice.getAuditTrail().size();
        invoice.getDetails().getBoq().size();
        invoice.getDetails().getDocuments().size();
        invoice.getDetails().getAuditTrail().size();
    }

    @Transactional
    public InvoiceRecord createInvoice(InvoiceRecord incoming, Authentication authentication) {
        normalizeAndValidate(incoming);
        if (!"Draft".equals(incoming.getStatus())) {
            throw new InvoiceValidationException("New invoices must be created as drafts.");
        }
        String id = normalizeId(incoming.getId());
        if (repository.existsById(id)) {
            throw new InvoiceConflictException("Invoice number already exists: " + id);
        }

        incoming.setId(id);
        incoming.setAuditTrail(new ArrayList<>());
        incoming.getDetails().setAuditTrail(new ArrayList<>());
        incoming.getDetails().setDocuments(generateDocuments(incoming));
        recordActivity(incoming, "Created invoice draft", authentication);
        return repository.saveAndFlush(incoming);
    }

    @Transactional
    public InvoiceRecord updateInvoice(
            String id,
            InvoiceRecord incoming,
            Authentication authentication
    ) {
        String normalizedId = normalizeId(id);
        InvoiceRecord existing = getInvoice(normalizedId);
        ensureCanEdit(existing, authentication);
        if (incoming == null || !normalizedId.equals(normalizeId(incoming.getId()))) {
            throw new InvoiceValidationException("The invoice number cannot be changed.");
        }

        normalizeAndValidate(incoming);
        if (!existing.getStatus().equals(incoming.getStatus())) {
            throw new InvoiceValidationException("Use the invoice status endpoint to change workflow status.");
        }
        List<InvoiceAuditEntry> auditTrail = existing.getAuditTrail();
        List<InvoiceAuditEntry> detailAuditTrail = existing.getDetails().getAuditTrail();
        BeanUtils.copyProperties(incoming, existing, "id", "version", "auditTrail", "details");
        existing.setAuditTrail(auditTrail);
        incoming.getDetails().setAuditTrail(detailAuditTrail);
        incoming.getDetails().setDocuments(generateDocuments(incoming));
        existing.setDetails(incoming.getDetails());
        recordActivity(existing, "Updated invoice details", authentication);
        return repository.saveAndFlush(existing);
    }

    @Transactional
    public InvoiceRecord transitionInvoice(
            String id,
            String requestedStatus,
            Authentication authentication
    ) {
        InvoiceRecord invoice = getInvoice(id);
        String status = requestedStatus == null ? "" : requestedStatus.trim();
        if (!STATUSES.contains(status)) {
            throw new InvoiceValidationException("Invalid invoice status.");
        }
        if (status.equals(invoice.getStatus())) {
            throw new InvoiceValidationException("Invoice is already in status " + status + ".");
        }

        String activity = switch (status) {
            case "Submitted" -> {
                if (isRole(authentication, "PROCUREMENT")) {
                    if (!"Subcontractor".equals(invoice.getType())) {
                        throw new InvoiceForbiddenException("Procurement may only submit subcontractor invoices.");
                    }
                } else {
                    requireRole(authentication, "ADMIN", "PM", "ENGINEER", "FINANCE", "ACCOUNTANT");
                }
                if (!"Draft".equals(invoice.getStatus())) {
                    throw new InvoiceValidationException("Only draft invoices can be submitted.");
                }
                yield "Submitted invoice for approval";
            }
            case "Approved" -> {
                requireRole(authentication, "ADMIN", "PM", "FINANCE", "ACCOUNTANT");
                requireReviewable(invoice);
                invoice.setApprovalDate(LocalDate.now().toString());
                yield "Approved & issued payment certificate";
            }
            case "Rejected" -> {
                if (isRole(authentication, "PROCUREMENT")) {
                    if (!"Subcontractor".equals(invoice.getType())) {
                        throw new InvoiceForbiddenException("Procurement may only reject subcontractor invoices.");
                    }
                    requireReviewable(invoice);
                } else {
                    requireRole(authentication, "ADMIN", "PM", "FINANCE", "ACCOUNTANT");
                    requireReviewable(invoice);
                }
                yield "Rejected invoice";
            }
            case "Paid" -> {
                requireRole(authentication, "ADMIN", "FINANCE", "ACCOUNTANT");
                if (!"Approved".equals(invoice.getStatus())) {
                    throw new InvoiceValidationException("Only approved invoices can be marked paid.");
                }
                invoice.setPaidDate(LocalDate.now().toString());
                invoice.setHasWarning(false);
                yield "Marked as paid & bank deposit recorded";
            }
            case "Delayed" -> {
                requireRole(authentication, "ADMIN", "PM", "FINANCE", "PROCUREMENT");
                if (!Set.of("Approved", "Submitted", "Under Review").contains(invoice.getStatus())) {
                    throw new InvoiceValidationException("This invoice cannot be marked delayed.");
                }
                invoice.setHasWarning(true);
                yield "Invoice flagged as delayed";
            }
            case "Under Review" -> {
                requireRole(authentication, "ADMIN", "PM", "FINANCE", "ACCOUNTANT");
                if (!"Submitted".equals(invoice.getStatus())) {
                    throw new InvoiceValidationException("Only submitted invoices can enter review.");
                }
                yield "Invoice moved to review";
            }
            default -> throw new InvoiceValidationException("Invoice cannot transition to " + status + ".");
        };

        invoice.setStatus(status);
        invoice.getDetails().setDocuments(generateDocuments(invoice));
        recordActivity(invoice, activity, authentication);
        return repository.saveAndFlush(invoice);
    }

    @Transactional
    public InvoiceRecord recordActivity(String id, String title, Authentication authentication) {
        InvoiceRecord invoice = getInvoice(id);
        if (title == null || title.isBlank() || title.length() > 300) {
            throw new InvoiceValidationException("Activity title is required and must be at most 300 characters.");
        }
        requireRole(authentication, "ADMIN", "PM", "ENGINEER", "PROCUREMENT", "FINANCE", "ACCOUNTANT");
        recordActivity(invoice, title.trim(), authentication);
        return repository.saveAndFlush(invoice);
    }

    @Transactional
    public void deleteInvoice(String id) {
        InvoiceRecord invoice = getInvoice(id);
        repository.delete(invoice);
    }

    private void normalizeAndValidate(InvoiceRecord invoice) {
        if (invoice == null) {
            throw new InvoiceValidationException("Invoice data is required.");
        }
        invoice.setId(normalizeId(invoice.getId()));
        requireText(invoice.getReportMonth(), "Report month", 20);
        requireText(invoice.getProjectCode(), "Project code", 80);
        requireText(invoice.getProject(), "Project", 300);
        requireText(invoice.getClient(), "Client", 240);
        requireText(invoice.getPeriod(), "Billing period", 120);
        requireText(invoice.getSubmittedDate(), "Submission date", 40);
        requireText(invoice.getGross(), "Gross amount", 80);
        requireText(invoice.getDeductions(), "Deductions", 80);
        requireText(invoice.getNetAmount(), "Net amount", 80);
        requireText(invoice.getDueDate(), "Due date", 40);
        if (!ISO_DATE.matcher(invoice.getSubmittedDate()).matches()
                || !ISO_DATE.matcher(invoice.getDueDate()).matches()
                || (invoice.getApprovalDate() != null && !ISO_DATE.matcher(invoice.getApprovalDate()).matches())
                || (invoice.getPaidDate() != null && !ISO_DATE.matcher(invoice.getPaidDate()).matches())) {
            throw new InvoiceValidationException("Invoice dates must use YYYY-MM-DD format.");
        }
        if (!Set.of("Client Invoice", "Subcontractor").contains(invoice.getType())) {
            throw new InvoiceValidationException("Invalid invoice type.");
        }
        if (!STATUSES.contains(invoice.getStatus())) {
            throw new InvoiceValidationException("Invalid invoice status.");
        }
        if (invoice.getGrossValue() == null || invoice.getGrossValue().signum() < 0
                || invoice.getNetAmountValue() == null || invoice.getNetAmountValue().signum() < 0
                || (invoice.getPaymentTermsDays() != null && invoice.getPaymentTermsDays() < 0)
                || (invoice.getPenalties() != null && invoice.getPenalties().signum() < 0)) {
            throw new InvoiceValidationException("Invoice amounts and payment terms must be non-negative.");
        }

        InvoiceDetails details = invoice.getDetails();
        if (details == null) {
            details = new InvoiceDetails();
            invoice.setDetails(details);
        }
        if (details.getCumulativeGross() == null || details.getCumulativeGross().signum() < 0
                || details.getAdvanceRecovery() == null || details.getAdvanceRecovery().signum() < 0
                || details.getRetention() == null || details.getRetention().signum() < 0
                || (details.getPenalties() != null && details.getPenalties().signum() < 0)
                || !isOptionalPercent(details.getVatRate())) {
            throw new InvoiceValidationException("Invoice detail amounts or tax rate are invalid.");
        }
        if (details.getBoq() == null) details.setBoq(new ArrayList<>());
        if (details.getDocuments() == null) details.setDocuments(new ArrayList<>());
        if (details.getAuditTrail() == null) details.setAuditTrail(new ArrayList<>());
        for (InvoiceRecord.InvoiceBoqLine line : details.getBoq()) {
            if (line == null || isBlank(line.getItemNumber()) || line.getItemNumber().length() > 40
                    || isBlank(line.getDescription()) || line.getDescription().length() > 500
                    || isBlank(line.getUnit()) || line.getUnit().length() > 80
                    || isNegative(line.getPrice()) || isNegative(line.getPreviousQuantity())
                    || isNegative(line.getCurrentQuantity()) || isNegative(line.getCumulativeQuantity())
                    || isNegative(line.getCurrentAmount())) {
                throw new InvoiceValidationException("Invoice BOQ lines are invalid.");
            }
        }
        if (invoice.getAuditTrail() == null) invoice.setAuditTrail(new ArrayList<>());
    }

    private List<InvoiceDocument> generateDocuments(InvoiceRecord invoice) {
        String reference = invoice.getId();
        String invoiceNumber = reference.substring(reference.lastIndexOf('-') + 1);
        String year = invoice.getSubmittedDate().substring(0, 4);
        String subcontractorPrefix = "Subcontractor".equals(invoice.getType()) ? "SUB-" : "";
        String draftMarker = "Draft".equals(invoice.getStatus()) ? "DRAFT-" : "";
        String referenceYear = "Draft".equals(invoice.getStatus()) ? "DRAFT" : year;
        return new ArrayList<>(List.of(
                document("certificate", "verified_user", "Payment Certificate",
                        subcontractorPrefix + "CERT-" + year + "-" + draftMarker + invoiceNumber),
                document("claim", "description", "Financial Claim",
                        subcontractorPrefix + "CLM-" + year + "-" + draftMarker + invoiceNumber),
                document("tax-invoice", "qr_code_2", "Tax Invoice (Fatoora)",
                        "FAT-" + subcontractorPrefix + referenceYear + "-" + invoiceNumber),
                document("journal-entry", "receipt_long", "Accounting Journal Entry",
                        subcontractorPrefix + "JV-" + referenceYear + "-" + invoiceNumber)
        ));
    }

    private InvoiceDocument document(String kind, String icon, String title, String reference) {
        InvoiceDocument document = new InvoiceDocument();
        document.setKind(kind);
        document.setIcon(icon);
        document.setTitle(title);
        document.setReference(reference);
        return document;
    }

    private void recordActivity(InvoiceRecord invoice, String title, Authentication authentication) {
        String email = authentication.getName();
        String displayName = userRepository.findByEmail(email)
                .map(user -> user.getName() == null || user.getName().isBlank() ? email : user.getName())
                .orElse(email);
        String role = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .findFirst()
                .orElse("USER");
        InvoiceAuditEntry entry = new InvoiceAuditEntry();
        entry.setTitle(title);
        entry.setUser("User: " + displayName + " (" + role + ")");
        entry.setDate(Instant.now().toString());
        invoice.getAuditTrail().add(entry);
        invoice.getDetails().getAuditTrail().add(entry);
    }

    private void ensureCanEdit(InvoiceRecord invoice, Authentication authentication) {
        if (isRole(authentication, "ADMIN")) return;
        if (isRole(authentication, "FINANCE", "ACCOUNTANT")
                && !"Paid".equals(invoice.getStatus()) && !"Rejected".equals(invoice.getStatus())) return;
        if (isRole(authentication, "ENGINEER") && "Draft".equals(invoice.getStatus())) return;
        if (isRole(authentication, "PROCUREMENT") && "Subcontractor".equals(invoice.getType())
                && "Draft".equals(invoice.getStatus())) return;
        if (isRole(authentication, "PM")
                && Set.of("Draft", "Under Review").contains(invoice.getStatus())) return;
        throw new InvoiceForbiddenException("You do not have permission to edit this invoice.");
    }

    private void requireReviewable(InvoiceRecord invoice) {
        if (!Set.of("Submitted", "Under Review").contains(invoice.getStatus())) {
            throw new InvoiceValidationException("Only submitted invoices can be reviewed.");
        }
    }

    private void requireRole(Authentication authentication, String... allowedRoles) {
        if (!isRole(authentication, allowedRoles)) {
            throw new InvoiceForbiddenException("You do not have permission to perform this invoice action.");
        }
    }

    private boolean isRole(Authentication authentication, String... roles) {
        if (authentication == null) return false;
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> List.of(roles).stream().anyMatch(role ->
                        authority.equals("ROLE_" + role)));
    }

    private boolean isOptionalPercent(BigDecimal value) {
        return value == null || (value.signum() >= 0 && value.compareTo(BigDecimal.valueOf(100)) <= 0);
    }

    private boolean isNegative(BigDecimal value) {
        return value == null || value.signum() < 0;
    }

    private void requireText(String value, String label, int maxLength) {
        if (isBlank(value) || value.length() > maxLength) {
            throw new InvoiceValidationException(label + " is required and must be at most " + maxLength + " characters.");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private String normalizeId(String id) {
        if (isBlank(id) || id.trim().length() > 80
                || !id.trim().matches("[A-Za-z0-9-]+")) {
            throw new InvoiceValidationException(
                    "Invoice number is required and may contain only letters, numbers, and hyphens."
            );
        }
        return id.trim().toUpperCase(Locale.ROOT);
    }

    public static class InvoiceNotFoundException extends RuntimeException {
        public InvoiceNotFoundException(String message) { super(message); }
    }

    public static class InvoiceValidationException extends RuntimeException {
        public InvoiceValidationException(String message) { super(message); }
    }

    public static class InvoiceConflictException extends RuntimeException {
        public InvoiceConflictException(String message) { super(message); }
    }

    public static class InvoiceForbiddenException extends RuntimeException {
        public InvoiceForbiddenException(String message) { super(message); }
    }
}
