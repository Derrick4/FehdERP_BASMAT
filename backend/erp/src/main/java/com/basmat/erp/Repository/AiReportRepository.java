package com.basmat.erp.Repository;

import com.basmat.erp.Entity.AiReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AiReportRepository extends JpaRepository<AiReport, String> {
    List<AiReport> findByTargetReferenceAndReportTypeOrderByGeneratedAtDesc(String targetReference, String reportType);

    List<AiReport> findByTargetReferenceAndReportTypeInOrderByGeneratedAtDesc(
            String targetReference, List<String> reportTypes);

    Optional<AiReport> findByIdAndTargetReferenceIgnoreCaseAndReportTypeIn(
            String id, String targetReference, List<String> reportTypes);
}