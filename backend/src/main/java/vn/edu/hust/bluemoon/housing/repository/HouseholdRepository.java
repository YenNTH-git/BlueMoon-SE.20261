package vn.edu.hust.bluemoon.housing.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.housing.entity.Household;

public interface HouseholdRepository extends JpaRepository<Household, Long>, JpaSpecificationExecutor<Household> {
    Optional<Household> findByApartmentIdAndEndedOnIsNull(long apartmentId);
}
