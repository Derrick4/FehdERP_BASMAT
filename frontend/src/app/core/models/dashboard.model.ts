export interface DashboardSummaryResponse {
  metrics: {
    totalTenders: number;
    wonTenders: number;
    lostTenders: number;
    draftTenders: number;
    underReviewTenders: number;
    otherTenders: number;
    activeProjects: number;
    activeProjectValue: number;
    totalEmployees: number;
    activeEmployees: number;
    monthlyRevenue: number;
    revenueYear: number;
    revenueMonth: string;
  };
  monthlyRevenue: Array<{
    month: number;
    monthLabel: string;
    amount: number;
  }>;
  projectHubs: Array<{
    location: string;
    projectCount: number;
  }>;
  recentActivity: Array<{
    source: 'tender' | 'project' | 'invoice';
    reference: string;
    message: string;
    occurredAt: string;
  }>;
}
