package com.basmat.erp.Entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "tender_technical_offer_sections")
@Getter
@Setter
@NoArgsConstructor
public class TenderTechnicalOfferSection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workflow_data_id", nullable = false)
    private TenderWorkflowData workflowData;
    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;
    @Column(nullable = false, length = 240)
    private String title;
    @Column(nullable = false, length = 240)
    private String owner;
    @Column(nullable = false)
    private Integer progress;
    @ElementCollection
    @CollectionTable(name = "tender_technical_offer_documents", joinColumns = @JoinColumn(name = "section_id"))
    @Column(name = "document_name", nullable = false, length = 255)
    @OrderColumn(name = "document_index")
    private List<String> documents = new ArrayList<>();
}
