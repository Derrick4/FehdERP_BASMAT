package com.basmat.erp.Config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DatabaseTableStartupLogger {

    private static final Logger logger = LoggerFactory.getLogger(DatabaseTableStartupLogger.class);

    private final JdbcTemplate jdbcTemplate;

    public DatabaseTableStartupLogger(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logDatabaseTables() {
        try {
            List<String> tableNames = jdbcTemplate.queryForList("""
                    SELECT table_name
                    FROM information_schema.tables
                    WHERE table_schema = current_schema()
                      AND table_type = 'BASE TABLE'
                    ORDER BY table_name
                    """, String.class);

            logger.info("Database tables in the current PostgreSQL schema ({}):", tableNames.size());
            tableNames.forEach(tableName -> logger.info("  - {}", tableName));
        } catch (DataAccessException exception) {
            logger.error("Could not read table names from the current PostgreSQL schema.", exception);
        }
    }
}
