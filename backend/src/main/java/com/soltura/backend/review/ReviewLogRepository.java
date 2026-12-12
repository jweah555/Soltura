package com.soltura.backend.review;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ReviewLogRepository extends JpaRepository<ReviewLog, Long> {

    interface DayCount {

        String getDay();

        Long getReviews();
    }

    @Query(nativeQuery = true, value = """
            select cast(cast(reviewed_at at time zone :zone as date) as text) as day, count(*) as reviews
            from review_logs
            where user_id = :userId
            group by 1
            """)
    List<DayCount> countByDay(Long userId, String zone);
}
