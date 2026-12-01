package vn.edu.hust.bluemoon.identity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
    @NotBlank @Size(max = 120) String login,
    @NotBlank @Size(max = 256) String password
) {}
