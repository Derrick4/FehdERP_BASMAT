package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(
        name = "human_resources_documents",
        indexes = @Index(name = "idx_hr_documents_owner_employee", columnList = "user_email, employee_number")
)
@Getter
@Setter
@NoArgsConstructor
public class HumanResourcesDocument {

    @Id
    @Column(name = "storage_key", nullable = false, length = 36)
    private String storageKey;

    @Column(name = "user_email", nullable = false, length = 254)
    private String userEmail;

    @Column(name = "employee_number", nullable = false, length = 80)
    private String employeeNumber;

    @Column(name = "document_type", nullable = false, length = 100)
    private String type;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "content_type", nullable = false, length = 120)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDate uploadedAt;

    @Column(name = "file_data", nullable = false, columnDefinition = "bytea")
    private byte[] fileData;
}
