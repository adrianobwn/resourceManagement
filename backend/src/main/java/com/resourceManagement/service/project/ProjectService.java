package com.resourceManagement.service.project;

import com.resourceManagement.dto.project.CreateProjectRequest;
import com.resourceManagement.dto.project.ProjectListResponse;
import com.resourceManagement.model.entity.AssignmentRequest;
import com.resourceManagement.model.entity.HistoryLog;
import com.resourceManagement.model.entity.Project;
import com.resourceManagement.model.entity.User;
import com.resourceManagement.model.enums.EntityType;
import com.resourceManagement.model.enums.ProjectStatus;
import com.resourceManagement.model.enums.RequestStatus;
import com.resourceManagement.model.enums.RequestType;
import com.resourceManagement.model.enums.UserType;
import com.resourceManagement.repository.AssignmentRequestRepository;
import com.resourceManagement.repository.HistoryLogRepository;
import com.resourceManagement.repository.ProjectRepository;
import com.resourceManagement.repository.ResourceAssignmentRepository;
import com.resourceManagement.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectService {

        private final ProjectRepository projectRepository;
        private final UserRepository userRepository;
        private final ResourceAssignmentRepository resourceAssignmentRepository;
        private final AssignmentRequestRepository requestRepository;
        private final HistoryLogRepository historyLogRepository;
        private final HistoryLogService historyLogService;
        private final com.resourceManagement.service.request.AssignmentRequestService assignmentRequestService;


        public List<ProjectListResponse> getAllProjects() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                String email = auth.getName();
                User currentUser = userRepository.findByEmail(email)
                                .orElseThrow(() -> new RuntimeException("User not found"));

                // Proyek terbaru lebih dulu. Project tidak punya kolom tanggal, jadi urutan id
                // mewakili urutan pembuatan.
                Sort newestFirst = Sort.by(Sort.Direction.DESC, "projectId");

                List<Project> projects;
                if (currentUser.getUserType() == UserType.DEV_MANAGER) {
                        projects = projectRepository.findByDevMan_UserId(currentUser.getUserId(), newestFirst);
                } else {
                        projects = projectRepository.findAll(newestFirst);
                }

                return projects.stream()
                                .map(this::mapToProjectListResponse)
                                .collect(Collectors.toList());
        }

        public ProjectListResponse createProject(CreateProjectRequest request) {
                User devMan = userRepository.findById(request.getDevManId())
                                .orElseThrow(() -> new RuntimeException(
                                                "DevMan not found with id: " + request.getDevManId()));

                Project project = Project.builder()
                                .projectName(request.getProjectName())
                                .clientName(request.getClientName())
                                .devMan(devMan)
                                .status(ProjectStatus.ONGOING)
                                .build();

                Project savedProject = projectRepository.save(project);

                // Catat aktivitas
                AssignmentRequest details = AssignmentRequest.builder()
                                .project(savedProject)
                                .projectName(savedProject.getProjectName())
                                .clientName(savedProject.getClientName())
                                .description("Project created directly by Admin")
                                .build();

                // Cari pengguna Admin saat ini
                String email = SecurityContextHolder.getContext().getAuthentication().getName();
                User admin = userRepository.findByEmail(email).orElseThrow();

                assignmentRequestService.recordDirectAction(admin, RequestType.PROJECT, details);

                return mapToProjectListResponse(savedProject);
        }

        private ProjectListResponse mapToProjectListResponse(Project project) {
                long memberCount = resourceAssignmentRepository.countByProject_ProjectIdAndStatus(
                                project.getProjectId(),
                                com.resourceManagement.model.enums.AssignmentStatus.ACTIVE);

                return ProjectListResponse.builder()
                                .projectId(project.getProjectId())
                                .projectName(project.getProjectName())
                                .clientName(project.getClientName())
                                .devManName(project.getDevMan().getName())
                                .devManId(project.getDevMan().getUserId())
                                .memberCount((int) memberCount)
                                .status(project.getStatus().name())
                                .build();
        }

        public List<com.resourceManagement.dto.project.ProjectResourceDto> getProjectResources(Integer projectId) {
                List<com.resourceManagement.model.entity.ResourceAssignment> assignments = resourceAssignmentRepository
                                .findByProject_ProjectIdOrderByStartDateDesc(projectId);

                return assignments.stream()
                                .map(assignment -> com.resourceManagement.dto.project.ProjectResourceDto.builder()
                                                .resourceName(assignment.getResource().getResourceName())
                                                .role(assignment.getProjectRole())
                                                .startDate(assignment.getStartDate())
                                                .endDate(assignment.getEndDate())
                                                .status(assignment.getStatus().name())
                                                .assignmentId(assignment.getAssignmentId())
                                                .build())
                                .collect(Collectors.toList());
        }

        /** Perubahan manual hanya antara ONGOING dan HOLD; CLOSED diatur oleh pelepasan terakhir. */
        private void requireAllowedStatusChange(ProjectStatus from, ProjectStatus to) {
                if (from == ProjectStatus.CLOSED && to != ProjectStatus.CLOSED) {
                        throw new RuntimeException(
                                        "Cannot reopen a CLOSED project manually. Status can only be changed between ONGOING and HOLD.");
                }
                if (to == ProjectStatus.CLOSED && from != ProjectStatus.CLOSED) {
                        throw new RuntimeException(
                                        "Cannot manually close a project. Projects are automatically closed when all resources are released.");
                }
        }

        public ProjectListResponse updateProjectStatus(Integer projectId, ProjectStatus status) {
                Project project = projectRepository.findById(projectId)
                                .orElseThrow(() -> new RuntimeException("Project not found"));

                requireAllowedStatusChange(project.getStatus(), status);

                project.setStatus(status);
                Project saved = projectRepository.save(project);

                // Catat aktivitas
                String email = SecurityContextHolder.getContext().getAuthentication().getName();
                User admin = userRepository.findByEmail(email).orElseThrow();
                historyLogService.logActivity(
                                EntityType.PROJECT,
                                "UPDATE_STATUS",
                                "Project status updated to " + status,
                                admin,
                                saved,
                                null,
                                null);

                return mapToProjectListResponse(saved);
        }

        @org.springframework.transaction.annotation.Transactional
        public void deleteProject(Integer projectId) {
                Project project = projectRepository.findById(projectId)
                                .orElseThrow(() -> new RuntimeException("Project not found with id: " + projectId));

                // Periksa apakah proyek masih punya resource aktif (belum dilepas)
                long activeResourceCount = resourceAssignmentRepository.countByProject_ProjectIdAndStatus(
                                projectId, com.resourceManagement.model.enums.AssignmentStatus.ACTIVE);

                if (activeResourceCount > 0) {
                        throw new RuntimeException(
                                        "Cannot delete project with active resources. Please release all resources first. Active resources: "
                                                        + activeResourceCount);
                }

                // Catat penghapusan
                String currentPrincipalName = SecurityContextHolder.getContext().getAuthentication().getName();
                User performedBy = userRepository.findByEmail(currentPrincipalName)
                                .orElseThrow(() -> new RuntimeException("Current user not found"));

                historyLogService.logActivity(
                                EntityType.PROJECT,
                                "DELETE",
                                "Deleted Project: " + project.getProjectName(),
                                performedBy);

                // Hapus semua permintaan penugasan terkait proyek ini
                requestRepository.deleteByProject_ProjectId(projectId);

                // Hapus semua catatan aktivitas terkait proyek ini
                historyLogRepository.deleteByProject_ProjectId(projectId);

                // Hapus semua penugasan terkait proyek ini
                resourceAssignmentRepository.deleteByProject_ProjectId(projectId);

                // Hapus proyek
                projectRepository.delete(project);
        }

        @org.springframework.transaction.annotation.Transactional
        public ProjectListResponse updateProject(Integer projectId,
                        com.resourceManagement.dto.project.UpdateProjectRequest request) {
                Project project = projectRepository.findById(projectId)
                                .orElseThrow(() -> new RuntimeException("Project not found"));

                String oldName = project.getProjectName();
                String oldClient = project.getClientName();

                String oldStatus = project.getStatus().toString();

                requireAllowedStatusChange(project.getStatus(), request.getStatus());

                project.setProjectName(request.getProjectName());
                project.setClientName(request.getClientName());
                project.setStatus(request.getStatus());

                Project saved = projectRepository.save(project);

                // Catat aktivitas
                String email = SecurityContextHolder.getContext().getAuthentication().getName();
                User admin = userRepository.findByEmail(email).orElseThrow();

                String changeLog = String.format("Updated Project: Name(%s -> %s), Client(%s -> %s), Status(%s -> %s)",
                                oldName, request.getProjectName(),
                                oldClient, request.getClientName(),
                                oldStatus, request.getStatus());

                historyLogService.logActivity(
                                EntityType.PROJECT,
                                "UPDATE",
                                changeLog,
                                admin,
                                saved,
                                null,
                                null);

                return mapToProjectListResponse(saved);
        }
}
