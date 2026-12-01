package vn.edu.hust.bluemoon.housing.repository;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.housing.entity.Household;

public interface HouseholdRepository extends JpaRepository<Household, Long>, JpaSpecificationExecutor<Household> {
    @Override
    @EntityGraph(attributePaths = "apartment")
    Page<Household> findAll(Specification<Household> filter, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select h from Household h where h.id = :id")
    Optional<Household> lockById(long id);

    Optional<Household> findByApartmentIdAndEndedOnIsNull(long apartmentId);
}
