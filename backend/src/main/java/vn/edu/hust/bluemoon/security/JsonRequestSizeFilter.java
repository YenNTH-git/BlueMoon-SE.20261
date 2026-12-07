package vn.edu.hust.bluemoon.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.edu.hust.bluemoon.common.web.ApiErrorWriter;

final class JsonRequestSizeFilter extends OncePerRequestFilter {
    private static final int MAX_BYTES = 64 * 1024;
    private final ApiErrorWriter errors;

    JsonRequestSizeFilter(ApiErrorWriter errors) {
        this.errors = errors;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long length = request.getContentLengthLong();
        if (length > MAX_BYTES) {
            reject(response);
            return;
        }
        if (length == 0 || !isJson(request.getContentType())) {
            chain.doFilter(request, response);
            return;
        }

        // Bound the entire document before MVC can deserialize it or invoke a write endpoint.
        byte[] body = request.getInputStream().readNBytes(MAX_BYTES + 1);
        if (body.length > MAX_BYTES) {
            reject(response);
            return;
        }
        chain.doFilter(new BufferedJsonRequest(request, body), response);
    }

    private static boolean isJson(String contentType) {
        if (contentType == null) {
            return false;
        }
        String type = contentType.split(";", 2)[0].strip().toLowerCase(Locale.ROOT);
        return type.equals("application/json") || (type.startsWith("application/") && type.endsWith("+json"));
    }

    private void reject(HttpServletResponse response) throws IOException {
        errors.write(response, 413, "REQUEST_TOO_LARGE", "Nội dung yêu cầu vượt quá kích thước cho phép.");
    }

    private static final class BufferedJsonRequest extends HttpServletRequestWrapper {
        private final ServletInputStream stream;

        BufferedJsonRequest(HttpServletRequest request, byte[] bytes) {
            super(request);
            ByteArrayInputStream body = new ByteArrayInputStream(bytes);
            this.stream = new ServletInputStream() {
                @Override
                public int read() { return body.read(); }

                @Override
                public int read(byte[] target, int offset, int length) { return body.read(target, offset, length); }

                @Override
                public boolean isFinished() { return body.available() == 0; }

                @Override
                public boolean isReady() { return true; }

                @Override
                public void setReadListener(ReadListener listener) {
                    throw new UnsupportedOperationException("The API reads request bodies synchronously");
                }
            };
        }

        @Override
        public ServletInputStream getInputStream() { return stream; }

        @Override
        public BufferedReader getReader() throws IOException {
            String encoding = getCharacterEncoding();
            return new BufferedReader(encoding == null
                ? new InputStreamReader(stream, StandardCharsets.UTF_8)
                : new InputStreamReader(stream, encoding));
        }
    }
}
