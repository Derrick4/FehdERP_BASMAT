package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Version;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "tenders", indexes = {
        @Index(name = "idx_tenders_status", columnList = "status"),
        @Index(name = "idx_tenders_sector", columnList = "sector")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TenderRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Long version;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(nullable = false, length = 240)
    private String clientAuthority;

    @Column(nullable = false, length = 80)
    private String sector;

    @Column(nullable = false, length = 40)
    private String status;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String currency = "SAR";

    @Column(nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal tenderValue = BigDecimal.ZERO;

    @Column(nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal bidBond = BigDecimal.ZERO;

    @Column(nullable = false)
    @Builder.Default
    private Integer currentStage = 1;

    @Column(nullable = false, columnDefinition = "text")
    @Builder.Default
    private String workspaceJson = "{}";

    @Embedded
    @Builder.Default
    private TenderFormData formData = new TenderFormData();

    @OneToOne(mappedBy = "tender", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private TenderWorkflowData workflowData;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;
}