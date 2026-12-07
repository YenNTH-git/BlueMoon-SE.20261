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

    @Query("select h.apartment.id from Household h where h.id = :id")
    Optional<Long> findApartmentId(long id);

    @Query("select max(h.endedOn) from Household h where h.apartment.id = :apartmentId")
    Optional<java.time.LocalDate> latestEnd(long apartmentId);

    Optional<Household> findByApartmentIdAndEndedOnIsNull(long apartmentId);
}
