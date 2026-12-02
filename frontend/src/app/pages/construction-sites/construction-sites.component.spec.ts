import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ConstructionSitesApiService } from '../../core/services/construction-sites-api.service';
import { TendersApiService } from '../../core/services/tenders-api.service';
import { ConstructionSitesComponent } from './construction-sites.component';

describe('ConstructionSitesComponent', () => {
  let projectsApi: jasmine.SpyObj<ConstructionSitesApiService>;
  let tendersApi: jasmine.SpyObj<TendersApiService>;

  beforeEach(async () => {
    projectsApi = jasmine.createSpyObj('ConstructionSitesApiService', [
      'listProjects', 'saveProjects', 'convertWonTender', 'deleteProject'
    ]);
    tendersApi = jasmine.createSpyObj('TendersApiService', ['list']);
    projectsApi.listProjects.and.returnValue(of([]));
    projectsApi.saveProjects.and.returnValue(of([]));
    tendersApi.list.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [ConstructionSitesComponent],
      providers: [
        provideRouter([]),
        { provide: ConstructionSitesApiService, useValue: projectsApi },
        { provide: TendersApiService, useValue: tendersApi },
        { provide: AppPreferencesService, useValue: { load: () => of({}), save: jasmine.createSpy('save') } }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(component.workspaceReady).toBeTrue();
    expect(projectsApi.saveProjects).toHaveBeenCalled();
    expect(component.persistenceMessage).toBe('Project changes saved to PostgreSQL.');
    expect(fixture.nativeElement.textContent).not.toContain('AI Project Report');
  });

  it('saves the critical-path display preference for the selected project', () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.toggleCriticalPath = true;

    component.toggleCriticalPathView();

    expect(component.toggleCriticalPath).toBeFalse();
    expect(TestBed.inject(AppPreferencesService).save)
      .toHaveBeenCalledWith('construction-sites.critical-path.PRJ-101', 'false');
  });

  it('saves selected construction page and project tabs to account preferences', () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.openTab('schedule');
    component.setProjectTab('closure');
    expect(TestBed.inject(AppPreferencesService).save).toHaveBeenCalledWith(
      'construction-sites.active-tab',
      'schedule'
    );
    expect(TestBed.inject(AppPreferencesService).save).toHaveBeenCalledWith(
      'construction-sites.project-tab',
      'closure'
    );
  });

  it('resets the construction module to its first page', () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.activeTab = 'schedule';
    component.activeProjectTab = 'closure';
    component.resetToFirstPage();

    expect(component.activeTab).toBe('dashboard');
    expect(component.activeProjectTab).toBe('contract');
    fixture.destroy();
  });

  it('removes an activity from the Gantt critical path when its edit checkbox is cleared', async () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const activity = component.schedulePhases
      .flatMap(phase => phase.activities)
      .find(item => item.critical);

    if (!activity) {
      throw new Error('Expected the schedule to contain a critical activity.');
    }

    activity.titleArabic = undefined;
    component.activeTab = 'schedule';
    component.toggleCriticalPath = true;
    fixture.detectChanges();
    const ganttRow = Array.from(
      fixture.nativeElement.querySelectorAll('.activity-row') as NodeListOf<HTMLElement>
    ).find(row =>
        row.querySelector('.activity-code')?.textContent?.trim() === activity.code
      );
    if (!ganttRow) {
      throw new Error(`Could not find Gantt row for activity ${activity.code}.`);
    }
    expect(ganttRow.classList.contains('critical-row')).toBeTrue();
    expect(ganttRow.querySelector('.critical-icon')).not.toBeNull();

    component.editActivity(activity);
    fixture.detectChanges();
    expect(component.scheduleActivityEditForm.critical).toBeTrue();

    component.scheduleActivityEditForm.critical = false;
    projectsApi.saveProjects.calls.reset();
    component.saveScheduleActivityEdit();
    fixture.detectChanges();

    expect(activity.critical).toBeFalse();
    const updatedGanttRow = Array.from(
      fixture.nativeElement.querySelectorAll('.activity-row') as NodeListOf<HTMLElement>
    ).find(row =>
      row.querySelector('.activity-code')?.textContent?.trim() === activity.code
    );
    expect(updatedGanttRow?.classList.contains('critical-row')).toBeFalse();
    expect(updatedGanttRow?.querySelector('.critical-icon')).toBeNull();

    await new Promise(resolve => setTimeout(resolve, 600));
    const savedProject = projectsApi.saveProjects.calls.mostRecent().args[0]
      .find(project => project.code === component.selectedProjectId);
    expect(savedProject?.scheduleActivities.find(item => item.code === activity.code)?.critical).toBeFalse();
  });

  it('keeps editing disabled and reports a server error when projects cannot be loaded', () => {
    projectsApi.listProjects.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.workspaceReady).toBeFalse();
    expect(fixture.componentInstance.persistenceFailed).toBeTrue();
    expect(fixture.componentInstance.persistenceMessage).toContain('server failed while loading projects');
  });

  it('persists invoice calculations and BOQ lines to the selected project', async () => {
    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const targetProjectCode = component.registryProjects[1].code;

    component.invoiceForm.projectCode = targetProjectCode;
    component.invoiceForm.reference = 'IPC-TEST-050';
    component.invoiceForm.party = 'Test Client';
    component.invoiceForm.period = 'November 2026';
    component.invoiceForm.paymentTerms = 45;
    component.invoiceForm.advanceRecoveryRate = 8;
    component.invoiceForm.retentionRate = 5;
    component.invoiceForm.penalties = 120;
    component.invoiceForm.vatRate = 15;
    component.invoiceForm.boqLines = [{
      code: '1.01',
      description: 'Concrete works',
      unit: 'm3',
      unitPrice: 100,
      previousQuantity: 3,
      currentQuantity: 2
    }];

    projectsApi.saveProjects.calls.reset();
    component.saveProgressInvoice();
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve, 600));

    const savedProjects = projectsApi.saveProjects.calls.mostRecent().args[0];
    const savedProject = savedProjects.find(project => project.code === targetProjectCode);
    expect(savedProject).toBeDefined();
    expect(savedProject?.invoices[0].reference).toBe('IPC-TEST-050');
    expect(savedProject?.invoices[0].paymentTermsDays).toBe(45);
    expect(savedProject?.invoices[0].advanceRecoveryRate).toBe(8);
    expect(savedProject?.invoiceBoqLines?.[0].invoiceReference).toBe('IPC-TEST-050');
    expect(savedProject?.invoiceBoqLines?.[0].currentQuantity).toBe(2);
  });

  it('removes a project from the UI only after the backend confirms deletion', () => {
    projectsApi.deleteProject.and.returnValue(of(undefined));
    spyOn(window, 'confirm').and.returnValue(true);

    const fixture = TestBed.createComponent(ConstructionSitesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const projectCode = component.selectedProjectId;

    component.deleteSelectedProject();

    expect(projectsApi.deleteProject).toHaveBeenCalledWith(projectCode);
    expect(component.registryProjects.some(project => project.code === projectCode)).toBeFalse();
    expect(component.persistenceFailed).toBeFalse();
  });
});
