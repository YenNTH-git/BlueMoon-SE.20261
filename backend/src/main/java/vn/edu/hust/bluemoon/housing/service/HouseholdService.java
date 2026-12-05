package vn.edu.hust.bluemoon.housing.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.entity.Apartment.Status;
import vn.edu.hust.bluemoon.housing.entity.Household;
import vn.edu.hust.bluemoon.housing.entity.Resident;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.entity.Resident.Verification;
import vn.edu.hust.bluemoon.housing.repository.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class HouseholdService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final HouseholdRepository households;
    private final ResidentRepository residents;
    private final ApartmentRepository apartments;

    public HouseholdService(HouseholdRepository households, ResidentRepository residents, ApartmentRepository apartments) {
        this.households = households;
        this.residents = residents;
        this.apartments = apartments;
    }

    @Transactional(readOnly = true)
    public PageResult<ResidentView> residents(String search, String apartmentCode, HouseholdRole role,
            ResidencyType residencyType, Verification verification, int page, int size) {
        Specification<Resident> filter = (root, query, criteria) -> criteria.and(
            criteria.isNull(root.get("deletedAt")), criteria.isNull(root.get("household").get("endedOn")));
        if (search != null && !search.isBlank()) {
            String term = ApartmentService.like(search);
            filter = filter.and((root, query, criteria) -> criteria.or(
                criteria.like(root.get("fullName"), term, '!'),
                criteria.like(root.get("residentCode"), term, '!'),
                criteria.like(root.get("phone"), term, '!')));
        }
        if (apartmentCode != null && !apartmentCode.isBlank()) {
            filter = filter.and((root, query, criteria) -> criteria.equal(root.get("household").get("apartment").get("code"),
                apartmentCode.strip().toUpperCase(Locale.ROOT)));
        }
        if (role != null) filter = filter.and((root, query, criteria) -> criteria.equal(root.get("householdRole"), role));
        if (residencyType != null) filter = filter.and((root, query, criteria) -> criteria.equal(root.get("residencyType"), residencyType));
        if (verification != null) filter = filter.and((root, query, criteria) -> criteria.equal(root.get("verificationStatus"), verification));
        return PageResult.from(residents.findAll(filter, PageResult.request(page, size)).map(ResidentView::from));
    }

    @Transactional(readOnly = true)
    public ResidentView detail(long id) {
        return ResidentView.from(residents.findCurrent(id).orElseThrow(HouseholdService::missing));
    }

    @Transactional
    public ResidentView addResident(ResidentInput input) {
        String code = input.apartmentCode().strip().toUpperCase(Locale.ROOT);
        String name = input.fullName().strip();
        String phone = input.phone().strip();
        if (name.length() < 3 || phone.codePoints().filter(Character::isDigit).count() < 9) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESIDENT", "Họ tên cần ít nhất 3 ký tự và điện thoại cần ít nhất 9 chữ số.");
        }
        var apartment = apartments.lockByCode(code).orElseThrow(ApartmentService::missing);
        var household = households.findByApartmentIdAndEndedOnIsNull(apartment.id())
            .orElseGet(() -> households.save(new Household(apartment, apartment.code(), LocalDate.now(VIETNAM))));
        if (input.role() == HouseholdRole.HEAD && household.headResidentId() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "HOUSEHOLD_HEAD_EXISTS", "Căn hộ đã có chủ hộ.");
        }
        Resident resident = residents.saveAndFlush(new Resident(household, name, phone, input.role(), input.residencyType()));
        if (resident.role() == HouseholdRole.HEAD) {
            household.setHead(resident.id());
        }
        apartment.setStatus(Status.OCCUPIED);
        return ResidentView.from(resident);
    }

    @Transactional
    public ResidentView verify(long id) {
        Resident resident = lockResident(id);
        resident.verify();
        return ResidentView.from(resident);
    }

    @Transactional
    public void delete(long id) {
        Resident resident = lockResident(id);
        if (resident.id().equals(resident.household().headResidentId())) {
            resident.household().setHead(null);
        }
        resident.delete(Instant.now());
    }

    private Resident lockResident(long id) {
        long apartment = residents.apartmentOfCurrent(id).orElseThrow(HouseholdService::missing);
        apartments.lockById(apartment).orElseThrow(ApartmentService::missing);
        return residents.lockCurrent(id).orElseThrow(HouseholdService::missing);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "RESIDENT_NOT_FOUND", "Không tìm thấy nhân khẩu hiện hành.");
    }
}
