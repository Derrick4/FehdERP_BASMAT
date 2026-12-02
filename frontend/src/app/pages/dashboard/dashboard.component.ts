import { DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, exhaustMap, timer } from 'rxjs';

import { DashboardSummaryResponse } from '../../core/models/dashboard.model';
import { DashboardApiService } from '../../core/services/dashboard-api.service';

const DASHBOARD_REFRESH_INTERVAL_MS = 30_000;

interface RevenueMonth {
  label: string;
  amount: number;
}

interface ProjectHub {
  location: string;
  projectCount: number;
  left: number;
  top: number;
}

interface DashboardActivity {
  source: 'tender' | 'project' | 'invoice';
  reference: string;
  message: string;
  occurredAt: string;
  time: string;
  icon: string;
  tone: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, NgClass, NgFor, NgIf],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly destroyRef = inject(DestroyRef);

  dashboardLoading = true;
  dashboardError: string | null = null;
  lastUpdatedTime: string | null = null;
  totalTenders = 0;
  wonTenders = 0;
  lostTenders = 0;
  draftTenders = 0;
  underReviewTenders = 0;
  otherTenders = 0;
  activeProjects = 0;
  activeProjectValue = 0;
  totalEmployees = 0;
  activeEmployees = 0;
  monthlyRevenue = 0;
  revenueMonth = '';
  revenueYear = new Date().getFullYear();
  revenueByMonth: RevenueMonth[] = [];
  projectHubs: ProjectHub[] = [];
  operationsLog: DashboardActivity[] = [];
  selectedProjectHub: ProjectHub | null = null;
  hoveredProjectHub: ProjectHub | null = null;

  get activeProjectHub(): ProjectHub | null {
    return this.hoveredProjectHub ?? this.selectedProjectHub;
  }

  ngOnInit(): void {
    timer(0, DASHBOARD_REFRESH_INTERVAL_MS)
      .pipe(
        exhaustMap(() =>
          this.dashboardApi.getSummary().pipe(
            catchError((error: unknown) => {
              const status =
                error instanceof HttpErrorResponse && error.status
                  ? ` (HTTP ${error.status})`
                  : '';
              this.dashboardError = `Dashboard data failed to load${status}. It will retry automatically.`;
              this.dashboardLoading = false;
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((summary) => this.updateDashboard(summary));
  }

  get revenueChartMaximum(): number {
    const highestMonth = Math.max(0, ...this.revenueByMonth.map((month) => month.amount));
    return Math.max(12, Math.ceil(highestMonth / 3) * 3);
  }

  get revenueAxisLabels(): number[] {
    const maximum = this.revenueChartMaximum;
    return Array.from({ length: 5 }, (_, index) => (maximum / 4) * index);
  }

  get tenderStatusDetails(): string {
    return `Won: ${this.wonTenders}; under review: ${this.underReviewTenders}; draft: ${this.draftTenders}; lost: ${this.lostTenders}; other: ${this.otherTenders}.`;
  }

  get projectValueDetails(): string {
    return `${this.activeProjects} active or at-risk projects; combined saved budgets: ${this.formatSarCompact(this.activeProjectValue)}.`;
  }

  get employeeDetails(): string {
    return `${this.activeEmployees} active employees out of ${this.totalEmployees} total employees.`;
  }

  get revenueDetails(): string {
    return `${this.revenueMonth}: ${this.formatSarCompact(this.monthlyRevenue)} in client invoice gross, excluding drafts and rejections.`;
  }

  get tenderDonutGradient(): string {
    const segments = [
      { count: this.wonTenders, color: '#10b981' },
      { count: this.underReviewTenders, color: '#2563eb' },
      { count: this.draftTenders, color: '#94a3b8' },
      { count: this.lostTenders, color: '#f43f5e' },
      { count: this.otherTenders, color: '#7c3aed' }
    ];
    const total = segments.reduce((sum, segment) => sum + segment.count, 0);
    if (!total) {
      return '#e2e8f0';
    }

    let angle = 0;
    const stops = segments.map((segment) => {
      const start = angle;
      angle += (segment.count / total) * 360;
      return `${segment.color} ${start}deg ${angle}deg`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }

  selectProjectHub(hub: ProjectHub): void {
    this.selectedProjectHub = hub;
  }

  hoverProjectHub(hub: ProjectHub): void {
    this.hoveredProjectHub = hub;
  }

  clearHoveredProjectHub(hub: ProjectHub): void {
    if (this.hoveredProjectHub?.location === hub.location) {
      this.hoveredProjectHub = null;
    }
  }

  formatSarCompact(value: number): string {
    if (Math.abs(value) >= 1_000_000) {
      return `SAR ${(value / 1_000_000).toFixed(1)}M`;
    }
    if (Math.abs(value) >= 1_000) {
      return `SAR ${(value / 1_000).toFixed(1)}K`;
    }
    return `SAR ${Math.round(value).toLocaleString('en-US')}`;
  }

  private updateDashboard(summary: DashboardSummaryResponse): void {
    const previouslySelectedLocation = this.selectedProjectHub?.location;
    const previouslyHoveredLocation = this.hoveredProjectHub?.location;
    const metrics = summary.metrics;
    this.totalTenders = metrics.totalTenders;
    this.wonTenders = metrics.wonTenders;
    this.lostTenders = metrics.lostTenders;
    this.draftTenders = metrics.draftTenders;
    this.underReviewTenders = metrics.underReviewTenders;
    this.otherTenders = metrics.otherTenders;
    this.activeProjects = metrics.activeProjects;
    this.activeProjectValue = metrics.activeProjectValue;
    this.totalEmployees = metrics.totalEmployees;
    this.activeEmployees = metrics.activeEmployees;
    this.monthlyRevenue = metrics.monthlyRevenue;
    this.revenueMonth = metrics.revenueMonth;
    this.revenueYear = metrics.revenueYear;
    this.revenueByMonth = summary.monthlyRevenue.map((month) => ({
      label: month.monthLabel,
      amount: month.amount / 1_000_000
    }));

    this.projectHubs = summary.projectHubs.map((hub, index) => ({
      ...hub,
      ...this.getProjectHubPosition(index, summary.projectHubs.length)
    }));
    this.selectedProjectHub =
      this.projectHubs.find((hub) => hub.location === previouslySelectedLocation) ??
      this.projectHubs[0] ??
      null;
    this.hoveredProjectHub =
      this.projectHubs.find((hub) => hub.location === previouslyHoveredLocation) ?? null;
    this.operationsLog = summary.recentActivity.map((activity) => ({
      ...activity,
      time: this.formatRelativeTime(activity.occurredAt),
      icon: this.getActivityIcon(activity.source),
      tone: this.getActivityTone(activity.source)
    }));
    this.dashboardError = null;
    this.dashboardLoading = false;
    this.lastUpdatedTime = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date());
  }

  private formatRelativeTime(value: string): string {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) {
      return 'Unknown time';
    }

    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1_000));
    if (elapsedSeconds < 60) {
      return 'Just now';
    }
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    if (elapsedMinutes < 60) {
      return `${elapsedMinutes}m ago`;
    }
    const elapsedHours = Math.floor(elapsedMinutes / 60);
    if (elapsedHours < 24) {
      return `${elapsedHours}h ago`;
    }
    return `${Math.floor(elapsedHours / 24)}d ago`;
  }

  private getProjectHubPosition(index: number, total: number): { left: number; top: number } {
    const columns = Math.min(5, Math.max(1, Math.ceil(Math.sqrt(total))));
    const rows = Math.ceil(total / columns);
    const column = index % columns;
    const row = Math.floor(index / columns);

    return {
      left: columns === 1 ? 50 : 12 + (column * 76) / (columns - 1),
      top: rows === 1 ? 50 : 16 + (row * 68) / (rows - 1)
    };
  }

  private getActivityIcon(source: DashboardActivity['source']): string {
    switch (source) {
      case 'tender':
        return 'gavel';
      case 'invoice':
        return 'receipt_long';
      case 'project':
        return 'construction';
    }
  }

  private getActivityTone(source: DashboardActivity['source']): string {
    switch (source) {
      case 'tender':
        return 'info';
      case 'invoice':
        return 'success';
      case 'project':
        return 'warning';
    }
  }
}
