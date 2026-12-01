package vn.edu.hust.bluemoon.common.dto;

import java.util.List;
import org.springframework.data.domain.*;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import org.springframework.http.HttpStatus;

public record PageResult<T>(List<T> items, int page, int size, long total) {
    public static <T> PageResult<T> from(Page<T> page) {
        return new PageResult<>(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements());
    }

    public static Pageable request(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAGE", "Trang hoặc kích thước trang không hợp lệ.");
        }
        return PageRequest.of(page, size, Sort.by("id"));
    }
}
