package vn.edu.hust.bluemoon.billing.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.billing.entity.FeeType;

public interface FeeTypeRepository extends JpaRepository<FeeType, Long>, JpaSpecificationExecutor<FeeType> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select f from FeeType f where f.id = :id")
    Optional<FeeType> lockById(long id);
}
