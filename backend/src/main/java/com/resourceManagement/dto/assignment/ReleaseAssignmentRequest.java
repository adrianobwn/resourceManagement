package com.resourceManagement.dto.assignment;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReleaseAssignmentRequest {
    @NotNull(message = "Assignment ID is required")
    private Integer assignmentId;

    // No release date: the server sets it to the day the release is carried out.
    private String reason;
}
