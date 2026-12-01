package vn.edu.hust.bluemoon.housing.repository;

import java.util.Optional;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.housing.entity.Resident;

public interface ResidentRepository extends JpaRepository<Resident, Long>, JpaSpecificationExecutor<Resident> {
    @Override
    @EntityGraph(attributePaths = {"household", "household.apartment"})
    Page<Resident> findAll(Specification<Resident> filter, Pageable page);

    Optional<Resident> findByIdAndHouseholdId(long id, long householdId);
}
