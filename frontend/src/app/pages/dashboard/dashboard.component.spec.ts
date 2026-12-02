import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { DashboardSummaryResponse } from '../../core/models/dashboard.model';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let dashboardApi: jasmine.SpyObj<DashboardApiService>;

  const summary: DashboardSummaryResponse = {
    metrics: {
      totalTenders: 10,
      wonTenders: 3,
      lostTenders: 2,
      draftTenders: 1,
      underReviewTenders: 4,
      otherTenders: 0,
      activeProjects: 2,
      activeProjectValue: 3_500_000,
      totalEmployees: 7,
      activeEmployees: 6,
      monthlyRevenue: 1_250_000,
      revenueYear: 2025,
      revenueMonth: 'January 2025'
    },
    monthlyRevenue: Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      monthLabel: new Date(2025, index).toLocaleString('en-US', { month: 'short' }),
      amount: (index + 1) * 1_000_000
    })),
    projectHubs: Array.from({ length: 6 }, (_, index) => ({
      location: `Location ${index + 1}`,
      projectCount: index + 1
    })),
    recentActivity: Array.from({ length: 4 }, (_, index) => ({
      source: 'project' as const,
      reference: `REP-${index + 1}`,
      message: `Project update ${index + 1}`,
      occurredAt: '2025-01-01T10:00:00Z'
    }))
  };

  beforeEach(async () => {
    dashboardApi = jasmine.createSpyObj<DashboardApiService>('DashboardApiService', ['getSummary']);
    dashboardApi.getSummary.and.returnValue(of(summary));

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [{ provide: DashboardApiService, useValue: dashboardApi }]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  it('should create and display the executive data from the dashboard API', fakeAsync(() => {
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    expect(component).toBeTruthy();
    expect(page.querySelectorAll('.summary-card').length).toBe(4);
    expect(page.querySelectorAll('.revenue-row').length).toBe(12);
    expect(page.querySelector('.donut-chart')).toBeTruthy();
    expect(page.querySelector('.site-map')).toBeTruthy();
    expect(page.querySelectorAll('.activity-list li').length).toBe(4);
    expect(page.querySelectorAll('.map-hub').length).toBe(6);
    expect(new Set(
      Array.from(page.querySelectorAll<HTMLElement>('.map-hub'))
        .map((hub) => `${hub.style.left},${hub.style.top}`)
    ).size).toBe(6);
    expect(page.textContent).toContain('SAR 3.5M');
    expect(page.textContent).toContain('Location 1');
    expect(page.textContent).toContain('Total Employees');
    expect(page.textContent).toContain('6 active employees');
    expect(page.textContent).not.toContain('Total User Accounts');
    expect(page.textContent).toContain('Live dashboard');
    expect(component.revenueYear).toBe(2025);
    fixture.destroy();
  }));

  it('should refresh the dashboard automatically every 30 seconds', fakeAsync(() => {
    fixture.detectChanges();
    tick(0);
    expect(dashboardApi.getSummary).toHaveBeenCalledTimes(1);

    tick(30_000);

    expect(dashboardApi.getSummary).toHaveBeenCalledTimes(2);
    fixture.destroy();
  }));

  it('should show project details when a map marker is hovered', fakeAsync(() => {
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();

    const markers = fixture.nativeElement.querySelectorAll('.map-hub') as NodeListOf<HTMLButtonElement>;
    markers[5].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.hub-details')?.textContent)
      .toContain('Location 6');
    expect(fixture.nativeElement.querySelector('.summary-tooltip')).toBeTruthy();
    fixture.destroy();
  }));

  it('should show a visible error and retry after a failed request', fakeAsync(() => {
    dashboardApi.getSummary.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503 }))
    );
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent)
      .toContain('HTTP 503');

    dashboardApi.getSummary.and.returnValue(of(summary));
    tick(30_000);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).toBeNull();
    expect(component.totalTenders).toBe(10);
    fixture.destroy();
  }));
});
