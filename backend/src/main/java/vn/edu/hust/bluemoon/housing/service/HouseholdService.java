package vn.edu.hust.bluemoon.housing.service;

import java.util.*;
import java.util.stream.Collectors;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.entity.*;
import vn.edu.hust.bluemoon.housing.repository.*;

@Service
public class HouseholdService {
    private final HouseholdRepository households;
    private final ResidentRepository residents;
    private final ApartmentRepository apartments;

    public HouseholdService(HouseholdRepository households, ResidentRepository residents, ApartmentRepository apartments) {
        this.households = households;
        this.residents = residents;
        this.apartments = apartments;
    }

    @Transactional(readOnly = true)
    public PageResult<HouseholdView> list(String apartmentCode, int page, int size) {
        Specification<Household> filter = (root, query, builder) -> apartmentCode == null || apartmentCode.isBlank()
            ? builder.conjunction() : builder.equal(root.get("apartment").get("code"), apartmentCode.strip());
        var results = households.findAll(filter, PageResult.request(page, size));
        var ids = results.stream().map(Household::headResidentId).filter(Objects::nonNull).toList();
        var names = residents.findAllById(ids).stream().collect(Collectors.toMap(Resident::id, Resident::fullName));
        return PageResult.from(results.map(household -> HouseholdView.from(household, names.get(household.headResidentId()))));
    }

    @Transactional
    public HouseholdView create(Create input) {
        Apartment apartment = apartments.lockByCode(input.apartmentCode().strip()).orElseThrow(ApartmentService::missing);
        if (households.findByApartmentIdAndEndedOnIsNull(apartment.id()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVE_HOUSEHOLD_EXISTS", "Căn hộ đã có hộ đang liên kết.");
        }
        Household household = households.save(new Household(apartment, input.label().strip(), input.startedOn()));
        return HouseholdView.from(household, null);
    }

    @Transactional
    public HouseholdView setHead(long id, Head input) {
        Household household = households.lockById(id).orElseThrow(HouseholdService::missing);
        Resident resident = residents.findByIdAndHouseholdId(input.residentId(), id).orElseThrow(() ->
            new ApiException(HttpStatus.BAD_REQUEST, "RESIDENT_OUTSIDE_HOUSEHOLD", "Chủ hộ phải thuộc hộ gia đình này."));
        household.setHead(resident.id());
        return HouseholdView.from(household, resident.fullName());
    }

    @Transactional(readOnly = true)
    public PageResult<ResidentView> residents(Long householdId, String fullName, String apartmentCode,
            int page, int size) {
        if (householdId != null && !households.existsById(householdId)) throw missing();
        Specification<Resident> filter = (root, query, builder) -> householdId == null ? builder.conjunction()
            : builder.equal(root.get("household").get("id"), householdId);
        if (fullName != null && !fullName.isBlank()) {
            String term = fullName.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_");
            filter = filter.and((root, query, builder) -> builder.like(root.get("fullName"), "%" + term + "%", '!'));
        }
        if (apartmentCode != null && !apartmentCode.isBlank()) {
            filter = filter.and((root, query, builder) ->
                builder.equal(root.get("household").get("apartment").get("code"), apartmentCode.strip()));
        }
        return PageResult.from(residents.findAll(filter, PageResult.request(page, size)).map(ResidentView::from));
    }

    @Transactional
    public ResidentView addResident(long householdId, ResidentInput input) {
        Household household = households.findById(householdId).orElseThrow(HouseholdService::missing);
        return ResidentView.from(residents.save(new Resident(household, input.fullName().strip())));
    }

    @Transactional
    public ResidentView updateResident(long householdId, long id, ResidentInput input) {
        Resident resident = residents.findByIdAndHouseholdId(id, householdId).orElseThrow(() ->
            new ApiException(HttpStatus.NOT_FOUND, "RESIDENT_NOT_FOUND", "Không tìm thấy nhân khẩu trong hộ."));
        resident.rename(input.fullName().strip());
        return ResidentView.from(resident);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "HOUSEHOLD_NOT_FOUND", "Không tìm thấy hộ gia đình.");
    }
}
