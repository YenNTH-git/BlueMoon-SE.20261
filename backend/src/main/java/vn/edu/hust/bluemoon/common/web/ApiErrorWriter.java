package vn.edu.hust.bluemoon.common.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import vn.edu.hust.bluemoon.common.dto.ApiError;

@Component
public class ApiErrorWriter {
    private final ObjectMapper json;

    public ApiErrorWriter(ObjectMapper json) {
        this.json = json;
    }

    public void databaseUnavailable(HttpServletResponse response) throws IOException {
        write(response, 503, ApiError.databaseUnavailable());
    }

    public void write(HttpServletResponse response, int status, String code, String message) throws IOException {
        write(response, status, ApiError.of(code, message));
    }

    private void write(HttpServletResponse response, int status, ApiError error) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getOutputStream(), error);
    }
}
