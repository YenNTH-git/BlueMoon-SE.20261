package vn.edu.hust.bluemoon.housing.repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import vn.edu.hust.bluemoon.housing.entity.Resident;

public interface ResidentRepository extends JpaRepository<Resident, Long>, JpaSpecificationExecutor<Resident> {
    @Override
    @EntityGraph(attributePaths = {"household", "household.apartment"})
    Page<Resident> findAll(Specification<Resident> filter, Pageable page);

    @Query("""
        select r from Resident r join fetch r.household h join fetch h.apartment a
        where a.id in :apartmentIds and h.endedOn is null and r.deletedAt is null and r.effectiveStatus <> 'DEPARTURE' order by r.id
        """)
    List<Resident> currentMembers(List<Long> apartmentIds);

    @Query("""
        select count(r) from Resident r join r.household h
        where h.apartment.id = :apartmentId and h.endedOn is null and r.deletedAt is null and r.effectiveStatus <> 'DEPARTURE'
        """)
    long countCurrentMembers(long apartmentId);

    @Query("""
        select r from Resident r join fetch r.household h join fetch h.apartment
        where r.id = :id and r.deletedAt is null
        """)
    Optional<Resident> findVisible(long id);

    @Query("""
        select h.apartment.id from Resident r join r.household h
        where r.id = :id and r.deletedAt is null and h.endedOn is null
        """)
    Optional<Long> apartmentOfCurrent(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select r from Resident r join r.household h
        where r.id = :id and r.deletedAt is null and h.endedOn is null
        """)
    Optional<Resident> lockCurrent(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select r from Resident r where r.id = :id and r.household.id = :householdId and r.deletedAt is null
        """)
    Optional<Resident> lockMember(long id, long householdId);
}
