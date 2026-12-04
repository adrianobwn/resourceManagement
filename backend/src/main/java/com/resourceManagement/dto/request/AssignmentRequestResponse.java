package com.resourceManagement.dto.request;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class AssignmentRequestResponse {
    private Integer id;
    private Integer assignmentId; // ID penugasan yang dituju permintaan ini (EXTEND/RELEASE)
    private String type; // EXTEND, RELEASE
    private String status;
    private String requester;
    private String resource;
    private String project;
    private String role;
    
    // Tanggal
    private LocalDate currentEndDate;
    private LocalDate startDate;
    private LocalDate newEndDate;
    // Untuk Release, newEndDate adalah releaseDate.
    
    // Field perhitungan untuk frontend?
    // Frontend menghitung "Extension Months" atau "Early Release Months".
    // Di sini hanya dikirim tanggal mentah.
    
    // Untuk Project Request? (Belum diimplementasikan).
    private String projectName; // Untuk permintaan PROYEK BARU.
    private String clientName;
    private String description;
    
    private String reason;
    private String rejectionReason;
    private LocalDateTime submittedDate;
    
    private java.util.List<ResourcePlanItem> resourcePlan;

    @Data
    @Builder
    public static class ResourcePlanItem {
        private String name;
        private String role;
        private LocalDate startDate;
        private LocalDate endDate;
    }
}
