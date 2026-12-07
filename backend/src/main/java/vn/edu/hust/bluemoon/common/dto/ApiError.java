package vn.edu.hust.bluemoon.common.dto;

import java.util.Map;
import java.util.UUID;
import org.slf4j.MDC;
import vn.edu.hust.bluemoon.common.web.ApiRequestFilter;

public record ApiError(String code, String message, Map<String, String> fieldErrors, UUID requestId) {
    public static ApiError of(String code, String message) {
        return of(code, message, Map.of());
    }

    public static ApiError of(String code, String message, Map<String, String> fieldErrors) {
        String id = MDC.get(ApiRequestFilter.REQUEST_ID);
        return new ApiError(code, message, fieldErrors, id == null ? UUID.randomUUID() : UUID.fromString(id));
    }

    public static ApiError databaseUnavailable() {
        return of("DATABASE_UNAVAILABLE", "Cơ sở dữ liệu chưa sẵn sàng.");
    }
}
