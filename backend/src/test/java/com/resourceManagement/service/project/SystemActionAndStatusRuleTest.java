package com.resourceManagement.service.project;

import com.resourceManagement.model.entity.HistoryLog;
import com.resourceManagement.model.entity.Project;
import com.resourceManagement.model.entity.User;
import com.resourceManagement.model.enums.EntityType;
import com.resourceManagement.model.enums.ProjectStatus;
import com.resourceManagement.repository.ProjectRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Jalankan: ./mvnw test -Dtest=SystemActionAndStatusRuleTest
@ExtendWith(MockitoExtension.class)
class SystemActionAndStatusRuleTest {

    @Mock ProjectRepository projectRepository;
    @InjectMocks ProjectService projectService;
    @InjectMocks HistoryLogService historyLogService;

    private String performerOf(String activityType, String description) {
        return historyLogService.mapToResponse(HistoryLog.builder()
                .entityType(EntityType.ASSIGNMENT).activityType(activityType).description(description)
                .performedBy(User.builder().name("Dewi").build()).build()).getPerformedBy();
    }

    @Test
    void automaticActionsAreShownAsSystem() {
        assertEquals("System", performerOf("AUTO_RELEASE", "Andi released automatically by the system"));
        assertEquals("System", performerOf("REJECT", "Rejected EXTEND request automatically by the system: closed"));
        assertEquals("Dewi", performerOf("RELEASE", "Released Andi from Sistem Kasir by Admin"));
    }

    @Test
    void statusCannotBeSetToClosedByHand() {
        Project project = Project.builder().status(ProjectStatus.ONGOING).build();
        when(projectRepository.findById(1)).thenReturn(Optional.of(project));

        assertThrows(RuntimeException.class, () -> projectService.updateProjectStatus(1, ProjectStatus.CLOSED));
        assertEquals(ProjectStatus.ONGOING, project.getStatus());
        verify(projectRepository, never()).save(any());
    }
}
