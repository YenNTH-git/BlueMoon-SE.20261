package vn.edu.hust.bluemoon.common.dto;

import java.nio.charset.StandardCharsets;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

public final class CsvDocument {
    private final StringBuilder data = new StringBuilder("\uFEFF");

    public void row(Object... values) {
        data.append(Stream.of(values).map(CsvDocument::field).collect(Collectors.joining(","))).append("\r\n");
    }

    public ResponseEntity<String> download(String filename) {
        return ResponseEntity.ok()
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .header("Content-Disposition", "attachment; filename=\"" + filename + "\"")
            .body(data.toString());
    }

    private static String field(Object value) {
        String text = value == null ? "" : value.toString();
        String leading = text.stripLeading();
        if (!leading.isEmpty() && "=+-@".indexOf(leading.charAt(0)) >= 0 && !(value instanceof Number)) {
            text = "'" + text;
        }
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }
}
