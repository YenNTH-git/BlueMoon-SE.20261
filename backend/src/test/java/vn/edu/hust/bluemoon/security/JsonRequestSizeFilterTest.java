package vn.edu.hust.bluemoon.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import vn.edu.hust.bluemoon.common.web.ApiErrorWriter;

class JsonRequestSizeFilterTest {
    private final JsonRequestSizeFilter filter = new JsonRequestSizeFilter(new ApiErrorWriter(new ObjectMapper()));

    @Test
    void rejectsOversizedBodyWithDeclaredLengthOrWithoutLength() throws Exception {
        assertRejected(false);
        assertRejected(true);
    }

    @Test
    void forwardsBytesAtTheLimitToTheController() throws Exception {
        byte[] body = new byte[64 * 1024];
        var request = request(true, body);
        var response = new MockHttpServletResponse();
        var forwarded = new AtomicBoolean();
        filter.doFilter(request, response, (req, res) -> {
            assertThat(req.getInputStream().readAllBytes()).isEqualTo(body);
            forwarded.set(true);
        });
        assertThat(forwarded).isTrue();
    }

    private void assertRejected(boolean chunked) throws Exception {
        var request = request(chunked, new byte[64 * 1024 + 1]);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, (req, res) -> {
            throw new AssertionError("Oversized JSON reached MVC");
        });
        assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
        assertThat(response.getContentAsString()).contains("REQUEST_TOO_LARGE");
    }

    private MockHttpServletRequest request(boolean chunked, byte[] body) {
        var request = new MockHttpServletRequest("POST", "/api/v1/auth/login") {
            @Override
            public long getContentLengthLong() {
                return chunked ? -1 : super.getContentLengthLong();
            }
        };
        request.setContentType("application/vnd.bluemoon+json; charset=UTF-8");
        request.setContent(body);
        return request;
    }
}
