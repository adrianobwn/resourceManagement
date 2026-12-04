package com.resourceManagement.config;

import com.resourceManagement.model.entity.Resource;
import com.resourceManagement.model.enums.AssignmentStatus;
import com.resourceManagement.model.enums.ProjectStatus;
import com.resourceManagement.model.enums.ResourceStatus;
import com.resourceManagement.repository.ResourceAssignmentRepository;
import com.resourceManagement.repository.ResourceRepository;
import com.resourceManagement.service.assignment.ResourceAssignmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataIntegrityInitializer implements CommandLineRunner {

    private final ResourceRepository resourceRepository;
    private final ResourceAssignmentRepository assignmentRepository;
    private final ResourceAssignmentService assignmentService;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        log.info("Starting Data Integrity Check...");
        fixAssignmentStatuses();
        // Harus dijalankan sebelum syncResourceStatuses(): pelepasan penugasan yang kedaluwarsa
        // yang membebaskan resource-nya dan menutup proyek yang sudah selesai.
        assignmentService.autoReleaseAssignments();
        syncResourceStatuses();
        log.info("Data Integrity Check Completed.");
    }

    private void fixAssignmentStatuses() {
        List<com.resourceManagement.model.entity.ResourceAssignment> assignments = assignmentRepository.findAll();
        int fixedCount = 0;

        for (com.resourceManagement.model.entity.ResourceAssignment assignment : assignments) {
            boolean isReleased = assignment.getStatus() == AssignmentStatus.RELEASED;

            // Kasus 1: penugasan tidak berstatus RELEASED maupun ACTIVE (misalnya EXPIRED atau null).
            // Yang tanggalnya sudah lewat juga dikembalikan ke ACTIVE, supaya autoReleaseAssignments()
            // di bawah dapat melepasnya dengan benar dan menutup proyek jika sudah selesai.
            if (!isReleased && assignment.getStatus() != AssignmentStatus.ACTIVE) {
                log.warn("Found Inconsistent Assignment (Should be ACTIVE): ID={}, Resource={}, Project={}, Status={}",
                        assignment.getAssignmentId(), assignment.getResource().getResourceName(),
                        assignment.getProject().getProjectName(), assignment.getStatus());

                assignment.setStatus(AssignmentStatus.ACTIVE);
                assignmentRepository.save(assignment);
                fixedCount++;
            }

            // Penugasan yang tanggal akhirnya sudah lewat sengaja dibiarkan ACTIVE di sini:
            // autoReleaseAssignments() yang melepasnya, dan hanya jalur itu yang juga menutup otomatis
            // proyek setelah resource terakhirnya keluar. Menandainya EXPIRED di sini menyembunyikannya
            // dari proses tersebut dan membuat proyek yang sudah selesai tetap ONGOING.

            // Kasus 2: penugasan ACTIVE tetapi proyeknya CLOSED (seharusnya RELEASED)
            if (assignment.getStatus() == AssignmentStatus.ACTIVE
                    && assignment.getProject().getStatus() == ProjectStatus.CLOSED) {
                log.warn("Found Active Assignment for CLOSED Project: ID={}, Resource={}, Project={}",
                        assignment.getAssignmentId(), assignment.getResource().getResourceName(),
                        assignment.getProject().getProjectName());

                assignment.setStatus(AssignmentStatus.RELEASED);
                assignmentRepository.save(assignment);
                fixedCount++;
            }
        }

        if (fixedCount > 0) {
            log.info("Fixed status for {} assignments.", fixedCount);
        } else {
            log.info("All assignment statuses are consistent.");
        }
    }

    private void syncResourceStatuses() {
        List<Resource> resources = resourceRepository.findAll();
        int updatedCount = 0;

        for (Resource resource : resources) {
            long activeAssignments = assignmentRepository.countByResource_ResourceIdAndStatus(
                    resource.getResourceId(),
                    AssignmentStatus.ACTIVE);

            ResourceStatus correctStatus = activeAssignments > 0 ? ResourceStatus.ASSIGNED : ResourceStatus.AVAILABLE;

            if (resource.getStatus() != correctStatus) {
                log.warn("Mismatch found for Resource: {} (ID: {}). Current: {}, Expected: {}. Fixing...",
                        resource.getResourceName(), resource.getResourceId(), resource.getStatus(), correctStatus);

                resource.setStatus(correctStatus);
                resourceRepository.save(resource);
                updatedCount++;
            }
        }

        if (updatedCount > 0) {
            log.info("Fixed status for {} resources.", updatedCount);
        } else {
            log.info("All resource statuses are consistent.");
        }
    }
}
