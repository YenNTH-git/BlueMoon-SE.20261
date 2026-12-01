package vn.edu.hust.bluemoon.common.dto;

import java.util.Map;
import java.util.UUID;

public record ApiError(String code, String message, Map<String, String> fieldErrors, UUID requestId) {
    public static ApiError of(String code, String message) {
        return new ApiError(code, message, Map.of(), UUID.randomUUID());
    }
}
