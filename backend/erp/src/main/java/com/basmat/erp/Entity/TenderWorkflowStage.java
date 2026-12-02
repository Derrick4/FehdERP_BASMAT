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
@Table(name = "tender_workflow_stages")
@Getter
@Setter
@NoArgsConstructor
public class TenderWorkflowStage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workflow_data_id", nullable = false)
    private TenderWorkflowData workflowData;
    @Column(nullable = false)
    private Integer stageIndex;
    @Column(nullable = false)
    private Boolean completed = false;
    @ElementCollection
    @CollectionTable(name = "tender_workflow_stage_criteria", joinColumns = @JoinColumn(name = "stage_id"))
    @Column(name = "checked", nullable = false)
    @OrderColumn(name = "criterion_index")
    private List<Boolean> checkedCriteria = new ArrayList<>();
}
