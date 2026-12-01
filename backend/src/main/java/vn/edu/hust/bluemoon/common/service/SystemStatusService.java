package vn.edu.hust.bluemoon.common.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SystemStatusService {
    private final JdbcTemplate jdbc;

    public SystemStatusService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void checkDatabase() {
        jdbc.queryForObject("SELECT 1", Integer.class);
    }
}
