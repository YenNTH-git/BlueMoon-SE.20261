package vn.edu.hust.bluemoon.housing.repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.housing.entity.Apartment;

public interface ApartmentRepository extends JpaRepository<Apartment, Long>, JpaSpecificationExecutor<Apartment> {
    @Query("select a.code from Apartment a order by a.code")
    List<String> codes();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Apartment a where a.id = :id")
    Optional<Apartment> lockById(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Apartment a where a.code = :code")
    Optional<Apartment> lockByCode(String code);
}
