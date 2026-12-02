package com.basmat.erp.Repository;

import com.basmat.erp.Entity.InvoiceRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InvoiceRepository extends JpaRepository<InvoiceRecord, String> {
    List<InvoiceRecord> findAllByOrderBySubmittedDateDescIdAsc();
}
