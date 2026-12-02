package com.basmat.erp.Service;

import com.basmat.erp.Entity.TenderDocument;
import com.basmat.erp.Entity.TenderBoqItem;
import com.basmat.erp.Entity.TenderDecisionCriterion;
import com.basmat.erp.Entity.TenderFormData;
import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Entity.TenderTechnicalOfferSection;
import com.basmat.erp.Entity.TenderTechnicalOfferTemplate;
import com.basmat.erp.Entity.TenderWorkflowData;
import com.basmat.erp.Entity.TenderWorkflowStage;
import com.basmat.erp.Repository.TenderDocumentRepository;
import com.basmat.erp.Repository.TenderRepository;
import com.basmat.erp.dto.TenderDetailResponse;
import com.basmat.erp.dto.TenderDocumentResponse;
import com.basmat.erp.dto.TenderResponse;
import com.basmat.erp.dto.TenderFormDataRequest;
import com.basmat.erp.dto.TenderUpsertRequest;
import com.basmat.erp.dto.TenderWorkflowDataRequest;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TenderService {

    private static final long MAX_DOCUMENT_BYTES = 25L * 1024 * 1024;
    private static final List<String> ALLOWED_EXTENSIONS = List.of(
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".png", ".jpg", ".jpeg", ".txt"
    );

    private final TenderRepository tenderRepository;
    private final TenderDocumentRepository documentRepository;
    private final ObjectMapper objectMapper;

    @Value("${tenders.upload-dir:uploads/tenders}")
    private String uploadDirectory;

    @Transactional(readOnly = true)
    public List<TenderResponse> list(String query, String sector, String status) {
        return tenderRepository.findAllByOrderByUpdatedAtDesc().stream()
                .filter(tender -> query == null || query.isBlank()
                        || tender.getReference().toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT))
                        || tender.getTitle().toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT))
                        || tender.getClientAuthority().toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)))
                .filter(tender -> sector == null || sector.isBlank() || "all".equalsIgnoreCase(sector)
                        || tender.getSector().equalsIgnoreCase(sector))
                .filter(tender -> status == null || status.isBlank() || "all".equalsIgnoreCase(status)
                        || tender.getStatus().equalsIgnoreCase(status))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public TenderDetailResponse get(String reference) {
        TenderRecord tender = findTender(reference);
        migrateLegacyWorkspace(tender);
        return new TenderDetailResponse(
                toResponse(tender),
                toFormDataRequest(tender.getFormData()),
                toWorkflowDataRequest(tender.getWorkflowData()),
                documents(reference)
        );
    }

    @Transactional
    public TenderResponse create(TenderUpsertRequest request) {
        String reference = normalizeReference(request.reference());
        if (tenderRepository.existsByReference(reference)) {
            throw new TenderConflictException("Tender reference already exists: " + reference);
        }

        Instant now = Instant.now();
        TenderRecord tender = TenderRecord.builder()
                .reference(reference)
                .title(request.title().trim())
                .clientAuthority(request.clientAuthority().trim())
                .sector(request.sector().trim())
                .status(request.status().trim())
                .currency(normalizeCurrency(request.currency()))
                .tenderValue(request.tenderValue())
                .bidBond(request.bidBond())
                .currentStage(1)
                .workspaceJson("{}")
                .formData(toFormData(request.formData()))
                .createdAt(now)
                .updatedAt(now)
                .build();

        try {
            return toResponse(tenderRepository.save(tender));
        } catch (DataIntegrityViolationException exception) {
            throw new TenderConflictException("Tender reference already exists: " + reference);
        }
    }

    @Transactional
    public TenderResponse update(String reference, TenderUpsertRequest request) {
        TenderRecord tender = findTender(reference);
        String normalizedReference = normalizeReference(request.reference());
        if (!tender.getReference().equals(normalizedReference)) {
            throw new TenderValidationException("Tender reference cannot be changed.");
        }
        tender.setTitle(request.title().trim());
        tender.setClientAuthority(request.clientAuthority().trim());
        tender.setSector(request.sector().trim());
        tender.setStatus(request.status().trim());
        tender.setCurrency(normalizeCurrency(request.currency()));
        tender.setTenderValue(request.tenderValue());
        tender.setBidBond(request.bidBond());
        if (request.formData() != null) {
            tender.setFormData(toFormData(request.formData()));
        }
        tender.setUpdatedAt(Instant.now());
        return toResponse(tenderRepository.save(tender));
    }

    @Transactional
    public TenderWorkflowDataRequest saveWorkflowData(String reference, TenderWorkflowDataRequest request) {
        if (request == null) {
            throw new TenderValidationException("Workflow data is required.");
        }
        TenderRecord tender = findTender(reference);
        TenderWorkflowData workflow = tender.getWorkflowData();
        if (workflow == null) {
            workflow = new TenderWorkflowData();
            workflow.setTender(tender);
            workflow.setTenderId(tender.getId());
            tender.setWorkflowData(workflow);
        }
        replaceWorkflowData(workflow, request);
        tender.setCurrentStage(Math.max(1, Math.min(21, workflow.getActiveStageIndex() + 1)));
        tender.setUpdatedAt(Instant.now());
        tenderRepository.saveAndFlush(tender);
        return toWorkflowDataRequest(workflow);
    }

    @Transactional
    public void delete(String reference) {
        TenderRecord tender = findTender(reference);
        List<TenderDocument> documents = documentRepository.findByTenderReferenceOrderByUploadedAtDesc(reference);
        for (TenderDocument document : documents) {
            deleteStoredFile(document.getStorageKey());
        }
        documentRepository.deleteByTenderReference(reference);
        tenderRepository.delete(tender);
    }

    @Transactional
    public TenderDocumentResponse upload(String reference, String sectionName, MultipartFile file) {
        findTender(reference);
        if (file == null || file.isEmpty()) {
            throw new TenderValidationException("Select a non-empty document to upload.");
        }
        if (file.getSize() > MAX_DOCUMENT_BYTES) {
            throw new TenderValidationException("Tender documents must be 25 MB or smaller.");
        }

        String originalName = safeOriginalName(file.getOriginalFilename());
        String extension = fileExtension(originalName);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new TenderValidationException("Unsupported tender document type.");
        }

        String documentId = UUID.randomUUID().toString();
        String storageKey = UUID.randomUUID() + extension;
        Path target = uploadPath(storageKey);
        try {
            Files.createDirectories(target.getParent());
            file.transferTo(target);
        } catch (IOException exception) {
            throw new TenderStorageException("Tender document could not be stored.");
        }

        TenderDocument document = TenderDocument.builder()
                .id(documentId)
                .tenderReference(reference)
                .originalFileName(originalName)
                .storageKey(storageKey)
                .contentType(resolveContentType(file.getContentType(), extension))
                .sizeBytes(file.getSize())
                .sectionName(sectionName == null || sectionName.isBlank() ? "General" : sectionName.trim())
                .uploadedAt(Instant.now())
                .build();

        try {
            return toDocumentResponse(documentRepository.save(document));
        } catch (RuntimeException exception) {
            deleteStoredFile(storageKey);
            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public List<TenderDocumentResponse> documents(String reference) {
        findTender(reference);
        return documentRepository.findByTenderReferenceOrderByUploadedAtDesc(reference).stream()
                .map(this::toDocumentResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DownloadedTenderDocument download(String reference, String documentId) {
        findTender(reference);
        TenderDocument document = documentRepository.findByIdAndTenderReference(documentId, reference)
                .orElseThrow(() -> new TenderNotFoundException("Tender document not found."));
        Path path = uploadPath(document.getStorageKey());
        Resource resource = new FileSystemResource(path);
        if (!resource.exists() || !resource.isReadable()) {
            throw new TenderNotFoundException("Tender document file is unavailable.");
        }
        return new DownloadedTenderDocument(document, resource);
    }

    @Transactional
    public void deleteDocument(String reference, String documentId) {
        findTender(reference);
        TenderDocument document = documentRepository.findByIdAndTenderReference(documentId, reference)
                .orElseThrow(() -> new TenderNotFoundException("Tender document not found."));
        documentRepository.delete(document);
        deleteStoredFile(document.getStorageKey());
    }

    private TenderRecord findTender(String reference) {
        return tenderRepository.findByReference(normalizeReference(reference))
                .orElseThrow(() -> new TenderNotFoundException("Tender not found: " + reference));
    }

    private TenderResponse toResponse(TenderRecord tender) {
        return new TenderResponse(
                tender.getId(), tender.getReference(), tender.getTitle(), tender.getClientAuthority(),
                tender.getSector(), tender.getStatus(), tender.getCurrency(), tender.getTenderValue(),
                tender.getBidBond(), tender.getCurrentStage(), tender.getVersion(), tender.getCreatedAt(), tender.getUpdatedAt()
        );
    }

    private TenderDocumentResponse toDocumentResponse(TenderDocument document) {
        return new TenderDocumentResponse(
                document.getId(), document.getTenderReference(), document.getOriginalFileName(),
                document.getContentType(), document.getSizeBytes(), document.getSectionName(), document.getUploadedAt()
        );
    }

    private TenderFormData toFormData(TenderFormDataRequest request) {
        TenderFormData data = new TenderFormData();
        if (request == null) {
            return data;
        }
        data.setReferenceNumber(text(request.referenceNumber()));
        data.setTitleAr(text(request.titleAr()));
        data.setTitleEn(text(request.titleEn()));
        data.setMasterClient(text(request.masterClient()));
        data.setClientAr(text(request.clientAr()));
        data.setClientEn(text(request.clientEn()));
        data.setPlatform(text(request.platform()));
        data.setCategory(text(request.category()));
        data.setLocation(text(request.location()));
        data.setSector(text(request.sector()));
        data.setScopeDescription(text(request.scopeDescription()));
        data.setEstimatedValue(request.estimatedValue());
        data.setCurrency(request.currency() == null || request.currency().isBlank() ? "SAR" : request.currency().trim());
        data.setInitialBond(request.initialBond());
        data.setRfpDocumentCost(request.rfpDocumentCost());
        data.setExecutionDurationMonths(request.executionDurationMonths());
        data.setPublicationDate(text(request.publicationDate()));
        data.setSiteVisitDate(text(request.siteVisitDate()));
        data.setInquiriesDeadline(text(request.inquiriesDeadline()));
        data.setSubmissionDeadline(text(request.submissionDeadline()));
        data.setEnvelopeOpeningDate(text(request.envelopeOpeningDate()));
        data.setAwardDate(text(request.awardDate()));
        data.setResponsibleManager(text(request.responsibleManager()));
        data.setWinProbability(request.winProbability());
        data.setRiskLevel(text(request.riskLevel()));
        data.setInitialStatus(text(request.initialStatus()));
        data.setSupervision(text(request.supervision()));
        return data;
    }

    private TenderFormDataRequest toFormDataRequest(TenderFormData data) {
        if (data == null) {
            return null;
        }
        return new TenderFormDataRequest(
                text(data.getReferenceNumber()), text(data.getTitleAr()), text(data.getTitleEn()),
                text(data.getMasterClient()), text(data.getClientAr()), text(data.getClientEn()),
                text(data.getPlatform()), text(data.getCategory()), text(data.getLocation()),
                text(data.getSector()), text(data.getScopeDescription()), data.getEstimatedValue(),
                data.getCurrency() == null || data.getCurrency().isBlank() ? "SAR" : data.getCurrency(),
                data.getInitialBond(), data.getRfpDocumentCost(), data.getExecutionDurationMonths(),
                text(data.getPublicationDate()), text(data.getSiteVisitDate()), text(data.getInquiriesDeadline()),
                text(data.getSubmissionDeadline()), text(data.getEnvelopeOpeningDate()), text(data.getAwardDate()),
                text(data.getResponsibleManager()), data.getWinProbability(), text(data.getRiskLevel()),
                text(data.getInitialStatus()), text(data.getSupervision())
        );
    }

    private void replaceWorkflowData(TenderWorkflowData target, TenderWorkflowDataRequest request) {
        int active = clampIndex(request.activeStageIndex());
        int unlocked = clampIndex(request.unlockedStageIndex());
        target.setActiveStageIndex(active);
        target.setUnlockedStageIndex(Math.max(active, unlocked));
        target.setWorkflowOutcome(
                "award".equals(request.workflowOutcome()) || "loss".equals(request.workflowOutcome())
                        ? request.workflowOutcome() : null
        );
        target.setDecisionMatrixSaved(Boolean.TRUE.equals(request.decisionMatrixSaved()));

        target.getWorkflowStages().clear();
        for (TenderWorkflowDataRequest.WorkflowStage source : safeList(request.workflowStages())) {
            TenderWorkflowStage stage = new TenderWorkflowStage();
            stage.setWorkflowData(target);
            stage.setStageIndex(clampIndex(source.stageIndex()));
            stage.setCompleted(Boolean.TRUE.equals(source.completed()));
            stage.setCheckedCriteria(new java.util.ArrayList<>(safeList(source.checkedCriteria())));
            target.getWorkflowStages().add(stage);
        }

        target.getDecisionCriteria().clear();
        int criterionOrder = 0;
        for (TenderWorkflowDataRequest.DecisionCriterion source : safeList(request.decisionCriteria())) {
            TenderDecisionCriterion criterion = new TenderDecisionCriterion();
            criterion.setWorkflowData(target);
            criterion.setDisplayOrder(criterionOrder++);
            criterion.setName(text(source.name()));
            criterion.setCategory(text(source.category()));
            criterion.setWeight(zeroIfNull(source.weight()));
            criterion.setRating(zeroIfNull(source.rating()));
            criterion.setNotes(text(source.notes()));
            target.getDecisionCriteria().add(criterion);
        }

        target.getBoqItems().clear();
        BigDecimal totalCost = BigDecimal.ZERO;
        BigDecimal totalBidValue = BigDecimal.ZERO;
        int itemOrder = 0;
        for (TenderWorkflowDataRequest.BoqItem source : safeList(request.boqItems())) {
            BigDecimal quantity = zeroIfNull(source.quantity());
            BigDecimal materialCost = zeroIfNull(source.materialCost());
            BigDecimal laborCost = zeroIfNull(source.laborCost());
            BigDecimal equipmentCost = zeroIfNull(source.equipmentCost());
            BigDecimal unitCost = source.materialCost() == null && source.laborCost() == null &&
                    source.equipmentCost() == null
                    ? zeroIfNull(source.unitCost())
                    : materialCost.add(laborCost).add(equipmentCost);
            BigDecimal margin = zeroIfNull(source.margin());
            BigDecimal sellingUnitPrice = unitCost.multiply(BigDecimal.ONE.add(margin.movePointLeft(2)));
            BigDecimal lineTotal = sellingUnitPrice.multiply(quantity);

            TenderBoqItem item = new TenderBoqItem();
            item.setWorkflowData(target);
            item.setItemId(text(source.id()));
            item.setItemNumber(text(source.id()));
            item.setTenderReference(target.getTender().getReference());
            item.setDisplayOrder(itemOrder++);
            item.setDescription(text(source.description()));
            item.setSpecialty(text(source.specialty()));
            item.setVendor(text(source.vendor()));
            item.setQuantity(quantity);
            item.setUnit(text(source.unit()));
            item.setUnitCost(unitCost);
            item.setMargin(margin);
            item.setRisk(text(source.risk()));
            item.setMaterialCost(materialCost);
            item.setLaborCost(laborCost);
            item.setEquipmentCost(equipmentCost);
            item.setSellingUnitPrice(sellingUnitPrice);
            item.setLineTotal(lineTotal);
            target.getBoqItems().add(item);
            totalCost = totalCost.add(unitCost.multiply(quantity));
            totalBidValue = totalBidValue.add(lineTotal);
        }
        BigDecimal grossProfit = totalBidValue.subtract(totalCost);
        BigDecimal vat = totalBidValue.multiply(new BigDecimal("0.15"));
        target.setTotalCost(totalCost.setScale(2, java.math.RoundingMode.HALF_UP));
        target.setTotalBidValue(totalBidValue.setScale(2, java.math.RoundingMode.HALF_UP));
        target.setGrossProfit(grossProfit.setScale(2, java.math.RoundingMode.HALF_UP));
        target.setGrossProfitPercent(totalCost.signum() == 0 ? BigDecimal.ZERO
                : grossProfit.multiply(new BigDecimal("100")).divide(totalCost, 4, java.math.RoundingMode.HALF_UP));
        target.setVat(vat.setScale(2, java.math.RoundingMode.HALF_UP));
        target.setTotalIncludingVat(totalBidValue.add(vat).setScale(2, java.math.RoundingMode.HALF_UP));

        target.getTechnicalOfferSections().clear();
        int sectionOrder = 0;
        for (TenderWorkflowDataRequest.TechnicalOfferSection source : safeList(request.technicalOfferSections())) {
            TenderTechnicalOfferSection section = new TenderTechnicalOfferSection();
            section.setWorkflowData(target);
            section.setDisplayOrder(sectionOrder++);
            section.setTitle(text(source.title()));
            section.setOwner(text(source.owner()));
            section.setProgress(Math.max(0, Math.min(100, source.progress() == null ? 0 : source.progress())));
            section.setDocuments(new java.util.ArrayList<>(safeList(source.documents())));
            target.getTechnicalOfferSections().add(section);
        }

        target.getTechnicalOfferTemplates().clear();
        int templateOrder = 0;
        for (TenderWorkflowDataRequest.TechnicalOfferTemplate source : safeList(request.technicalOfferTemplates())) {
            TenderTechnicalOfferTemplate template = new TenderTechnicalOfferTemplate();
            template.setWorkflowData(target);
            template.setDisplayOrder(templateOrder++);
            template.setName(text(source.name()));
            template.setDraft(text(source.draft()));
            template.setSaved(Boolean.TRUE.equals(source.saved()));
            target.getTechnicalOfferTemplates().add(template);
        }
    }

    private TenderWorkflowDataRequest toWorkflowDataRequest(TenderWorkflowData workflow) {
        if (workflow == null) {
            return null;
        }
        List<TenderWorkflowDataRequest.WorkflowStage> stages = workflow.getWorkflowStages().stream()
                .sorted(java.util.Comparator.comparing(TenderWorkflowStage::getStageIndex))
                .map(stage -> new TenderWorkflowDataRequest.WorkflowStage(
                        stage.getStageIndex(), List.copyOf(stage.getCheckedCriteria()), stage.getCompleted()))
                .toList();
        List<TenderWorkflowDataRequest.DecisionCriterion> criteria = workflow.getDecisionCriteria().stream()
                .sorted(java.util.Comparator.comparing(TenderDecisionCriterion::getDisplayOrder))
                .map(item -> new TenderWorkflowDataRequest.DecisionCriterion(
                        item.getName(), item.getCategory(), item.getWeight(), item.getRating(), item.getNotes()))
                .toList();
        List<TenderWorkflowDataRequest.BoqItem> items = workflow.getBoqItems().stream()
                .sorted(java.util.Comparator.comparing(TenderBoqItem::getDisplayOrder))
                .map(item -> new TenderWorkflowDataRequest.BoqItem(
                        item.getItemId(), item.getDescription(), item.getSpecialty(), item.getVendor(),
                        item.getQuantity(), item.getUnit(), item.getUnitCost(), item.getMargin(), item.getRisk(),
                        item.getMaterialCost(), item.getLaborCost(), item.getEquipmentCost(),
                        item.getSellingUnitPrice(), item.getLineTotal()))
                .toList();
        List<TenderWorkflowDataRequest.TechnicalOfferSection> sections = workflow.getTechnicalOfferSections().stream()
                .sorted(java.util.Comparator.comparing(TenderTechnicalOfferSection::getDisplayOrder))
                .map(item -> new TenderWorkflowDataRequest.TechnicalOfferSection(
                        item.getTitle(), item.getOwner(), item.getProgress(), List.copyOf(item.getDocuments())))
                .toList();
        List<TenderWorkflowDataRequest.TechnicalOfferTemplate> templates =
                workflow.getTechnicalOfferTemplates().stream()
                        .sorted(java.util.Comparator.comparing(TenderTechnicalOfferTemplate::getDisplayOrder))
                        .map(item -> new TenderWorkflowDataRequest.TechnicalOfferTemplate(
                                item.getName(), item.getDraft(), item.getSaved()))
                        .toList();
        return new TenderWorkflowDataRequest(
                workflow.getActiveStageIndex(), workflow.getUnlockedStageIndex(), workflow.getWorkflowOutcome(),
                workflow.getDecisionMatrixSaved(), stages, criteria, items, sections, templates,
                workflow.getTotalCost(), workflow.getTotalBidValue(), workflow.getGrossProfit(),
                workflow.getGrossProfitPercent(), workflow.getVat(), workflow.getTotalIncludingVat()
        );
    }

    private void migrateLegacyWorkspace(TenderRecord tender) {
        String legacy = tender.getWorkspaceJson();
        if (legacy == null || legacy.isBlank() || "{}".equals(legacy.trim())) {
            return;
        }
        final JsonNode root;
        try {
            root = objectMapper.readTree(legacy);
        } catch (JacksonException exception) {
            throw new TenderValidationException("Legacy tender workflow data could not be read.");
        }
        if (root == null || !root.isObject()) {
            throw new TenderValidationException("Legacy tender workflow data is invalid.");
        }

        JsonNode legacyForm = root.path("formData");
        if (legacyForm.isObject()) {
            tender.setFormData(formDataFromLegacy(legacyForm));
        }
        JsonNode savedStages = root.path("workflowStages");
        if (savedStages.isArray() || root.has("decisionCriteria") || root.has("boqItems")
                || root.has("currentStage") || root.has("workflowStageIndexes")) {
            JsonNode indexes = root.path("workflowStageIndexes");
            int current = Math.max(0, Math.min(20, root.path("currentStage").asInt(tender.getCurrentStage()) - 1));
            List<TenderWorkflowDataRequest.WorkflowStage> stages = new java.util.ArrayList<>();
            if (savedStages.isArray()) {
                for (int i = 0; i < savedStages.size(); i++) {
                    JsonNode stage = savedStages.get(i);
                    List<Boolean> checked = new java.util.ArrayList<>();
                    JsonNode checks = stage.path("checkedCriteria");
                    if (checks.isArray()) {
                        checks.forEach(value -> checked.add(value.asBoolean()));
                    }
                    stages.add(new TenderWorkflowDataRequest.WorkflowStage(i, checked, stage.path("completed").asBoolean()));
                }
            }
            List<TenderWorkflowDataRequest.DecisionCriterion> criteria = new java.util.ArrayList<>();
            JsonNode oldCriteria = root.path("decisionCriteria");
            if (oldCriteria.isArray()) {
                oldCriteria.forEach(item -> criteria.add(new TenderWorkflowDataRequest.DecisionCriterion(
                        item.path("name").asText(""), item.path("category").asText(""),
                        decimal(item.path("weight")), decimal(item.path("rating")), item.path("notes").asText("")
                )));
            }
            List<TenderWorkflowDataRequest.BoqItem> items = new java.util.ArrayList<>();
            JsonNode oldItems = root.path("boqItems");
            if (oldItems.isArray()) {
                oldItems.forEach(item -> {
                    BigDecimal unitCost = decimal(item.path("unitCost"));
                    BigDecimal material = item.has("materialCost") ? decimal(item.path("materialCost")) : unitCost;
                    items.add(new TenderWorkflowDataRequest.BoqItem(
                            item.path("id").asText(""), item.path("description").asText(""),
                            item.path("specialty").asText(""), item.path("vendor").asText(""),
                            decimal(item.path("quantity")), item.path("unit").asText(""),
                            unitCost, decimal(item.path("margin")), item.path("risk").asText("Low"),
                            material, decimal(item.path("laborCost")), decimal(item.path("equipmentCost")),
                            null, null
                    ));
                });
            }
            List<TenderWorkflowDataRequest.TechnicalOfferSection> sections = new java.util.ArrayList<>();
            JsonNode oldSections = root.path("technicalOfferSections");
            if (oldSections.isArray()) {
                oldSections.forEach(section -> {
                    List<String> names = new java.util.ArrayList<>();
                    JsonNode docs = section.path("documents");
                    if (docs.isArray()) {
                        docs.forEach(doc -> names.add(doc.asText()));
                    }
                    sections.add(new TenderWorkflowDataRequest.TechnicalOfferSection(
                            section.path("title").asText(""), section.path("owner").asText(""),
                            section.path("progress").asInt(), names
                    ));
                });
            }
            List<TenderWorkflowDataRequest.TechnicalOfferTemplate> templates = new java.util.ArrayList<>();
            JsonNode oldTemplates = root.path("technicalOfferTemplates");
            if (oldTemplates.isArray()) {
                oldTemplates.forEach(template -> templates.add(new TenderWorkflowDataRequest.TechnicalOfferTemplate(
                        template.path("name").asText(""), template.path("draft").asText(""),
                        template.path("saved").asBoolean()
                )));
            }
            TenderWorkflowDataRequest migrated = new TenderWorkflowDataRequest(
                    indexes.path("active").asInt(current),
                    indexes.path("unlocked").asInt(current),
                    root.path("workflowOutcome").isTextual() ? root.path("workflowOutcome").asText() : null,
                    root.path("decisionMatrixSaved").asBoolean(),
                    stages, criteria, items, sections, templates, null, null, null, null, null, null
            );
            TenderWorkflowData workflow = new TenderWorkflowData();
            workflow.setTender(tender);
            workflow.setTenderId(tender.getId());
            replaceWorkflowData(workflow, migrated);
            tender.setWorkflowData(workflow);
        }
        tender.setWorkspaceJson("{}");
        tenderRepository.save(tender);
    }

    private TenderFormData formDataFromLegacy(JsonNode value) {
        return toFormData(new TenderFormDataRequest(
                value.path("referenceNumber").asText(""), value.path("titleAr").asText(""),
                value.path("titleEn").asText(""), value.path("masterClient").asText(""),
                value.path("clientAr").asText(""), value.path("clientEn").asText(""),
                value.path("platform").asText(""), value.path("category").asText(""),
                value.path("location").asText(""), value.path("sector").asText(""),
                value.path("scopeDescription").asText(""), nullableDecimal(value.path("estimatedValue")),
                value.path("currency").asText("SAR"), nullableDecimal(value.path("initialBond")),
                nullableDecimal(value.path("rfpDocumentCost")), nullableInteger(value.path("executionDurationMonths")),
                value.path("publicationDate").asText(""), value.path("siteVisitDate").asText(""),
                value.path("inquiriesDeadline").asText(""), value.path("submissionDeadline").asText(""),
                value.path("envelopeOpeningDate").asText(""), value.path("awardDate").asText(""),
                value.path("responsibleManager").asText(""), nullableInteger(value.path("winProbability")),
                value.path("riskLevel").asText(""), value.path("initialStatus").asText(""),
                value.path("supervision").asText("")
        ));
    }

    private BigDecimal decimal(JsonNode node) {
        return node != null && node.isNumber() ? node.decimalValue() : BigDecimal.ZERO;
    }

    private BigDecimal nullableDecimal(JsonNode node) {
        return node != null && node.isNumber() ? node.decimalValue() : null;
    }

    private Integer nullableInteger(JsonNode node) {
        return node != null && node.canConvertToInt() ? node.intValue() : null;
    }

    private String text(String value) {
        return value == null ? "" : value;
    }

    private BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private int clampIndex(Integer value) {
        return Math.max(0, Math.min(20, value == null ? 0 : value));
    }

    private <T> List<T> safeList(List<T> value) {
        return value == null ? List.of() : value;
    }

    private String normalizeReference(String reference) {
        if (reference == null || reference.isBlank()) {
            throw new TenderValidationException("Tender reference is required.");
        }
        return reference.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeCurrency(String currency) {
        return currency == null || currency.isBlank() ? "SAR" : currency.trim().toUpperCase(Locale.ROOT);
    }

    private String safeOriginalName(String fileName) {
        if (fileName == null || fileName.isBlank()) {
            return "tender-document";
        }
        String baseName = Path.of(fileName.replace('\\', '/')).getFileName().toString();
        return baseName.length() > 255 ? baseName.substring(baseName.length() - 255) : baseName;
    }

    private String fileExtension(String fileName) {
        int dot = fileName.lastIndexOf('.');
        return dot < 0 ? "" : fileName.substring(dot).toLowerCase(Locale.ROOT);
    }

    private String resolveContentType(String contentType, String extension) {
        if (contentType != null && !contentType.isBlank()) {
            return contentType;
        }
        return switch (extension) {
            case ".pdf" -> "application/pdf";
            case ".png" -> "image/png";
            case ".jpg", ".jpeg" -> "image/jpeg";
            case ".xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case ".xls" -> "application/vnd.ms-excel";
            case ".docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case ".doc" -> "application/msword";
            case ".csv" -> "text/csv";
            default -> "text/plain";
        };
    }

    private Path uploadPath(String storageKey) {
        Path root = Path.of(uploadDirectory).toAbsolutePath().normalize();
        Path path = root.resolve(storageKey).normalize();
        if (!path.startsWith(root)) {
            throw new TenderValidationException("Invalid document storage path.");
        }
        return path;
    }

    private void deleteStoredFile(String storageKey) {
        try {
            Files.deleteIfExists(uploadPath(storageKey));
        } catch (IOException ignored) {
            // A missing file does not prevent metadata cleanup.
        }
    }

    public record DownloadedTenderDocument(TenderDocument document, Resource resource) {}

    public static class TenderNotFoundException extends RuntimeException {
        public TenderNotFoundException(String message) { super(message); }
    }

    public static class TenderConflictException extends RuntimeException {
        public TenderConflictException(String message) { super(message); }
    }

    public static class TenderValidationException extends RuntimeException {
        public TenderValidationException(String message) { super(message); }
    }

    public static class TenderStorageException extends RuntimeException {
        public TenderStorageException(String message) { super(message); }
    }
}