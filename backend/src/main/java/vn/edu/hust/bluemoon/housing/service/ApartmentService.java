package vn.edu.hust.bluemoon.housing.service;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.ApartmentDtos.*;
import vn.edu.hust.bluemoon.housing.entity.*;
import vn.edu.hust.bluemoon.housing.repository.*;

@Service
public class ApartmentService {
    private final ApartmentRepository apartments;
    private final HouseholdRepository households;

    public ApartmentService(ApartmentRepository apartments, HouseholdRepository households) {
        this.apartments = apartments;
        this.households = households;
    }

    @Transactional(readOnly = true)
    public PageResult<View> list(String code, Integer floor, Boolean active, boolean admin, int page, int size) {
        if (!admin && (floor != null || active != null)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "RESTRICTED_FILTER", "Thủ quỹ chỉ có quyền tra mã căn.");
        }
        Specification<Apartment> filter = (root, query, builder) -> builder.conjunction();
        if (code != null && !code.isBlank()) {
            String term = code.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_");
            filter = filter.and((root, query, builder) -> builder.like(root.get("code"), "%" + term + "%", '!'));
        }
        if (floor != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("floor"), floor));
        if (active != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("active"), active));
        return PageResult.from(apartments.findAll(filter, PageResult.request(page, size))
            .map(apartment -> View.from(apartment, admin, null)));
    }

    @Transactional(readOnly = true)
    public View detail(long id, boolean admin) {
        Apartment apartment = apartments.findById(id).orElseThrow(ApartmentService::missing);
        return view(apartment, admin);
    }

    @Transactional
    public View create(Create input) {
        var apartment = save(new Apartment(input.code().strip(), input.floor(), input.areaM2(), input.active()));
        HouseholdSummary summary = null;
        if (input.household() != null) {
            HouseholdInput household = input.household();
            summary = HouseholdSummary.from(households.save(
                new Household(apartment, household.label().strip(), household.startedOn())));
        }
        return View.from(apartment, true, summary);
    }

    @Transactional
    public View update(long id, Update input) {
        Apartment apartment = apartments.lockById(id).orElseThrow(ApartmentService::missing);
        apartment.update(input.code().strip(), input.floor(), input.areaM2(), input.active());
        return view(save(apartment), true);
    }

    private View view(Apartment apartment, boolean admin) {
        HouseholdSummary household = admin ? households.findByApartmentIdAndEndedOnIsNull(apartment.id())
            .map(HouseholdSummary::from).orElse(null) : null;
        return View.from(apartment, admin, household);
    }

    private Apartment save(Apartment apartment) {
        try {
            return apartments.saveAndFlush(apartment);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_APARTMENT_CODE", "Mã căn hộ đã tồn tại.");
        }
    }

    static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "APARTMENT_NOT_FOUND", "Không tìm thấy căn hộ.");
    }
}
