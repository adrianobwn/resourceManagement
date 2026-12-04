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

    // Tanpa tanggal release: server mengisinya dengan hari saat pelepasan dijalankan.
    private String reason;
}
