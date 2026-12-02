package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
public class TenderFormData {

    @Column(name = "form_reference_number", length = 40)
    private String referenceNumber = "";
    @Column(name = "form_title_ar", length = 300)
    private String titleAr = "";
    @Column(name = "form_title_en", length = 300)
    private String titleEn = "";
    @Column(name = "form_master_client", length = 240)
    private String masterClient = "";
    @Column(name = "form_client_ar", length = 240)
    private String clientAr = "";
    @Column(name = "form_client_en", length = 240)
    private String clientEn = "";
    @Column(name = "form_platform", length = 160)
    private String platform = "";
    @Column(name = "form_category", length = 120)
    private String category = "";
    @Column(name = "form_location", length = 160)
    private String location = "";
    @Column(name = "form_sector", length = 80)
    private String sector = "";
    @Column(name = "form_scope_description", columnDefinition = "text")
    private String scopeDescription = "";
    @Column(name = "form_estimated_value", precision = 19, scale = 2)
    private BigDecimal estimatedValue;
    @Column(name = "form_currency", length = 20)
    private String currency = "SAR";
    @Column(name = "form_initial_bond", precision = 19, scale = 2)
    private BigDecimal initialBond;
    @Column(name = "form_rfp_document_cost", precision = 19, scale = 2)
    private BigDecimal rfpDocumentCost;
    @Column(name = "form_execution_duration_months")
    private Integer executionDurationMonths;
    @Column(name = "form_publication_date", length = 40)
    private String publicationDate = "";
    @Column(name = "form_site_visit_date", length = 40)
    private String siteVisitDate = "";
    @Column(name = "form_inquiries_deadline", length = 40)
    private String inquiriesDeadline = "";
    @Column(name = "form_submission_deadline", length = 40)
    private String submissionDeadline = "";
    @Column(name = "form_envelope_opening_date", length = 40)
    private String envelopeOpeningDate = "";
    @Column(name = "form_award_date", length = 40)
    private String awardDate = "";
    @Column(name = "form_responsible_manager", length = 240)
    private String responsibleManager = "";
    @Column(name = "form_win_probability")
    private Integer winProbability;
    @Column(name = "form_risk_level", length = 40)
    private String riskLevel = "";
    @Column(name = "form_initial_status", length = 40)
    private String initialStatus = "";
    @Column(name = "form_supervision", length = 40)
    private String supervision = "";
}
