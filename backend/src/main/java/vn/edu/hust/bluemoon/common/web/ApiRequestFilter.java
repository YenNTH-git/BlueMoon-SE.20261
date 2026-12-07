package vn.edu.hust.bluemoon.common.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ApiRequestFilter extends OncePerRequestFilter {
    public static final String REQUEST_ID = "requestId";
    private static final Logger LOG = LoggerFactory.getLogger(ApiRequestFilter.class);
    private final ApiErrorWriter errors;

    public ApiRequestFilter(ApiErrorWriter errors) {
        this.errors = errors;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(request.getContextPath() + "/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String id = UUID.randomUUID().toString();
        response.setHeader("X-Request-ID", id);
        try (var ignored = MDC.putCloseable(REQUEST_ID, id)) {
            try {
                chain.doFilter(request, response);
                if (response.getStatus() >= 500) {
                    LOG.warn("API request failed requestId={} status={}", id, response.getStatus());
                }
            } catch (ServletException | RuntimeException failure) {
                if (response.isCommitted()) {
                    throw failure;
                }
                Throwable cause = failure instanceof ServletException && failure.getCause() != null
                    ? failure.getCause() : failure;
                boolean databaseUnavailable = cause instanceof DataAccessException
                    || cause instanceof InternalAuthenticationServiceException && cause.getCause() instanceof DataAccessException;
                int status = databaseUnavailable ? 503 : 500;
                LOG.error("API request failed requestId={} status={} exceptionType={}", id, status,
                    cause.getClass().getName());
                response.resetBuffer();
                if (databaseUnavailable) {
                    errors.databaseUnavailable(response);
                } else {
                    errors.write(response, status, "INTERNAL_ERROR", "Máy chủ không thể xử lý yêu cầu.");
                }
            }
        }
    }
}
