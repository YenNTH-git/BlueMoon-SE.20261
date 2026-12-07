package vn.edu.hust.bluemoon.common.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.exception.ApiExceptionHandler;

class ApiRequestFilterTest {
    private final ObjectMapper json = new ObjectMapper();
    private final ApiRequestFilter filter = new ApiRequestFilter(new ApiErrorWriter(json));

    @Test
    void validationErrorUsesServerRequestId() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(new TestController())
            .setControllerAdvice(new ApiExceptionHandler()).addFilters(filter).build();

        var response = mvc.perform(post("/api/test").header("X-Request-ID", "supplied-by-client")
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
            .andExpect(jsonPath("$.fieldErrors.value").exists())
            .andReturn().getResponse();

        assertThat(response.getHeader("X-Request-ID")).matches("[0-9a-f-]{36}");
        assertThat(json.readTree(response.getContentAsString()).path("requestId").asText())
            .isEqualTo(response.getHeader("X-Request-ID"));
        assertThat(MDC.get(ApiRequestFilter.REQUEST_ID)).isNull();
    }

    @Test
    void filterErrorsUseSafeMessagesAndPreserveDatabaseStatus() throws Exception {
        assertFailure(new IllegalStateException("private-value"), 500, "INTERNAL_ERROR");
        assertFailure(new DataAccessResourceFailureException("private-value"), 503, "DATABASE_UNAVAILABLE");
    }

    private void assertFailure(RuntimeException failure, int status, String code) throws Exception {
        var response = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/api/test"), response,
            (req, res) -> { throw new ServletException(failure); });

        assertThat(response.getStatus()).isEqualTo(status);
        assertThat(response.getContentAsString()).doesNotContain("private-value");
        var body = json.readTree(response.getContentAsString());
        assertThat(body.path("code").asText()).isEqualTo(code);
        assertThat(body.path("requestId").asText()).isEqualTo(response.getHeader("X-Request-ID"));
        assertThat(MDC.get(ApiRequestFilter.REQUEST_ID)).isNull();
    }

    @RestController
    static class TestController {
        @PostMapping("/api/test")
        void validate(@Valid @RequestBody Input input) {}

        record Input(@NotBlank String value) {}
    }
}
