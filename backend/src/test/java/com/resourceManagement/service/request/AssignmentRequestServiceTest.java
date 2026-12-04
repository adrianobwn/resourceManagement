package com.resourceManagement.service.request;

import com.resourceManagement.model.entity.AssignmentRequest;
import com.resourceManagement.model.entity.ProjectRequestResource;
import com.resourceManagement.model.entity.Resource;
import com.resourceManagement.model.enums.RequestStatus;
import com.resourceManagement.model.enums.RequestType;
import com.resourceManagement.repository.AssignmentRequestRepository;
import com.resourceManagement.repository.ResourceAssignmentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Jalankan: ./mvnw test -Dtest=AssignmentRequestServiceTest
@ExtendWith(MockitoExtension.class)
class AssignmentRequestServiceTest {

    @Mock AssignmentRequestRepository requestRepository;
    @Mock ResourceAssignmentRepository assignmentRepository;
    @InjectMocks AssignmentRequestService service;

    private void approveAndExpectRefusal(AssignmentRequest req) {
        when(requestRepository.findById(1)).thenReturn(Optional.of(req));

        assertThrows(RuntimeException.class, () -> service.approveRequest(1));
        assertEquals(RequestStatus.PENDING, req.getStatus());
        verify(assignmentRepository, never()).save(any());
    }

    @Test
    void assignRequestWhoseStartDatePassedWhileWaitingIsRefused() {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        approveAndExpectRefusal(AssignmentRequest.builder().requestType(RequestType.ASSIGN)
                .status(RequestStatus.PENDING).startDate(yesterday).endDate(yesterday.plusDays(7)).build());
    }

    @Test
    void projectProposalWithAPassedStartDateIsRefused() {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        ProjectRequestResource item = ProjectRequestResource.builder()
                .resource(Resource.builder().resourceName("Andi").build())
                .startDate(yesterday).endDate(yesterday.plusDays(7)).build();
        approveAndExpectRefusal(AssignmentRequest.builder().requestType(RequestType.PROJECT)
                .status(RequestStatus.PENDING).resourcePlan(List.of(item)).build());
    }
}
