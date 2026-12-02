package com.basmat.erp.dto.dashboard;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record DashboardSummaryResponse(
        DashboardMetrics metrics,
        List<MonthlyRevenue> monthlyRevenue,
        List<ProjectHub> projectHubs,
        List<ActivityItem> recentActivity
) {
    public record DashboardMetrics(
            long totalTenders,
            long wonTenders,
            long lostTenders,
            long draftTenders,
            long underReviewTenders,
            long otherTenders,
            long activeProjects,
            BigDecimal activeProjectValue,
            long totalEmployees,
            long activeEmployees,
            BigDecimal monthlyRevenue,
            int revenueYear,
            String revenueMonth
    ) {}

    public record MonthlyRevenue(int month, String monthLabel, BigDecimal amount) {}

    public record ProjectHub(String location, long projectCount) {}

    public record ActivityItem(String source, String reference, String message, Instant occurredAt) {}
}
