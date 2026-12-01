package vn.edu.hust.bluemoon.billing.service;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.billing.dto.FeeTypeDtos.*;
import vn.edu.hust.bluemoon.billing.entity.FeeType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;
import vn.edu.hust.bluemoon.billing.repository.FeeTypeRepository;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class FeeTypeService {
    private final FeeTypeRepository types;
    private final JdbcTemplate jdbc;

    public FeeTypeService(FeeTypeRepository types, JdbcTemplate jdbc) {
        this.types = types;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PageResult<View> list(String code, Nature nature, Boolean active, int page, int size) {
        Specification<FeeType> filter = (root, query, builder) -> builder.conjunction();
        if (code != null && !code.isBlank()) {
            filter = filter.and((root, query, builder) -> builder.equal(root.get("code"), code.strip()));
        }
        if (nature != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("nature"), nature));
        if (active != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("active"), active));
        return PageResult.from(types.findAll(filter, PageResult.request(page, size)).map(View::from));
    }

    @Transactional
    public View create(Create input) {
        try {
            return View.from(types.saveAndFlush(new FeeType(input.code().strip(), input.name().strip(), input.nature())));
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_FEE_CODE", "Mã loại phí đã tồn tại.");
        }
    }

    @Transactional
    public View update(long id, Update input) {
        FeeType type = types.lockById(id).orElseThrow(() ->
            new ApiException(HttpStatus.NOT_FOUND, "FEE_TYPE_NOT_FOUND", "Không tìm thấy loại phí."));
        if (type.nature() != input.nature() && hasReferences(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "FEE_TYPE_IN_USE", "Loại phí đã được sử dụng. Không thể đổi tính chất.");
        }
        type.update(input.name().strip(), input.nature(), input.active());
        return View.from(type);
    }

    private boolean hasReferences(long id) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM fee_rates WHERE fee_type_id = ?)
                OR EXISTS (SELECT 1 FROM charges WHERE fee_type_id = ?)
                OR EXISTS (SELECT 1 FROM campaigns WHERE fee_type_id = ?)
            """, Boolean.class, id, id, id));
    }
}
