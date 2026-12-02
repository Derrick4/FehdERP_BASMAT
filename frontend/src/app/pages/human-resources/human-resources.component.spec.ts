import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { AuthService } from '../../core/services/auth.service';
import { HumanResourcesComponent } from './human-resources.component';

describe('HumanResourcesComponent', () => {
  beforeEach(async () => {
    window.sessionStorage.removeItem('human-resources.active-section');
    window.localStorage.removeItem('human-resources.data.v1');
    await TestBed.configureTestingModule({
      imports: [HumanResourcesComponent],
      providers: [{
        provide: AuthService,
        useValue: { getUser: () => null }
      }]
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should restore the selected Payroll Analytics report view after refresh', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.showPayrollTab('report-generator');
    fixture.destroy();

    const refreshedFixture = TestBed.createComponent(HumanResourcesComponent);
    expect(refreshedFixture.componentInstance.activeSection).toBe('report-generator');
    expect(refreshedFixture.componentInstance.activePayrollTab).toBe('report-generator');
    expect(refreshedFixture.componentInstance.activeAnalyticsView).toBe('report-generator');
    refreshedFixture.destroy();
  });

  it('should keep payroll run history out of HR settings and offboarding', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    const page = fixture.nativeElement as HTMLElement;

    component.activeSection = 'offboarding';
    fixture.detectChanges();
    expect(page.textContent).toContain('Offboarding & Clearance Management');
    expect(page.textContent).not.toContain('Monthly Payroll Runs History');

    component.activeSection = 'master-data';
    fixture.detectChanges();
    expect(page.textContent).toContain('HR Module Settings & Master Lists');
    expect(page.textContent).not.toContain('Monthly Payroll Runs History');

    component.showPayrollTab('runs');
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    fixture.destroy();
  });

  it('should open the employee employment profile from the expiring-contract review action', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'dashboard';
    fixture.detectChanges();

    const reviewButton = fixture.nativeElement.querySelector('.review-button') as HTMLButtonElement;
    reviewButton.click();
    fixture.detectChanges();

    expect(component.activeSection).toBe('employee-profile');
    expect(component.selectedProfileEmployeeNumber).toBe(component.expiringContracts[0].number);
    expect(component.activeProfileTab).toBe('employment');
    fixture.destroy();
  });

  it('should persist changed master data when the HR component is recreated', () => {
    const firstFixture = TestBed.createComponent(HumanResourcesComponent);
    const firstComponent = firstFixture.componentInstance;
    firstComponent.activeSection = 'master-data';
    firstFixture.detectChanges();
    (firstFixture.nativeElement.querySelector('.status-badge') as HTMLButtonElement).click();
    firstFixture.detectChanges();
    firstFixture.destroy();

    const restoredFixture = TestBed.createComponent(HumanResourcesComponent);
    restoredFixture.detectChanges();
    expect(restoredFixture.componentInstance.selectedHrMasterCategory.records[0].status).toBe('Inactive');
    restoredFixture.destroy();
  });

  it('should preserve alert rules and an in-progress payroll run after refresh', () => {
    const firstFixture = TestBed.createComponent(HumanResourcesComponent);
    const firstComponent = firstFixture.componentInstance;
    firstComponent.probationAlertDays = 30;
    firstComponent.dailyExpiredAlerts = false;
    firstComponent.weeklySummaryEmails = false;
    firstComponent.openPayrollProcessingWizard();
    firstComponent.payrollWizardNotes = 'Keep this payroll draft';
    firstComponent.payrollWizardEntries[0].bonus = 1250;
    firstFixture.detectChanges();
    firstFixture.destroy();

    const restoredFixture = TestBed.createComponent(HumanResourcesComponent);
    const restoredComponent = restoredFixture.componentInstance;
    expect(restoredComponent.probationAlertDays).toBe(30);
    expect(restoredComponent.dailyExpiredAlerts).toBeFalse();
    expect(restoredComponent.weeklySummaryEmails).toBeFalse();

    restoredComponent.openPayrollProcessingWizard();
    expect(restoredComponent.payrollWizardNotes).toBe('Keep this payroll draft');
    expect(restoredComponent.payrollWizardEntries[0].bonus).toBe(1250);
    restoredFixture.destroy();
  });

  it('should migrate version-one HR storage without discarding existing records', () => {
    const firstFixture = TestBed.createComponent(HumanResourcesComponent);
    firstFixture.detectChanges();
    firstFixture.destroy();

    const storedModel = JSON.parse(window.localStorage.getItem('human-resources.data.v1') ?? '{}') as {
      schemaVersion: number;
      data: { employees: Array<{ number: string }>; alertSettings?: unknown };
    };
    storedModel.schemaVersion = 1;
    delete storedModel.data.alertSettings;
    window.localStorage.setItem('human-resources.data.v1', JSON.stringify(storedModel));

    const restoredFixture = TestBed.createComponent(HumanResourcesComponent);
    restoredFixture.detectChanges();
    expect(restoredFixture.componentInstance.employees[0].number).toBe(storedModel.data.employees[0].number);

    const migratedModel = JSON.parse(window.localStorage.getItem('human-resources.data.v1') ?? '{}') as {
      schemaVersion: number;
      data: { alertSettings?: { probationAlertDays: number } };
    };
    expect(migratedModel.schemaVersion).toBe(2);
    expect(migratedModel.data.alertSettings?.probationAlertDays).toBe(15);
    restoredFixture.destroy();
  });

  it('should save scheduled interview details with the candidate record', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    const candidate = component.recruitmentCandidates[0];
    component.interviewScheduleCandidate = candidate;
    component.interviewDateTime = '2026-12-01T10:30';
    component.interviewType = 'Video Call';
    component.videoMeetingLink = 'https://meet.example.test/interview';
    component.interviewPanelMembers = ['Hiring Manager'];
    component.interviewNotes = 'Technical interview';

    component.scheduleCandidateInterview();
    fixture.detectChanges();

    expect(component.recruitmentInterviews.length).toBe(1);
    expect(component.recruitmentInterviews[0]).toEqual(jasmine.objectContaining({
      candidateId: candidate.id,
      requisitionId: candidate.requisitionId,
      scheduledAt: '2026-12-01T10:30',
      type: 'Video Call',
      meetingLink: 'https://meet.example.test/interview',
      panelMembers: ['Hiring Manager'],
      notes: 'Technical interview',
      status: 'Scheduled'
    }));
    fixture.destroy();
  });

  it('should toggle HR master-data status and dismiss the save notice after four seconds', fakeAsync(() => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'master-data';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const statusToggle = page.querySelector('.status-badge') as HTMLButtonElement;
    expect(statusToggle.textContent).toContain('Active');
    statusToggle.click();
    fixture.detectChanges();

    expect(component.selectedHrMasterCategory.records[0].status).toBe('Inactive');
    expect(statusToggle.classList.contains('inactive')).toBeTrue();
    expect(page.querySelector('.master-data-success-message')?.textContent).toContain('Changes Saved Successfully');
    tick(3999);
    expect(component.masterDataSuccessMessage).toBe('Changes Saved Successfully');
    tick(1);
    fixture.detectChanges();
    expect(component.masterDataSuccessMessage).toBe('');
    expect(page.querySelector('.master-data-success-message')).toBeNull();

    statusToggle.click();
    fixture.detectChanges();
    expect(component.selectedHrMasterCategory.records[0].status).toBe('Active');
    fixture.destroy();
  }));

  it('should add, edit, validate, and confirm deletion of HR master records', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'master-data';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const setInput = async (name: string, value: string): Promise<void> => {
      const input = page.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLTextAreaElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };

    (page.querySelector('.master-data-add-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.querySelector('#hr-master-editor-title')?.textContent).toContain('Add Record to (Departments & Org Units)');
    expect((page.querySelector('[name="masterReferenceCode"]') as HTMLInputElement).value).toBe('DEPT-10');
    await setInput('masterReferenceCode', 'ENG');
    await setInput('masterArabicName', 'قسم الأمن السيبراني');
    await setInput('masterEnglishName', 'Cybersecurity Department');
    (page.querySelector('.hr-master-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.hr-master-form-error')?.textContent).toContain('already used');
    expect(component.selectedHrMasterCategory.records.length).toBe(9);

    await setInput('masterReferenceCode', 'DEPT-10');
    (page.querySelector('.hr-master-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedHrMasterCategory.records.length).toBe(10);
    expect(component.selectedHrMasterCategory.records[9].englishName).toBe('Cybersecurity Department');

    const addedRow = Array.from(page.querySelectorAll('.master-data-table tbody tr'))
      .find((row) => row.textContent?.includes('Cybersecurity Department')) as HTMLTableRowElement;
    (addedRow.querySelector('.action-edit') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await setInput('masterEnglishName', 'Cybersecurity & Risk');
    await setInput('masterEnglishDescription', 'Security operations and risk management');
    (page.querySelector('.hr-master-status-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.hr-master-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedHrMasterCategory.records[9].englishName).toBe('Cybersecurity & Risk');
    expect(component.selectedHrMasterCategory.records[9].englishDescription).toBe('Security operations and risk management');
    expect(component.selectedHrMasterCategory.records[9].status).toBe('Inactive');

    const editedRow = Array.from(page.querySelectorAll('.master-data-table tbody tr'))
      .find((row) => row.textContent?.includes('Cybersecurity & Risk')) as HTMLTableRowElement;
    (editedRow.querySelector('.action-delete') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.hr-master-cancel-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedHrMasterCategory.records.length).toBe(10);

    const refreshedRow = Array.from(page.querySelectorAll('.master-data-table tbody tr'))
      .find((row) => row.textContent?.includes('Cybersecurity & Risk')) as HTMLTableRowElement;
    (refreshedRow.querySelector('.action-delete') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.hr-master-delete-confirm-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedHrMasterCategory.records.length).toBe(9);
    expect(component.selectedHrMasterCategory.records.some((record) => record.code === 'DEPT-10')).toBeFalse();
    fixture.destroy();
  }, 15000);

  it('should paginate offboarding requests and open the selected request details', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'offboarding';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.offboarding-request-table tbody tr').length).toBe(5);

    (page.querySelector('[aria-label="Next requests page"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('TERM-2026-006');

    (page.querySelector('[aria-label="View request TERM-2026-006"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('Amit Sharma');

    (page.querySelector('.offboarding-details-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.offboarding-clearance-tasks article').length).toBe(5);
    expect(page.querySelector('.clearance-detail-toolbar')?.textContent).toContain('2 of 5 tasks verified');

    (page.querySelector('.offboarding-details-tabs button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.settlement-breakdown')?.textContent).toContain('54,900 SAR');

    fixture.destroy();
  });

  it('should view archived request details and restore a record back into Requests', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'archive';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.archive-title-panel')?.textContent).toContain('Employee Offboarding Archival Vault');
    expect(page.querySelectorAll('.offboarding-archive-table tbody tr').length).toBe(5);

    (page.querySelector('[aria-label="View archived request TERM-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-details-dialog')?.textContent).toContain('فهد بن خالد الغامدي');
    (page.querySelector('.offboarding-details-tabs button:nth-child(5)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-archived-record')?.textContent).toContain('Archived on: 2026-05-16');
    (page.querySelector('[aria-label="Close request details"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    (page.querySelector('.restore-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-restore-dialog')?.textContent).toContain('Restore Employee Record');
    (page.querySelector('.restore-confirm-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-restore-error')?.textContent).toContain('Enter a reason');
    expect(component.offboardingArchiveRows.some((row) => row.requestNo === 'TERM-2026-001')).toBeTrue();

    const reason = page.querySelector('#offboarding-restore-reason') as HTMLTextAreaElement;
    reason.value = 'Reinstatement approved by HR';
    reason.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (page.querySelector('.restore-confirm-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const restoredRequest = component.offboardingRequestRows.find((row) => row.requestNo === 'TERM-2026-001');
    expect(component.offboardingArchiveRows.some((row) => row.requestNo === 'TERM-2026-001')).toBeFalse();
    expect(restoredRequest?.status).toBe('Approved');
    expect(restoredRequest?.statusClass).toBe('approved');
    expect(restoredRequest?.restorationReason).toBe('Reinstatement approved by HR');
    expect(component.offboardingTab).toBe('requests');
    expect(component.offboardingDashboardCards.map((card) => card.total)).toEqual([10, 6, 4, 172914]);
    expect(page.querySelector('.offboarding-request-table')?.textContent).toContain('TERM-2026-001');
    const archiveButton = page.querySelector('[aria-label="Archive request TERM-2026-001"]') as HTMLButtonElement;
    expect(archiveButton).not.toBeNull();
    archiveButton.click();
    fixture.detectChanges();
    expect(page.querySelector('#offboarding-archive-notes')).not.toBeNull();
    fixture.destroy();
  });

  it('should search, expand distinct clearance tasks, verify them, and open request details', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'clearance';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.clearance-page-heading')?.textContent).toContain('Clearance Checklist & Asset Recovery');
    expect(component.offboardingClearanceCards.length).toBe(5);
    expect(new Set(component.offboardingClearanceCards.map((card) => card.tasks.map((task) => task.title).join('|'))).size).toBe(5);

    const search = page.querySelector('.clearance-search input') as HTMLInputElement;
    search.value = 'Amit';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(page.querySelectorAll('.offboarding-clearance-card').length).toBe(1);
    expect(page.textContent).toContain('TERM-2026-006');

    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    const clearanceCard = page.querySelector('.offboarding-clearance-card') as HTMLElement;
    (clearanceCard.querySelector('.clearance-expand-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(clearanceCard.querySelectorAll('.clearance-dropdown-task').length).toBe(6);
    expect(clearanceCard.querySelectorAll('.clearance-dropdown-task.completed').length).toBe(3);
    const dropdownCheckbox = clearanceCard.querySelector('.clearance-dropdown-check') as HTMLInputElement;
    dropdownCheckbox.checked = false;
    dropdownCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(clearanceCard.querySelector('.clearance-progress-wrap')?.textContent).toContain('2 / 6 Completed');

    const updatedDropdownCheckbox = clearanceCard.querySelector('.clearance-dropdown-check') as HTMLInputElement;
    updatedDropdownCheckbox.checked = true;
    updatedDropdownCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(clearanceCard.querySelector('.clearance-progress-wrap')?.textContent).toContain('3 / 6 Completed');

    (clearanceCard.querySelector('.clearance-dropdown-verify') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(clearanceCard.querySelector('.clearance-progress-wrap')?.textContent).toContain('4 / 6 Completed');
    expect(clearanceCard.querySelector('.clearance-progress-wrap')?.textContent).toContain('(67%)');

    const screenshotRequestCard = page.querySelectorAll('.offboarding-clearance-card')[1] as HTMLElement;
    (screenshotRequestCard.querySelector('.details-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-details-header')?.textContent).toContain('TERM-2026-005');
    (page.querySelector('.offboarding-details-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.clearance-detail-toolbar')?.textContent).toContain('3 of 5 tasks verified');
    expect(page.querySelector('.offboarding-clearance-tasks')?.textContent).toContain('أدوات السلامة وخوذة الموقع');
    const taskCheckbox = page.querySelector('.offboarding-clearance-tasks input[type="checkbox"]') as HTMLInputElement;
    taskCheckbox.checked = false;
    taskCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(component.offboardingClearancePercent).toBe(40);
    expect((page.querySelectorAll('.offboarding-clearance-card')[1] as HTMLElement).textContent).toContain('2 / 5 Completed');

    taskCheckbox.checked = true;
    taskCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(component.offboardingClearancePercent).toBe(60);
    expect((page.querySelectorAll('.offboarding-clearance-card')[1] as HTMLElement).textContent).toContain('3 / 5 Completed');

    (page.querySelector('.offboarding-details-tabs button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const settlement = page.querySelector('.settlement-breakdown')?.textContent ?? '';
    expect(settlement).toContain('Vacation Pay (4 days)');
    expect(settlement).toContain('6,600 SAR');
    expect(settlement).toContain('8,066 SAR');

    (page.querySelector('.offboarding-details-tabs button:nth-child(4)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const access = page.querySelector('.offboarding-detail-access')?.textContent ?? '';
    expect(access).toContain('ERP & Internal Systems Access');
    expect(access).toContain('Corporate Email Account');
    expect(access).toContain('Cloud Drive & Project Files');
    expect(page.querySelectorAll('.offboarding-detail-access article button')[0]?.textContent).toContain('Revoked (Restore)');
    expect(page.querySelectorAll('.offboarding-detail-access article button')[1]?.textContent).toContain('Active (Revoke)');

    (page.querySelector('.offboarding-details-tabs button:nth-child(5)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-detail-archive')?.textContent).toContain('Archive Termination & Employee Record');
    fixture.destroy();
  });

  it('should show archived completed request details with six completed tasks and paid settlement', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.openOffboardingRequest(component.offboardingRequestRows[0]);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.offboarding-archived-badge')?.textContent).toContain('Archived File');

    (page.querySelector('.offboarding-details-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.offboarding-clearance-tasks article.completed').length).toBe(6);
    expect(page.querySelector('.clearance-detail-toolbar')?.textContent).toContain('6 of 6 tasks verified');

    (page.querySelector('.offboarding-details-tabs button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const settlement = page.querySelector('.offboarding-detail-settlement') as HTMLElement;
    expect(settlement.textContent).toContain('Vacation Pay (12 days)');
    expect(settlement.textContent).toContain('9,000 SAR');
    expect(settlement.textContent).toContain('1,500 SAR');
    expect(settlement.textContent).toContain('Net Total Settlement');
    expect(settlement.textContent).toContain('45,200 SAR');
    expect(settlement.textContent).toContain('Paid on: 2026-05-15');
    expect(settlement.querySelector('input[type="date"]')).toBeNull();

    (page.querySelector('.offboarding-details-tabs button:nth-child(4)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-detail-access')?.textContent).toContain('Email closed & archived');
    expect(page.querySelector('.offboarding-detail-access')?.textContent).toContain('Files access revoked');
    let emailToggle = page.querySelectorAll('.offboarding-detail-access article button')[1] as HTMLButtonElement;
    expect(emailToggle.textContent).toContain('Revoked (Restore)');
    emailToggle.click();
    fixture.detectChanges();
    expect(component.offboardingAccessRows.find((row) => row.requestNo === 'TERM-2026-001')?.email).toBe('Active');
    emailToggle = page.querySelectorAll('.offboarding-detail-access article button')[1] as HTMLButtonElement;
    expect(emailToggle.textContent).toContain('Active (Revoke)');
    emailToggle.click();
    fixture.detectChanges();
    expect(component.offboardingAccessRows.find((row) => row.requestNo === 'TERM-2026-001')?.email).toBe('Revoked');

    (page.querySelector('.offboarding-details-tabs button:nth-child(5)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.offboarding-archived-record')?.textContent).toContain('Archived Employee Record');
    expect(page.querySelector('.offboarding-archived-record')?.textContent).toContain('Archived on: 2026-05-16');

    component.openOffboardingRequest(component.offboardingRequestRows[1]);
    fixture.detectChanges();
    expect(component.offboardingClearanceTasks.length).toBe(5);
    expect(component.offboardingClearancePercent).toBe(100);

    component.openOffboardingRequest(component.offboardingRequestRows[3]);
    expect(component.offboardingClearanceTasks.length).toBe(6);
    expect(component.offboardingClearanceCompletedCount).toBe(3);

    component.openOffboardingRequest(component.offboardingRequestRows[7]);
    expect(component.offboardingClearanceTasks.length).toBe(4);
    expect(component.offboardingClearanceCompletedCount).toBe(0);
    fixture.destroy();
  });

  it('should create and persist access data when toggling a completed request without an access row', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    const request = component.offboardingRequestRows[1];
    component.openOffboardingRequest(request);
    const erpAccess = component.offboardingAccessServices[0];

    expect(component.offboardingAccessRows.some((row) => row.requestNo === request.requestNo)).toBeFalse();
    expect(erpAccess.active).toBeFalse();

    component.toggleOffboardingAccess(erpAccess);
    expect(component.offboardingAccessRows.find((row) => row.requestNo === request.requestNo)?.erp).toBe('Active');

    component.toggleOffboardingAccess(erpAccess);
    expect(component.offboardingAccessRows.find((row) => row.requestNo === request.requestNo)?.erp).toBe('Revoked');
    fixture.destroy();
  });

  it('should toggle access statuses, bulk revoke selected employees, and dismiss email feedback after four seconds', fakeAsync(() => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'access-control';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const row = component.offboardingAccessRows[0];
    const firstTableRow = page.querySelector('.offboarding-access-table tbody tr') as HTMLTableRowElement;
    const erpToggle = firstTableRow.querySelector('[aria-label^="Toggle ERP System access"]') as HTMLButtonElement;
    erpToggle.click();
    expect(row.erp).toBe('Revoked');
    expect(row.overall).toBe('FULLY REVOKED');

    const emailToggle = firstTableRow.querySelector('[aria-label^="Toggle Email access"]') as HTMLButtonElement;
    emailToggle.click();
    expect(row.email).toBe('Active');
    expect(row.overall).toBe('ACTIVE');
    emailToggle.click();
    expect(row.email).toBe('Revoked');

    const employeeCheckbox = firstTableRow.querySelector('input[type="checkbox"]') as HTMLInputElement;
    employeeCheckbox.click();
    fixture.detectChanges();
    const bulkRevokeButton = page.querySelector('[aria-label="Bulk revoke selected access"]') as HTMLButtonElement;
    expect(bulkRevokeButton.textContent).toContain('Bulk Revoke All (1)');
    bulkRevokeButton.click();
    fixture.detectChanges();

    expect(row.erp).toBe('Revoked');
    expect(row.email).toBe('Revoked');
    expect(row.projectFiles).toBe('Revoked');
    expect(row.overall).toBe('FULLY REVOKED');
    expect(page.querySelector('[aria-label="Bulk revoke selected access"]')).toBeNull();

    (page.querySelector('.access-confirm-email') as HTMLButtonElement).click();
    fixture.detectChanges();
    const notification = page.querySelector('.access-email-notification');
    expect(notification?.textContent).toContain('Simulated notification email sent to IT heads and department managers.');
    expect(notification?.classList.contains('access-email-notification')).toBeTrue();

    tick(3999);
    expect(component.offboardingAccessNotification).toContain('Simulated notification email sent');
    tick(1);
    fixture.detectChanges();
    expect(component.offboardingAccessNotification).toBe('');
    expect(page.querySelector('.access-email-notification')).toBeNull();
    fixture.destroy();
  }));

  it('should calculate offboarding dashboard cards from current request and settlement data', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;

    expect(component.offboardingDashboardCards.map((card) => card.total)).toEqual([10, 5, 5, 172914]);

    component.offboardingRequestRows[3].status = 'Completed';
    component.offboardingRequestRows[3].statusClass = 'complete';
    component.offboardingSettlementRows[3].status = 'Paid';

    expect(component.offboardingDashboardCards.map((card) => card.total)).toEqual([10, 4, 6, 99548]);
    expect(component.offboardingDashboardCards[3].footer).toBe('4 unpaid settlement records');
    fixture.destroy();
  });

  it('should show KSA EOSB rules, filter settlements, and export an Excel workbook', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'settlements';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(component.offboardingSettlementTotals).toEqual({ total: 741380, paid: 568466, unpaid: 172914 });

    (page.querySelector('.settlement-formula-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const formula = page.querySelector('.settlement-formula-dialog');
    expect(formula?.textContent).toContain('Articles 84, 85 & 87');
    expect(formula?.textContent).toContain('Resignation (10+ yrs): 100% Benefit.');
    (formula?.querySelector('footer button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.settlement-formula-dialog')).toBeNull();

    (page.querySelector('.table-filter-row button:nth-of-type(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.offboarding-settlement-table tbody tr').length).toBe(5);
    (page.querySelector('.table-filter-row button:first-of-type') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.offboarding-settlement-table tbody tr').length).toBe(10);

    expect(() => component.exportOffboardingSettlementsExcel()).not.toThrow();
    fixture.destroy();
  });

  it('should return from Offboarding to the HR dashboard using the HR Main control', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'offboarding';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="Back to HR dashboard"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.activeSection).toBe('dashboard');
    expect(page.querySelector('.offboarding-shell')).toBeNull();
    expect(page.textContent).toContain('Nitaqat Saudization Index');
    fixture.destroy();
  });

  it('should create a termination request from the four-step offboarding wizard', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.offboarding-main-header .offboarding-create-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('New Termination Request');
    expect(page.querySelectorAll('.offboarding-wizard-steps button').length).toBe(4);
    expect(component.offboardingWizardEmployees.length).toBe(25);
    expect(component.offboardingTerminationTypes).toEqual([
      'Resignation',
      'Company Termination',
      'End Of Contract',
      'Other {Retirement/Mutual}'
    ]);
    expect(component.offboardingWizardDraft.employeeNumber).toBe('EMP-2026-001');
    expect(component.offboardingWizardBaseSalary).toBe(65000);
    expect(component.offboardingWizardStartDate).toBe('2018-01-01');
    expect(component.offboardingWizardDraft.clearanceTasks.every((task) => task.included)).toBeTrue();

    (page.querySelector('.wizard-next-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.offboardingWizardStep).toBe(2);
    component.offboardingWizardDraft.effectiveDate = '2026-11-26';
    component.updateOffboardingWizardDates();
    component.offboardingWizardDraft.reason = 'Employee submitted a resignation.';
    (page.querySelector('.wizard-next-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.offboardingWizardStep).toBe(3);
    expect(page.querySelectorAll('.offboarding-wizard-clearance-item').length).toBe(7);
    const newRequestClearanceInputs = Array.from(page.querySelectorAll('.offboarding-wizard-clearance-item input')) as HTMLInputElement[];
    expect(newRequestClearanceInputs.every((input) => input.disabled && input.checked)).toBeTrue();

    (page.querySelector('.wizard-next-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.offboardingWizardStep).toBe(4);
    expect(component.offboardingWizardEosBenefit).toBe(238333);
    expect(component.offboardingWizardNetSettlement).toBe(303333);

    (page.querySelector('.wizard-submit-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.isOffboardingWizardOpen).toBeFalse();
    expect(component.offboardingTab).toBe('requests');
    expect(component.offboardingRequestRows.length).toBe(11);
    expect(component.offboardingRequestRows[0].requestNo).toBe('TERM-2026-011');
    expect(component.offboardingRequestRows[0].clearanceTaskCount).toBe(7);
    expect(component.offboardingSettlementRows[0].netSettlement).toBe(303333);
    expect(page.textContent).toContain('TERM-2026-011 was created and submitted.');
    fixture.destroy();
  });

  it('should recalculate settlement amounts from the current employee and leave inputs', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.openOffboardingWizard();
    component.offboardingWizardDraft.eosbOverride = 123;
    component.offboardingWizardDraft.vacationDays = 30;
    component.offboardingWizardDraft.vacationPay = 0;

    component.recalculateOffboardingWizardSettlement();

    expect(component.offboardingWizardDraft.eosbOverride).toBeNull();
    expect(component.offboardingWizardDraft.vacationPay).toBe(65000);
    expect(component.offboardingWizardNetSettlement).toBe(
      component.offboardingWizardEosBenefit
      + component.offboardingWizardDraft.vacationPay
      + component.offboardingWizardDraft.outstandingSalary
      + component.offboardingWizardDraft.overtimePay
      + component.offboardingWizardDraft.otherPayments
      - component.offboardingWizardDraft.deductions
    );
    fixture.destroy();
  });

  it('should edit a draft in the same wizard and submit it without creating a duplicate', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'requests';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const draft = component.offboardingRequestRows.find((request) => request.requestNo === 'TERM-2026-008')!;
    (page.querySelector('[aria-label="Edit request TERM-2026-008"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('#offboarding-wizard-title')?.textContent).toContain('Edit Termination Request: TERM-2026-008');
    expect(component.offboardingWizardRequestNo).toBe('TERM-2026-008');
    expect(component.offboardingWizardDraft.reason).toBe(draft.reason);
    expect(component.offboardingWizardDraft.employeeNumber).toBe('EMP-2026-012');
    expect(component.selectedOffboardingWizardEmployee?.contractType).toBe('Indefinite');
    expect(component.offboardingWizardStartDate).toBe('2022-01-15');
    expect(component.offboardingWizardBaseSalary).toBe(15500);
    const employeeProfile = page.querySelector('.offboarding-selected-employee')?.textContent ?? '';
    expect(employeeProfile).toContain('م. خالد بن ناصر الدوسري');
    expect(employeeProfile).toContain('مهندس كهربائي موقع');
    expect(employeeProfile).toContain('الهندسة والتطوير');
    expect(employeeProfile).toContain('Permanent');
    expect(employeeProfile).toContain('15,500 SAR');
    expect(employeeProfile).toContain('م. فهد بن خالد العتيبي');
    expect(component.offboardingWizardDraft.terminationType).toBe('Company Termination');
    expect(component.offboardingWizardDraft.clearanceTasks.every((task) => task.included)).toBeTrue();

    component.offboardingWizardStep = 3;
    fixture.detectChanges();
    const clearanceInputs = Array.from(page.querySelectorAll('.offboarding-wizard-clearance-item input')) as HTMLInputElement[];
    expect(clearanceInputs.length).toBe(7);
    expect(clearanceInputs.every((input) => input.disabled && input.checked)).toBeTrue();

    component.offboardingWizardDraft.employeeNumber = 'EMP-2026-012';
    component.onOffboardingWizardEmployeeChange();
    expect(component.offboardingWizardDraft.clearanceTasks.every((task) => task.included)).toBeTrue();
    component.offboardingWizardStep = 4;
    fixture.detectChanges();
    (page.querySelector('.wizard-submit-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.offboardingRequestRows.length).toBe(10);
    expect(component.offboardingRequestRows.find((request) => request.requestNo === 'TERM-2026-008')?.status).toBe('Submitted');
    expect(component.offboardingSettlementRows.filter((settlement) => settlement.requestNo === 'TERM-2026-008').length).toBe(1);
    expect(page.textContent).toContain('TERM-2026-008 was updated and submitted for approval.');
    fixture.destroy();
  });

  it('should submit draft requests for approval and allow submitted requests to be approved', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'offboarding';
    component.offboardingTab = 'requests';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="Submit request TERM-2026-008 for approval"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.offboardingRequestRows.find((request) => request.requestNo === 'TERM-2026-008')?.status).toBe('Submitted');

    (page.querySelector('[aria-label="Approve request TERM-2026-008"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const approvedRequest = component.offboardingRequestRows.find((request) => request.requestNo === 'TERM-2026-008');
    expect(approvedRequest?.status).toBe('Approved');
    expect(approvedRequest?.approvedBy).toBe('HR Administrator');
    fixture.destroy();
  });

  it('should navigate from each offboarding action card to its matching page', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'offboarding';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const destinations = [
      { card: 'Clearance Checklist', pageSelector: '.offboarding-card-list' },
      { card: 'Settlement Calculation', pageSelector: '.offboarding-settlement-panel' },
      { card: 'Access Revocation', pageSelector: '.offboarding-access-table' },
      { card: 'Employee File Archive', pageSelector: '.archive-panel' }
    ];

    for (const destination of destinations) {
      const card = Array.from(page.querySelectorAll('.mini-action-card')).find((element) =>
        element.textContent?.includes(destination.card)
      ) as HTMLButtonElement;
      card.click();
      fixture.detectChanges();

      expect(page.querySelector(destination.pageSelector)).not.toBeNull();
      expect(page.querySelector('.offboarding-action-grid')).toBeNull();
      fixture.componentInstance.offboardingTab = 'dashboard';
      fixture.detectChanges();
    }

    fixture.destroy();
  });

  it('should show and close salary revision history from the payroll master row action', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View payroll history for EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('Salary Revision History');
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('Initial Salary Setup');
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('55,250 SAR');
    expect(page.querySelectorAll('.payroll-history-entry').length).toBe(3);

    (page.querySelector('.payroll-history-footer button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.payroll-history-dialog')).toBeNull();
    fixture.destroy();
  });

  it('should show an empty state when an employee has no saved salary history', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View payroll history for EMP-2026-002"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('.payroll-history-empty')?.textContent).toContain('No salary revision history recorded');
    expect(page.querySelectorAll('.payroll-history-entry').length).toBe(0);
    fixture.destroy();
  });

  it('should open the Article 84 EOS benefit breakdown from the last payroll action', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.showPayrollTab('master');
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View salary breakdown for EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = page.querySelector('.payroll-benefit-dialog') as HTMLElement;
    expect(dialog.textContent).toContain('EOS Benefit Breakdown (Article 84)');
    expect(dialog.textContent).toContain('EOS Calculation Monthly Salary');
    expect(dialog.textContent).toContain('99,250 ر.س');
    expect(dialog.textContent).toContain('2018-01-01');
    expect(dialog.textContent).not.toContain('A valid end-of-service start date is required');
    expect(dialog.textContent).toContain('First 5 Years Tier');
    expect(dialog.textContent).toContain('Subsequent Years Tier');
    expect(dialog.textContent).toContain('Total Accrued Benefit');

    (dialog.querySelector('.payroll-history-footer button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.payroll-benefit-dialog')).toBeNull();
    fixture.destroy();
  });

  it('should show the employee directory with ten employees per page', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Human Resources & Employee Affairs');
    expect(page.textContent).toContain('All Departments');
    expect(page.textContent).toContain('Showing 1 to 10 of 25 employees');
    expect(page.textContent).toContain('EMP-2026-007');
    expect(page.querySelectorAll('.employee-table tbody tr').length).toBe(10);
  });

  it('should filter employees by status and paginate the results', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();

    const statusFilter = fixture.nativeElement.querySelector('[aria-label="Filter by employment status"]') as HTMLSelectElement;
    statusFilter.value = 'Terminated';
    statusFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Showing 1 to 5 of 5 employees');
    expect(page.querySelectorAll('.employee-table tbody tr').length).toBe(5);
    expect(page.textContent).toContain('Ali El-Sayed Hassan');
  });

  it('should show the directory filter choices and filter by nationality category', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const departmentFilter = page.querySelector('[aria-label="Filter by department"]') as HTMLSelectElement;
    const projectFilter = page.querySelector('[aria-label="Filter by project"]') as HTMLSelectElement;
    const statusFilter = page.querySelector('[aria-label="Filter by employment status"]') as HTMLSelectElement;
    const nationalityFilter = page.querySelector('[aria-label="Filter by nationality"]') as HTMLSelectElement;
    const contractTypeFilter = page.querySelector('[aria-label="Filter by contract type"]') as HTMLSelectElement;

    expect(Array.from(departmentFilter.options).map((option) => option.text)).toEqual([
      'All Departments',
      'Engineering & Development',
      'Projects & Operations',
      'Finance & Accounting',
      'Human Resources',
      'Procurement & Supply Chain',
      'Operations & Maintenance',
      'Sales & Business Development'
    ]);
    expect(Array.from(projectFilter.options).map((option) => option.text)).toEqual([
      'All Projects & HQ',
      'Central HQ',
      'أبراج العمر السكنية الفاخرة (PRJ-101)',
      'توسعة محطة التحلية بالخبر (PRJ-102)',
      'مجمع مكاتب الوسيل الإدارية (PRJ-103)',
      'مستشفى شرق جدة التخصصي (PRJ-104)',
      'طريق الوسيل السريع الساحلي (PRJ-105)'
    ]);
    expect(Array.from(statusFilter.options).map((option) => option.text)).toEqual([
      'All Statuses',
      'Active',
      'On Leave',
      'Suspended',
      'Terminated'
    ]);
    expect(Array.from(nationalityFilter.options).map((option) => option.text)).toEqual([
      'All Nationalities',
      'Saudi National',
      'Expatriates'
    ]);
    expect(Array.from(contractTypeFilter.options).map((option) => option.text)).toEqual([
      'All Contract Types',
      'Permanent',
      'Fixed-term',
      'Part-time'
    ]);

    nationalityFilter.value = 'expatriate';
    nationalityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(nationalityFilter.value).toBe('expatriate');
    expect(component.filteredEmployees.length).toBeGreaterThan(0);
    expect(component.filteredEmployees.every((employee) => employee.nationality !== 'Saudi Arabia')).toBeTrue();
  });

  it('should apply department, project, status, and contract filters to employee data', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const applyFilter = (selector: string, value: string): void => {
      const filter = page.querySelector(selector) as HTMLSelectElement;
      filter.value = value;
      filter.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      expect(filter.value).toBe(value);
      expect(component.filteredEmployees.length).toBeGreaterThan(0);
    };

    applyFilter('[aria-label="Filter by department"]', 'الهندسة والتطوير');
    expect(component.filteredEmployees.every((employee) => employee.department === 'الهندسة والتطوير')).toBeTrue();
    applyFilter('[aria-label="Filter by department"]', '');

    applyFilter('[aria-label="Filter by project"]', 'أبراج العمر السكنية الفاخرة');
    expect(component.filteredEmployees.every((employee) => employee.project === 'أبراج العمر السكنية الفاخرة')).toBeTrue();
    applyFilter('[aria-label="Filter by project"]', '');

    applyFilter('[aria-label="Filter by employment status"]', 'Terminated');
    expect(component.filteredEmployees.every((employee) => employee.status === 'Terminated')).toBeTrue();
    applyFilter('[aria-label="Filter by employment status"]', '');

    applyFilter('[aria-label="Filter by contract type"]', 'Indefinite');
    expect(component.filteredEmployees.every((employee) => employee.contractType === 'Indefinite')).toBeTrue();
    fixture.destroy();
  });

  it('should support filtering Suspended and Part-time employees', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    component.employees.push({
      ...component.employees[0],
      number: 'EMP-TEST-001',
      status: 'Suspended',
      contractType: 'Part-time'
    });
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const statusFilter = page.querySelector('[aria-label="Filter by employment status"]') as HTMLSelectElement;
    statusFilter.value = 'Suspended';
    statusFilter.dispatchEvent(new Event('change'));
    const contractTypeFilter = page.querySelector('[aria-label="Filter by contract type"]') as HTMLSelectElement;
    contractTypeFilter.value = 'Part-time';
    contractTypeFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.filteredEmployees.map((employee) => employee.number)).toEqual(['EMP-TEST-001']);
    fixture.destroy();
  });

  it('should clear directory filters when navigating away and returning', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    component.searchTerm = 'Noura';
    component.departmentFilter = 'الهندسة والتطوير';
    component.projectFilter = 'أبراج العمر السكنية الفاخرة';
    component.statusFilter = 'Active';
    component.nationalityFilter = 'saudi';
    component.contractTypeFilter = 'Fixed-term';
    component.currentPage = 2;

    component.activeSection = 'payroll-runs';

    expect(component.searchTerm).toBe('');
    expect(component.departmentFilter).toBe('');
    expect(component.projectFilter).toBe('');
    expect(component.statusFilter).toBe('');
    expect(component.nationalityFilter).toBe('');
    expect(component.contractTypeFilter).toBe('');
    expect(component.currentPage).toBe(1);

    component.activeSection = 'directory';
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect((page.querySelector('[aria-label="Filter by department"]') as HTMLSelectElement).value).toBe('');
    expect((page.querySelector('[aria-label="Filter by project"]') as HTMLSelectElement).value).toBe('');
    expect((page.querySelector('[aria-label="Filter by employment status"]') as HTMLSelectElement).value).toBe('');
    expect((page.querySelector('[aria-label="Filter by nationality"]') as HTMLSelectElement).value).toBe('');
    expect((page.querySelector('[aria-label="Filter by contract type"]') as HTMLSelectElement).value).toBe('');
    expect((page.querySelector('[aria-label="Search employees"]') as HTMLInputElement).value).toBe('');
    fixture.destroy();
  });

  it('should switch between the directory and dashboard', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const directoryButton = fixture.nativeElement.querySelector('.hr-navigation button:nth-child(1)') as HTMLButtonElement;
    directoryButton.click();
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Nitaqat Saudization Index');
    expect(page.querySelectorAll('.stat-card').length).toBe(5);

    const viewDirectoryButton = page.querySelector('.directory-link') as HTMLButtonElement;
    viewDirectoryButton.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Showing 1 to 10 of 25 employees');
  });

  it('should navigate the HR quick actions to their matching pages', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'dashboard';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.recruitment-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeSection).toBe('recruitment');
    expect(component.activeRecruitmentTab).toBe('requisitions');
    expect(page.textContent).toContain('Job Requisitions Management');

    component.activeSection = 'dashboard';
    fixture.detectChanges();
    (page.querySelector('.onboarding-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeSection).toBe('onboarding');
    expect(page.textContent).toContain('New Hire Onboarding Tracker');

    component.activeSection = 'dashboard';
    fixture.detectChanges();
    (page.querySelector('.offboarding-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeSection).toBe('offboarding');
    expect(component.offboardingTab).toBe('dashboard');
    expect(page.textContent).toContain('Offboarding & Clearance Management');
    fixture.destroy();
  });

  it('should create an employee from the four-section registration form', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.add-employee-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('[role="dialog"]')).toBeTruthy();
    expect(page.querySelectorAll('.employee-form-tabs button').length).toBe(4);
    expect(component.activeNewEmployeeTab).toBe('personal');
    expect((page.querySelector('[name="arabicFirstName"]') as HTMLInputElement).placeholder).toBe('سليمان');
    expect(component.newEmployeeForm.dateOfBirth).toBe('1990-01-01');
    expect(component.newEmployeeForm.idExpiryDate).toBe('2030-01-01');
    expect(component.newEmployeeForm.contractStartDate).toBe('2026-08-17');
    expect(component.newEmployeeGrossSalary).toBe(14000);
    expect(component.newEmployeeForm.policyNumber).toBe('POL-2026-001');
    const formTabs = page.querySelectorAll('.employee-form-tabs button');
    (formTabs[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeNewEmployeeTab).toBe('employment');
    expect(page.textContent).toContain('Job Title & Department');
    (formTabs[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeNewEmployeeTab).toBe('salary');
    expect(page.textContent).toContain('Salary & Allowances Structure');
    (formTabs[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeNewEmployeeTab).toBe('medical');
    expect(page.textContent).toContain('Medical Insurance Policy Details');
    (formTabs[0] as HTMLButtonElement).click();
    fixture.detectChanges();

    component.newEmployeeForm.arabicFirstName = 'أحمد';
    component.newEmployeeForm.arabicLastName = 'التميمي';
    component.newEmployeeForm.englishFirstName = 'Ahmed';
    component.newEmployeeForm.englishLastName = 'Al-Tamimi';
    component.newEmployeeForm.nationalId = '1234567890';
    component.newEmployeeForm.idExpiryDate = '2030-01-01';
    component.newEmployeeForm.workEmail = 'ahmed@example.sa';
    component.newEmployeeForm.mobileNumber = '+966500000000';
    component.newEmployeeForm.jobTitle = 'Project Engineer';
    component.newEmployeeForm.baseSalary = 12000;
    component.newEmployeeForm.housingAllowance = 3000;
    fixture.detectChanges();

    expect(component.newEmployeeGrossSalary).toBe(16500);
    component.saveNewEmployee();
    fixture.detectChanges();

    expect(component.employees.length).toBe(26);
    expect(component.activeSection).toBe('directory');
    expect(component.employees[25].number).toBe(`EMP-${new Date().getFullYear()}-026`);
    expect(component.payrollRecords[25].baseSalary).toBe(12000);
    expect(component.payrollRecords[25].allowances).toBe(4500);
    expect(component.currentPage).toBe(3);
    expect(page.textContent).toContain('Ahmed Al-Tamimi');
    expect(page.textContent).toContain('was added to the employee directory');

    component.activeSection = 'dashboard';
    fixture.detectChanges();
    expect(page.querySelector('.total-card .stat-value')?.textContent?.trim()).toBe('26');

    component.openEmployeeProfile(component.employees[25]);
    fixture.detectChanges();
    expect(component.employeeProfile.nationalIdExpiry).toBe('2030-01-01');
    fixture.destroy();
  });

  it('should reuse the employee form to edit the selected directory record', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const attachmentsBeforeEdit = component.employees[1].attachments;
    const editButton = page.querySelector('[aria-label="Edit employee EMP-2026-002"]') as HTMLButtonElement;
    editButton.click();
    fixture.detectChanges();

    expect(page.querySelector('[role="dialog"]')).toBeTruthy();
    expect(page.textContent).toContain('Edit Employee: Eng. Fahad Khalid Al-Otaibi');
    expect(page.textContent).toContain('Complete Saudi HR compliant record input');
    expect(component.editingEmployeeNumber).toBe('EMP-2026-002');
    expect(component.newEmployeeForm.englishFirstName).toBe('Eng.');
    expect(component.newEmployeeForm.englishLastName).toBe('Fahad Khalid Al-Otaibi');
    expect(component.newEmployeeForm.mobileNumber).toBe(component.employees[1].phone);
    expect(component.newEmployeeForm.nationalId).toBe('');
    expect(component.newEmployeeForm.gender).toBe('');
    expect(component.newEmployeeForm.jobTitle).toBe('مدير مشروع الموقع');
    expect(component.newEmployeeForm.department).toBe('إدارة المشاريع والعمليات');
    expect(component.newEmployeeForm.project).toBe('أبراج العمر السكنية الفاخرة');
    expect(component.newEmployeeForm.directManager).toBe('سليمان بن عبدالمجيد الراجحي');
    expect(component.newEmployeeForm.status).toBe('Active');
    expect(component.newEmployeeForm.contractType).toBe('Fixed-term');
    expect(component.employees[1].attachments).toBe(attachmentsBeforeEdit);

    component.showNewEmployeeTab('employment');
    component.newEmployeeForm.jobTitle = 'مدير مشروع أول';
    component.saveNewEmployee();
    fixture.detectChanges();

    expect(component.employees.length).toBe(25);
    expect(component.employees[1].jobTitle).toBe('مدير مشروع أول');
    expect(component.employees[1].project).toBe('أبراج العمر السكنية الفاخرة');
    expect(component.employeeActionMessage).toContain('was updated');
    expect(component.isNewEmployeeModalOpen).toBeFalse();
    fixture.destroy();
  });

  it('should open the full employee editor from a profile and return to the updated profile after saving', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View employee EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.profile-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Edit Employee: Sulaiman Abdulmajeed Al-Rajhi');
    expect(page.querySelector('.employee-form-tabs')?.textContent).toContain('Personal & ID');
    expect(page.querySelector('.employee-form-tabs')?.textContent).toContain('Employment & Contract');
    expect(page.querySelector('.employee-form-tabs')?.textContent).toContain('Salary & Bank');
    expect(page.querySelector('.employee-form-tabs')?.textContent).toContain('Medical Insurance');
    expect(component.newEmployeeForm.englishFirstName).toBe('Sulaiman');
    expect(component.newEmployeeForm.englishLastName).toBe('Abdulmajeed Al-Rajhi');

    component.showNewEmployeeTab('employment');
    component.newEmployeeForm.jobTitle = 'Senior Civil Engineer';
    component.saveNewEmployee();
    fixture.detectChanges();

    expect(component.activeSection).toBe('employee-profile');
    expect(component.profileEmployee.jobTitle).toBe('Senior Civil Engineer');
    expect(page.querySelector('.employee-form-dialog')).toBeNull();
    fixture.destroy();
  });

  it('should open the directory attachment archive and add a document', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const attachmentButton = page.querySelector(
      '[aria-label="Open attachments for employee EMP-2026-001"]'
    ) as HTMLButtonElement;
    attachmentButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('[aria-labelledby="directory-attachments-title"]')).toBeTruthy();
    expect(page.textContent).toContain('Attachments: Sulaiman Abdulmajeed Al-Rajhi');
    expect(page.textContent).toContain('عقد_التوظيف_التنفيذي.pdf');
    expect(page.textContent).toContain('الهوية_الوطنية_الراجحي.jpg');
    expect(page.textContent).toContain('جواز_السفر.pdf');

    const category = page.querySelector('[name="directoryAttachmentCategory"]') as HTMLSelectElement;
    category.value = 'Passport';
    category.dispatchEvent(new Event('change', { bubbles: true }));
    const fileName = page.querySelector('[name="directoryAttachmentFileName"]') as HTMLInputElement;
    fileName.value = 'Passport_Renewal.pdf';
    fileName.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (page.querySelector('.directory-attachment-upload button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.directoryAttachmentDocuments.length).toBe(4);
    expect(component.directoryAttachmentDocuments[3].type).toBe('Passport');
    expect(page.textContent).toContain('Passport_Renewal.pdf');
    expect(component.employees[0].attachments).toBe(4);
    fixture.destroy();
  });

  it('should keep the employee form open and request a valid work email', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.openNewEmployeeForm();
    component.newEmployeeForm.arabicFirstName = 'سارة';
    component.newEmployeeForm.arabicLastName = 'أحمد';
    component.newEmployeeForm.englishFirstName = 'Sarah';
    component.newEmployeeForm.englishLastName = 'Ahmed';
    component.newEmployeeForm.workEmail = 'not-an-email';
    component.newEmployeeForm.mobileNumber = '+966500000000';
    component.newEmployeeForm.jobTitle = 'Analyst';

    component.saveNewEmployee();

    expect(component.isNewEmployeeModalOpen).toBeTrue();
    expect(component.activeNewEmployeeTab).toBe('personal');
    expect(component.newEmployeeFormMessage).toBe('Enter a valid work email address.');
    expect(component.employees.length).toBe(25);
    fixture.destroy();
  });

  it('should open the HR dashboard first and keep payroll available from its menu', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.activeSection).toBe('dashboard');
    expect(page.textContent).toContain('Nitaqat Saudization Index');

    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    expect(page.textContent).toContain('run-2026-06');

    fixture.componentInstance.resetToFirstPage();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSection).toBe('dashboard');
    expect(page.textContent).toContain('Nitaqat Saudization Index');
    expect(page.querySelector('.payroll-runs-table')).toBeNull();
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('run-2025-07');
    expect(page.querySelectorAll('.payroll-runs-table tbody tr').length).toBe(12);
  });

  it('should open payroll run details from the eye action and show the three detail views', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-runs-table tbody button[aria-label^="View payroll run"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Payroll Run Details');
    expect(page.textContent).toContain('run-2026-06');
    expect(page.querySelectorAll('.payroll-detail-table tbody tr').length).toBe(25);
    expect(page.textContent).toContain(fixture.componentInstance.formatPayrollSar(859342));

    (page.querySelector('.payroll-run-detail-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Balanced Entry');
    expect(page.querySelectorAll('.payroll-journal-table tbody tr').length).toBe(8);
    expect(fixture.componentInstance.payrollRunDebitTotal).toBe(fixture.componentInstance.payrollRunCreditTotal);

    (page.querySelector('.payroll-run-detail-tabs button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.payroll-allocation-card').length).toBe(6);
    expect(fixture.componentInstance.payrollRunCostAllocations.reduce((total, allocation) => total + allocation.employerCost, 0)).toBe(918286);

    (page.querySelector('.payroll-detail-back') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    fixture.destroy();
  });

  it('should open the same payroll register and WPS previews from the run list', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();

    (page.querySelector('[aria-label^="Preview payroll register for"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Official Payroll Register');
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    expect(page.textContent).not.toContain('Payroll Run Details');
    expect(fixture.componentInstance.selectedPayrollRun).toBeNull();
    (page.querySelector('.payroll-register-close-icon') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    expect(fixture.componentInstance.selectedPayrollRun).toBeNull();

    (page.querySelector('[aria-label^="Preview WPS export for"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('WPS Wage Protection Export');
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    expect(page.textContent).not.toContain('Payroll Run Details');
    expect(fixture.componentInstance.selectedPayrollRun).toBeNull();
    (page.querySelector('.wps-export-footer .wps-export-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Runs History');
    expect(fixture.componentInstance.selectedPayrollRun).toBeNull();
    fixture.destroy();
  });

  it('should run the five-step payroll processing wizard and post a balanced run', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.start-processing-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payroll Run Wizard');
    expect((page.querySelector('[aria-label="Pay month"]') as HTMLSelectElement).value).toBe('7');
    expect(page.textContent).toContain('From 2026-7-01 to end of month.');

    (page.querySelector('.payroll-wizard-next') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Step 2: Validate Master Data');
    expect(page.textContent).toContain('25 / 25');
    expect(fixture.componentInstance.payrollWizardGosiRegisteredCount).toBe(16);

    (page.querySelector('.payroll-wizard-next') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.payroll-wizard-calculation-table tbody tr').length).toBe(25);
    expect(page.textContent).toContain('249,250');
    expect(page.textContent).toContain('150,000');
    expect(fixture.componentInstance.payrollWizardNetTotal).toBe(788410);

    (page.querySelector('.payroll-wizard-edit-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const overtimeInput = page.querySelector('[aria-label="Overtime for EMP-2026-001"]') as HTMLInputElement;
    overtimeInput.value = '100';
    overtimeInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.payrollWizardEntries[0].netPay).toBe(243900);

    (page.querySelector('.payroll-wizard-next') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.payrollWizardJournalDebitTotal).toBe(918386);
    expect(fixture.componentInstance.payrollWizardJournalCreditTotal).toBe(918386);

    (page.querySelector('.payroll-wizard-next') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Ready to Process Payroll');
    expect(page.textContent).toContain('788,510');
    (page.querySelector('.payroll-wizard-approve') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.payrollRuns[0].runId).toBe('run-2026-07');
    expect(fixture.componentInstance.payrollRuns[0].status).toBe('Posted');
    expect(fixture.componentInstance.payrollRuns[0].glStatus).toBe('Sent to GL');
    expect(page.textContent).toContain('posted to the general ledger');
    fixture.destroy();
  });

  it('should add saved payroll calculations to the run list as Completed without posting to GL', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.start-processing-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    for (let step = 0; step < 4; step += 1) {
      (page.querySelector('.payroll-wizard-next') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    (page.querySelector('.payroll-wizard-save-draft') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.payrollRuns[0].status).toBe('Completed');
    expect(fixture.componentInstance.payrollRuns[0].glStatus).toBe('Draft GL');
    expect(fixture.componentInstance.payrollProcessingDrafts.length).toBe(1);
    expect(fixture.componentInstance.isPayrollProcessingWizardOpen).toBeFalse();
    expect(page.querySelector('.payroll-processing-wizard')).toBeNull();
    const firstRun = page.querySelector('.payroll-runs-table tbody tr') as HTMLElement;
    expect(firstRun.textContent).toContain('Completed');
    expect(firstRun.querySelector('.completed-badge')).not.toBeNull();
    expect(firstRun.querySelector('.payroll-run-gl-status')).toBeNull();
    fixture.destroy();
  });

  it('should open the same payroll wizard from New Payroll Run', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.new-payroll-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Monthly Payroll Run Wizard');
    expect(page.textContent).toContain('Step 1: Select Pay Period');
    expect(fixture.componentInstance.isPayrollProcessingWizardOpen).toBeTrue();
    fixture.destroy();
  });

  it('should show the payroll readiness checklist and open a new run after confirmation', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.readiness-action') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Payroll Readiness Verification Checklist');
    expect(page.querySelectorAll('.payroll-readiness-check').length).toBe(6);
    expect(page.textContent).toContain('5 Ready');
    expect(page.textContent).toContain('1 Warnings');
    expect(fixture.componentInstance.isPayrollReadinessModalOpen).toBeTrue();

    (page.querySelector('.readiness-confirm-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.isPayrollReadinessModalOpen).toBeFalse();
    expect(fixture.componentInstance.isPayrollProcessingWizardOpen).toBeTrue();
    expect(page.textContent).toContain('Monthly Payroll Run Wizard');
    fixture.destroy();
  });

  it('should save attendance and overtime adjustments for the selected employee', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.setup-actions button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const overtimeInput = page.querySelector('[aria-label="Overtime hours"]') as HTMLInputElement;
    overtimeInput.value = '8';
    overtimeInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (page.querySelector('.payroll-master-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.payrollAttendanceAdjustments[0].employeeId).toBe('EMP-2026-001');
    expect(fixture.componentInstance.payrollAttendanceAdjustments[0].overtimeHours).toBe(8);
    expect(fixture.componentInstance.isPayrollAttendanceModalOpen).toBeFalse();
    fixture.destroy();
  });

  it('should add pending bonuses and show them in the recorded bonus list', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.setup-actions button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const titleInput = page.querySelector('[aria-label="Bonus title"]') as HTMLInputElement;
    titleInput.value = 'Quarterly delivery award';
    titleInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (page.querySelector('.bonus-add-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.payrollBonuses.length).toBe(17);
    expect(fixture.componentInstance.payrollBonuses[0].title).toBe('Quarterly delivery award');
    expect(fixture.componentInstance.payrollBonuses[0].status).toBe('Pending');
    expect(page.textContent).toContain('Recorded Bonuses (17)');
    fixture.destroy();
  });

  it('should calculate and save unpaid leave deductions', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.setup-actions button:nth-child(4)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const daysInput = page.querySelector('[aria-label="Number of unpaid leave days"]') as HTMLInputElement;
    daysInput.value = '2';
    daysInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.unpaidLeaveDeduction).toBe(4333);
    (page.querySelector('.unpaid-leave-add-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.payrollUnpaidLeaves.length).toBe(4);
    expect(fixture.componentInstance.payrollUnpaidLeaves[0].days).toBe(2);
    expect(fixture.componentInstance.payrollUnpaidLeaves[0].deduction).toBe(4333);
    expect(fixture.componentInstance.isPayrollUnpaidLeaveModalOpen).toBeTrue();
    expect(page.querySelector('.unpaid-leave-dialog')).not.toBeNull();
    expect(page.textContent).toContain('Recorded Unpaid Leaves (4)');
    fixture.destroy();
  });

  it('should offer only Saudi Nationals and Expat Employees in payroll master nationality filter', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const nationalityFilter = page.querySelector('[aria-label="Payroll nationality filter"]') as HTMLSelectElement;
    expect(Array.from(nationalityFilter.options).map((option) => option.text)).toEqual([
      'All Nationalities',
      'Saudi Nationals',
      'Expat Employees'
    ]);

    nationalityFilter.value = 'expat';
    nationalityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredPayrollRecords.length).toBeGreaterThan(0);
    expect(fixture.componentInstance.filteredPayrollRecords.every((employee) => employee.nationality !== 'Saudi Arabia')).toBeTrue();

    nationalityFilter.value = 'saudi';
    nationalityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredPayrollRecords.length).toBeGreaterThan(0);
    expect(fixture.componentInstance.filteredPayrollRecords.every((employee) => employee.nationality === 'Saudi Arabia')).toBeTrue();
    fixture.destroy();
  });

  it('should edit payroll master data in the five-tab employee editor and save changes', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-master';
    fixture.componentInstance.activePayrollTab = 'master';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="Edit payroll data for EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.textContent).toContain('Edit Employee Payroll Master Data');
    expect(page.querySelectorAll('.payroll-master-editor-tabs button').length).toBe(5);
    expect((page.querySelector('[aria-label="Base salary"]') as HTMLInputElement).value).toBe('65000');
    expect((page.querySelector('[aria-label="Housing allowance"]') as HTMLInputElement).value).toBe('16250');
    expect((page.querySelector('[aria-label="Transport allowance"]') as HTMLInputElement).value).toBe('5000');
    expect(fixture.componentInstance.payrollMasterEditorGrossSalary).toBe(99250);

    (page.querySelector('.payroll-master-editor-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.textContent).toContain('Fixed Recurring Deductions');
    expect(fixture.componentInstance.payrollMasterEditorTotalDeductions).toBe(500);
    (page.querySelector('.payroll-master-editor-tabs button:nth-child(4)') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((page.querySelector('[aria-label="GOSI number"]') as HTMLInputElement).value).toBe('3094829101');
    expect(fixture.componentInstance.payrollMasterEmployeeGosiShare).toBe(4950);
    (page.querySelector('.payroll-master-editor-tabs button:first-child') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const baseSalaryInput = page.querySelector('[aria-label="Base salary"]') as HTMLInputElement;
    baseSalaryInput.value = '75000';
    baseSalaryInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (page.querySelector('.payroll-editor-save') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.isPayrollMasterEditorOpen).toBeFalse();
    expect(fixture.componentInstance.payrollRecords.find((record) => record.number === 'EMP-2026-001')?.baseSalary).toBe(75000);
    fixture.destroy();
  });

  it('should show the selected employee payroll values in the payslip preview', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-runs-table tbody button[aria-label^="View payroll run"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-payslip-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Employee Payslip');
    expect(page.textContent).toContain('سليمان بن عبدالمجيد الراجحي');
    expect(page.textContent).toContain('EMP-2026-001');
    expect(page.textContent).toContain('13,000');
    expect(page.textContent).toContain('150,000');
    expect(page.textContent).toContain('249,250 SAR');
    expect(page.textContent).toContain('4,950');
    expect(page.textContent).toContain('243,800');

    const employeeSelect = page.querySelector('[aria-label="Select payslip employee"]') as HTMLSelectElement;
    employeeSelect.value = 'EMP-2026-002';
    employeeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('EMP-2026-002');
    expect(page.textContent).toContain('33,250');
    expect(fixture.componentInstance.selectedPayrollEmployeePayslip?.netPay).toBe(33250);

    (page.querySelector('.payroll-employee-payslip-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).not.toContain('Employee Payslip');
    fixture.destroy();
  });

  it('should preview and download the June WPS export records in raw-file format', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-runs-table tbody button[aria-label^="View payroll run"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-detail-export') as HTMLButtonElement).click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const lines = component.wpsExportRawFile.split('\r\n');
    expect(page.textContent).toContain('WPS Wage Protection Export');
    expect(page.querySelectorAll('.wps-export-table-scroll tbody tr').length).toBe(25);
    expect(component.wpsExportNetTotal).toBe(788410);
    expect(component.wpsExportRecords.reduce((sum, record) => sum + record.basic + record.housing + record.otherEarnings, 0)).toBe(859342);
    expect(component.wpsExportRecords.reduce((sum, record) => sum + record.deductions, 0)).toBe(70932);
    expect(lines.length).toBe(26);
    expect(lines[0]).toBe('HDR,7001928301,RIBL,202606,25,788410,SAR,2026-06-30');
    expect(lines[1]).toBe('EDR,EMP-2026-001,1010029302,SA0380000000123456789001,RJHI,65000,16250,168000,5450,243800,SALARY');
    expect(lines[25]).toBe('EDR,EMP-2026-030,1010029304,SA8810000000556677889930,RJHI,16500,4125,14047,4169,30503,SALARY');

    (page.querySelector('.wps-export-footer .wps-export-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).not.toContain('WPS Wage Protection Export');
    fixture.destroy();
  });

  it('should open the June payroll register with reconciled totals', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-runs-table tbody button[aria-label^="View payroll run"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.payroll-detail-print') as HTMLButtonElement).click();
    fixture.detectChanges();

    const totals = fixture.componentInstance.payrollRegisterTotals;
    expect(page.textContent).toContain('Official Payroll Register');
    expect(page.querySelectorAll('.payroll-register-table tbody tr').length).toBe(25);
    expect(totals).toEqual({
      basic: 393500,
      housing: 98375,
      transport: 37800,
      overtime: 290167,
      gross: 859342,
      gosi: 38433,
      deductions: 32499,
      netPay: 788410,
      ibanCount: 25
    });

    (page.querySelector('.payroll-register-close-icon') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).not.toContain('Official Payroll Register');
    fixture.destroy();
  });

  it('should show and filter the payroll master register', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const masterTab = page.querySelector('.payroll-navigation button:nth-child(2)') as HTMLButtonElement;
    masterTab.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Employee Payroll Master Register');
    expect(page.textContent).toContain('EMP-2026-001');
    expect(page.querySelectorAll('.payroll-master-table tbody tr').length).toBe(10);

    const gosiFilter = page.querySelector('[aria-label="GOSI status filter"]') as HTMLSelectElement;
    gosiFilter.value = 'hazard';
    gosiFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(page.textContent).toContain('Hazard Only');
    expect(page.textContent).toContain('of (11) employees');
    expect(page.querySelectorAll('.payroll-master-table tbody tr').length).toBe(10);
  });

  it('should show payroll analytics and the filtered report generator', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const analyticsTab = page.querySelector('.payroll-navigation button:nth-child(3)') as HTMLButtonElement;
    analyticsTab.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Payroll Reporting & Analytics Suite');
    expect(page.querySelectorAll('.analytics-kpi-card').length).toBe(4);
    expect(page.querySelectorAll('.analytics-chart-card').length).toBe(4);

    const reportTab = page.querySelector('.analytics-view-tabs button:nth-child(2)') as HTMLButtonElement;
    reportTab.click();
    fixture.detectChanges();

    const reportType = page.querySelector('.report-parameter-grid select') as HTMLSelectElement;
    expect(Array.from(reportType.options).map((option) => option.text)).toEqual([
      'Monthly Payroll Summary',
      'Yearly Payroll Summary',
      'Employee Cost Report',
      'Deductions Report',
      'GOSI Contributions Report',
      'End of Service Accrual Report'
    ]);
    expect(page.textContent).toContain('Monthly Payroll Report - 6/2026');
    expect(page.textContent).toContain('Extracted Records: 25 employees');
    expect(page.querySelectorAll('.generated-report-table tbody tr').length).toBe(25);
    expect(page.querySelector('.generated-report-table tbody .report-index')?.textContent?.trim()).toBe('1');
    expect(page.querySelector('.generated-report-table tbody tr')?.textContent).toContain('65,000 ر.س');

    const employeeFilter = page.querySelector('[aria-label="Employee Filter"]') as HTMLSelectElement;
    employeeFilter.value = 'EMP-2026-001';
    employeeFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('Extracted Records: 1 employees');
    expect(page.querySelectorAll('.generated-report-table tbody tr').length).toBe(1);

    reportType.value = 'yearly';
    reportType.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('Yearly Payroll Report - 2026');
  });

  it('should show hover details on all payroll analytics charts', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.payroll-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();

    const januaryGrossPoint = page.querySelectorAll('.trend-gross-points .trend-point')[6] as SVGCircleElement;
    januaryGrossPoint.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(page.querySelector('.trend-chart-tooltip')?.textContent).toContain('1/2026');
    expect(page.querySelector('.trend-chart-tooltip')?.textContent).toContain('918,930 ر.س');
    expect(page.querySelector('.trend-chart-tooltip')?.textContent).toContain('859,986 ر.س');
    expect(page.querySelector('.trend-chart-tooltip')?.textContent).toContain('789,054 ر.س');

    (page.querySelector('.department-chart-item') as HTMLElement).dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(page.querySelector('.column-chart:not(.project-chart) .bar-chart-tooltip strong')?.textContent).toContain('الموارد البشرية');
    expect(page.querySelector('.column-chart:not(.project-chart) .bar-chart-tooltip')?.textContent).toContain('Cost: 420,000 ر.س');

    (page.querySelector('.project-chart-item') as HTMLElement).dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(page.querySelector('.project-chart .bar-chart-tooltip strong')?.textContent).toContain('الإدارة العامة المركزية');
    expect(page.querySelector('.project-chart .bar-chart-tooltip')?.textContent).toContain('Cost: 600,302 ر.س');

    (page.querySelector('.salary-bar-row') as HTMLElement).dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(page.querySelector('.salary-chart-tooltip')?.textContent).toContain('Average: 85,000 ر.س');
    fixture.destroy();
  });

  it('should display and navigate the employee self-service pages', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'self-service';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Employee Self-Service Portal');
    expect(page.textContent).toContain('Latest Verified Payslip');
    expect(page.textContent).toContain(fixture.componentInstance.formatRiyals(243800));

    (page.querySelector('.latest-payslip-panel header button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('Employee Payslip');
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('249,250 SAR');
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('243,800');
    (page.querySelector('.payroll-employee-payslip-close') as HTMLButtonElement).click();
    fixture.detectChanges();

    const payslipsTab = page.querySelector('.self-service-navigation button:nth-child(2)') as HTMLButtonElement;
    payslipsTab.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Monthly Payslips Archive');
    expect(page.querySelectorAll('.payslip-history-table tbody tr').length).toBe(12);
    expect(page.querySelector('.self-service-ytd')?.textContent).toContain('1,495,500 ر.س');
    expect(page.querySelector('.self-service-ytd')?.textContent).toContain('32,700 ر.س');
    expect(page.querySelector('.self-service-ytd')?.textContent).toContain('1,462,800 ر.س');
    expect(page.querySelector('.payslip-history-table tbody tr')?.textContent).toContain('65,000 ر.س');
    expect(page.querySelector('.payslip-history-table tbody tr')?.textContent).toContain('34,250 ر.س');
    expect(page.querySelector('.payslip-history-table tbody tr')?.textContent).toContain('5,450 ر.س');
    expect(page.querySelector('.payslip-history-table tbody tr')?.textContent).toContain('243,800 ر.س');

    (page.querySelector('.payslip-history-table tbody .view-payslip-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('Employee Payslip');
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('يونيو 2026');
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('249,250 SAR');
    expect(page.querySelector('.payroll-employee-payslip-dialog')?.textContent).toContain('243,800');
    (page.querySelector('.payroll-employee-payslip-close') as HTMLButtonElement).click();
    fixture.detectChanges();

    const leaveTab = page.querySelector('.self-service-navigation button:nth-child(3)') as HTMLButtonElement;
    leaveTab.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Annual Leave');
    expect(page.textContent).toContain('Sick Leave');

    const profileTab = page.querySelector('.self-service-navigation button:nth-child(4)') as HTMLButtonElement;
    profileTab.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Bank & GOSI Credentials');
    expect(page.textContent).toContain('SA0380000000123456789001');
  });

  it('should keep the self-service greeting aligned with the selected current user', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'self-service';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const currentUser = page.querySelector('[aria-label="Current self-service employee"]') as HTMLSelectElement;
    currentUser.value = 'EMP-2026-003';
    currentUser.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    fixture.detectChanges();

    expect(currentUser.value).toBe('EMP-2026-003');
    expect(page.querySelector('.self-service-welcome h2')?.textContent).toContain('نورة الشهري');
    expect(page.querySelector('.self-service-welcome p')?.textContent).toContain('EMP-2026-003');

    currentUser.value = 'EMP-2026-001';
    currentUser.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    fixture.detectChanges();

    expect(currentUser.value).toBe('EMP-2026-001');
    expect(page.querySelector('.self-service-welcome h2')?.textContent).toContain('سليمان بن عبدالمجيد الراجحي');
    expect(page.querySelector('.self-service-welcome p')?.textContent).toContain('EMP-2026-001');
    fixture.destroy();
  });

  it('should open the annual salary statement from self service and print it', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'self-service';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.annual-statement-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const statement = page.querySelector('.annual-statement-dialog') as HTMLElement;
    expect(statement.textContent).toContain('Annual Payroll Statement - 2026');
    expect(statement.textContent).toContain('Annual Salary Certificate');
    expect(statement.textContent).toContain('390,000 ر.س');
    expect(statement.textContent).toContain('97,500 ر.س');
    expect(statement.textContent).toContain('30,000 ر.س');
    expect(statement.textContent).toContain('78,000 ر.س');
    expect(statement.textContent).toContain('900,000 ر.س');
    expect(statement.textContent).toContain('1,495,500 ر.س');
    expect(statement.textContent).toContain('29,700 ر.س');
    expect(statement.textContent).toContain('3,000 ر.س');
    expect(statement.textContent).toContain('32,700 ر.س');
    expect(statement.textContent).toContain('1,462,800 ر.س');
    expect(statement.textContent).toContain('20,328 ر.س');

    const printSpy = spyOn(window, 'print');
    (page.querySelector('.annual-statement-print-button') as HTMLButtonElement).click();
    expect(printSpy).toHaveBeenCalled();
    expect(document.body.classList.contains('annual-statement-print')).toBeTrue();

    (page.querySelector('.annual-statement-close-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.annual-statement-dialog')).toBeNull();
    expect(document.body.classList.contains('annual-statement-print')).toBeFalse();
    fixture.destroy();
  });

  it('should open the selected employee annual statement from Payroll Master', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.showPayrollTab('master');
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View annual payroll statement for EMP-2026-002"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('.annual-statement-employee')?.textContent).toContain('EMP-2026-002');
    expect(page.querySelector('.annual-statement-dialog')?.textContent).toContain('Annual Salary Certificate');
    fixture.destroy();
  });

  it('should navigate to GOSI and display all employee contributions', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();

    const payrollTabs = Array.from(fixture.nativeElement.querySelectorAll('.payroll-navigation button')) as HTMLButtonElement[];
    const gosiTab = payrollTabs.find((button) => button.textContent?.includes('GOSI')) as HTMLButtonElement;
    gosiTab.click();
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Saudi Social Insurance (GOSI) Compliance');
    const gosiRunOptions = Array.from(page.querySelectorAll('[aria-label="GOSI payroll run"] option')) as HTMLOptionElement[];
    expect(gosiRunOptions.length).toBe(12);
    expect(gosiRunOptions[0].textContent?.trim()).toBe('Run 6/2026');
    expect(gosiRunOptions[11].textContent?.trim()).toBe('Run 7/2025');
    expect(page.textContent).toContain(fixture.componentInstance.formatReportRiyals(455625));
    expect(page.textContent).toContain(fixture.componentInstance.formatReportRiyals(fixture.componentInstance.totalGosiEmployeeShare));
    expect(page.textContent).toContain(fixture.componentInstance.formatReportRiyals(fixture.componentInstance.totalGosiEmployerShare));
    expect(page.textContent).toContain(fixture.componentInstance.formatReportRiyals(fixture.componentInstance.totalGosiPayment));
    [
      'السعودية (Saudi Arabia)',
      'مصر (Egypt)',
      'الهند (India)',
      'باكستان (Pakistan)',
      'الفلبين (Philippines)',
      'السودان (Sudan)',
      'الأردن (Jordan)'
    ].forEach((nationality) => expect(page.textContent).toContain(nationality));
    expect(page.querySelectorAll('.gosi-table tbody tr').length).toBe(25);
    expect(page.querySelectorAll('.gosi-table thead th').length).toBe(8);
    expect(page.querySelector('.gosi-table tbody tr:first-child')?.textContent).toContain(fixture.componentInstance.formatReportRiyals(4950));
    expect(page.querySelector('.gosi-table tfoot')?.textContent).toContain(fixture.componentInstance.formatReportRiyals(fixture.componentInstance.totalGosiPayment));
  });

  it('should preview the specified GOSI payment file before download', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(page.querySelectorAll('.payroll-navigation button')) as HTMLButtonElement[];
    tabs.find((button) => button.textContent?.includes('GOSI'))?.click();
    fixture.detectChanges();
    fixture.componentInstance.gosiRunPeriod = '12/2025';
    fixture.detectChanges();
    (page.querySelector('.gosi-heading .operation-primary-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const rawFile = page.querySelector('[aria-label="Raw GOSI payment file text"]') as HTMLTextAreaElement;
    const lines = rawFile.value.split(/\r?\n/);
    expect(page.textContent).toContain('GOSI Electronic Payment File Generator');
    expect(page.textContent).toContain('GOSI-KSA-CSV-STD v2.4');
    expect(lines.length).toBe(26);
    expect(lines[0]).toBe(
      `HEADER,ARKAN_ARABIA_CONTRACTING,GOSI_EST_88492019,PERIOD_202512,RECORDS_25,TOTAL_${component.totalGosiPayment}`
    );
    expect(lines[1]).toBe('1,3094829101,1092026001,"سليمان بن عبدالمجيد الراجحي",45000,4950,4950,9900');
    expect(lines[25]).toMatch(/^25,/);
    expect(component.isGosiPaymentModalOpen).toBeTrue();

    component.gosiRunPeriod = '5/2026';
    fixture.detectChanges();
    const mayLines = rawFile.value.split(/\r?\n/);
    expect(mayLines[0]).toContain('PERIOD_202605');
    expect(mayLines[2]).not.toBe(lines[2]);
    expect(mayLines[0]).not.toBe(lines[0]);

    (page.querySelector('.gosi-export-header button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.gosi-export-dialog')).toBeNull();
    fixture.destroy();
  });

  it('should simulate payslip dispatch and filter immutable audit events', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.showPayrollTab('payslip-mailer');
    fixture.detectChanges();
    const tabs = Array.from(fixture.nativeElement.querySelectorAll('.payroll-navigation button')) as HTMLButtonElement[];
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('[aria-label="Payslip payroll run"] option').length).toBe(12);
    expect(page.querySelectorAll('.mailer-table tbody tr').length).toBe(6);
    expect(page.querySelectorAll('.mailer-table thead th').length).toBe(8);
    expect(page.textContent).toContain('Total Logged: 6');
    expect(page.querySelector('.mailer-table tbody tr:first-child .mailer-row-number')?.textContent?.trim()).toBe('1');
    expect(page.querySelector('.mailer-table tbody tr:last-child .mailer-row-number')?.textContent?.trim()).toBe('6');
    expect(page.querySelector('.mailer-table tbody tr:first-child')?.textContent).toContain('k.abdulrahman@company.sa');
    expect(page.querySelector('.mailer-table tbody tr:last-child')?.textContent).toContain('y.alali@company.sa');
    expect(page.querySelector('.mailer-table tbody tr:first-child')?.textContent).toContain('2026 يونيو - كشف الراتب الشهري (Monthly Payslip - June 2026)');
    const dispatchButton = Array.from(page.querySelectorAll('button')).find((button) => button.textContent?.includes('Dispatch Email Payslips')) as HTMLButtonElement;
    dispatchButton.click();
    fixture.detectChanges();
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Payroll email notifications for June 2026 are marked as sent to 6 employees');
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Actual email delivery will be connected with the backend');

    tabs.find((button) => button.textContent?.includes('Audit Log'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Immutable Secure Audit Log');
    expect(page.textContent).toContain('Payroll System Audit Trail');
    expect(page.textContent).toContain('Recorded Logs: 6');
    expect(page.querySelectorAll('.audit-table thead th').length).toBe(6);
    expect(page.querySelectorAll('.audit-table tbody tr').length).toBe(6);
    expect(page.querySelector('.audit-table tbody tr:first-child')?.textContent).toContain('دفتر الأستاذ العام');
    const actionFilter = page.querySelector('[aria-label="Audit action filter"]') as HTMLSelectElement;
    expect(Array.from(actionFilter.options).map((option) => option.value)).toEqual([
      '', 'GL Post', 'Run Processed', 'Salary Edit', 'Allowance Edit', 'Payslips Sent'
    ]);
    const userFilter = page.querySelector('[aria-label="Audit user filter"]') as HTMLSelectElement;
    expect(Array.from(userFilter.options).map((option) => option.value)).toEqual([
      '', 'sulaiman.alrajhi', 'noura.alshehri', 'fahad.alotaibi', 'system'
    ]);
    actionFilter.value = 'Salary Edit';
    actionFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.querySelectorAll('.audit-table tbody tr').length).toBe(1);
    expect(page.textContent).toContain('تعديل الراتب الأساسي');
  });

  it('should preview the payslip email for the selected payroll run', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.hr-navigation button:nth-child(3)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const tabs = Array.from(page.querySelectorAll('.payroll-navigation button')) as HTMLButtonElement[];
    tabs.find((button) => button.textContent?.includes('Payslip Mailer'))?.click();
    fixture.detectChanges();

    const runSelect = page.querySelector('[aria-label="Payslip payroll run"]') as HTMLSelectElement;
    runSelect.value = '5/2026';
    runSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (page.querySelector('[aria-label="Preview email for EMP-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Sent Email Notification Preview');
    expect(page.textContent).toContain('Monthly Payslip - May 2026');
    expect(page.textContent).toContain('period 5/2026');
    expect(page.textContent).toContain('2026-05-25T11:00:15Z');
    expect(page.textContent).toContain('k.abdulrahman@company.sa');
    expect(page.textContent).toContain('Attached Payslip Digitally Stamped');

    (page.querySelector('[aria-label="Close email preview"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.payslip-email-preview-dialog')).toBeNull();
    fixture.destroy();
  });

  it('should show cost center allocations and preserve the analytics tab', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'payroll-runs';
    fixture.detectChanges();
    const tabs = Array.from(fixture.nativeElement.querySelectorAll('.payroll-navigation button')) as HTMLButtonElement[];

    tabs.find((button) => button.textContent?.includes('Cost Centers'))?.click();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const runSelect = page.querySelector('[aria-label="Cost center payroll run"]') as HTMLSelectElement;
    expect(runSelect.options.length).toBe(12);
    expect(runSelect.options[0].textContent?.trim()).toBe('6/2026 - 918,286 SAR');
    expect(page.textContent).toContain(fixture.componentInstance.formatCostCenterRiyals(918286));
    expect(page.textContent).toContain(fixture.componentInstance.formatCostCenterRiyals(36731));
    expect(page.querySelectorAll('.cost-center-card').length).toBe(6);
    expect(page.querySelector('.cost-center-card .cost-center-code')?.textContent?.trim()).toBe('DEPT-HQ');
    expect(page.textContent).toContain(fixture.componentInstance.formatCostCenterRiyals(561138));

    runSelect.value = '5/2026';
    runSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain(fixture.componentInstance.formatCostCenterRiyals(919572));
    expect(fixture.componentInstance.gosiRunPeriod).toBe('6/2026');

    tabs.find((button) => button.textContent?.includes('Analytics & Reports'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Payroll Reporting & Analytics Suite');
    expect(page.querySelectorAll('.analytics-chart-card').length).toBe(4);
  });

  it('should show, filter, and update employee expiry alerts', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();
    const alertsButton = Array.from(fixture.nativeElement.querySelectorAll('.hr-navigation button')) as HTMLButtonElement[];
    alertsButton.find((button) => button.textContent?.includes('Alerts & Expiries'))?.click();
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Employee Expiry Alerts Dashboard');
    expect(page.textContent).toContain('41');
    expect(page.textContent).toContain('18');
    expect(page.textContent).toContain('11');
    expect(page.textContent).toContain('70 records found');
    expect(page.querySelectorAll('.alerts-table tbody tr').length).toBe(10);

    (page.querySelector('[aria-label="Filter critical alerts"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('41 records found');
    expect(fixture.componentInstance.alertSeverityFilter).toBe('Critical');
    (page.querySelector('[aria-label="Filter warning alerts"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('18 records found');
    (page.querySelector('[aria-label="Filter informational alerts"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('11 records found');
    (page.querySelector('[aria-label="Show all active alerts"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('70 records found');
    expect(fixture.componentInstance.alertSeverityFilter).toBe('');

    const emailCountBefore = fixture.componentInstance.alertEmailLog.length;
    (page.querySelector('.alerts-page-actions .alert-send-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.alertEmailLog.length).toBe(emailCountBefore + 1);
    expect(page.textContent).toContain('No email was sent');

    (page.querySelector('.alert-refresh-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.alertLastRefreshedAt).not.toBeNull();
    expect(page.textContent).toContain('no backend sync was performed');

    const typeFilter = page.querySelector('[aria-label="Alert type filter"]') as HTMLSelectElement;
    expect(Array.from(typeFilter.options).map((option) => option.text)).toEqual([
      'All Alert Types',
      'Iqama Expiry',
      'Passport Expiry',
      'Work License Expiry',
      'Contract Expiry',
      'Medical Insurance',
      'Driving License',
      'Professional Certs',
      'Probation End',
      'National ID Expiry'
    ]);
    typeFilter.value = 'Contract Expiry';
    typeFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const filteredAlertTypes = Array.from(page.querySelectorAll('.alert-type-label'));
    expect(filteredAlertTypes.length).toBeGreaterThan(0);
    expect(filteredAlertTypes.every((label) => label.textContent?.trim() === 'Contract Expiry')).toBeTrue();

    const severityFilter = page.querySelector('[aria-label="Alert severity filter"]') as HTMLSelectElement;
    expect(Array.from(severityFilter.options).map((option) => option.text)).toEqual([
      'All Severities',
      'Critical (<=7d)',
      'Warning (<=30d)',
      'Info (>30d)'
    ]);
    typeFilter.value = '';
    typeFilter.dispatchEvent(new Event('change'));
    severityFilter.value = 'Warning';
    severityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('18 records found');
    expect(page.querySelectorAll('.alerts-table tbody tr').length).toBe(10);
    const firstWarning = page.querySelector('.alerts-table tbody tr') as HTMLTableRowElement;
    expect(firstWarning.textContent).toContain('ياسر بن فهد الحربي');
    expect(firstWarning.textContent).toContain('Contract Expiry');
    expect(firstWarning.textContent).toContain('2026-08-25');
    expect(firstWarning.textContent).toContain('8d');

    severityFilter.value = 'Informational';
    severityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('11 records found');
    const firstInformational = page.querySelector('.alerts-table tbody tr') as HTMLTableRowElement;
    expect(firstInformational.textContent).toContain('Work License Expiry');
    expect(firstInformational.textContent).toContain('2026-10-01');
    severityFilter.value = 'Warning';
    severityFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const inspectButton = page.querySelector('.inspect-alert-action') as HTMLButtonElement;
    inspectButton.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Alert Details & Expiry Tracking');

    (page.querySelector('[aria-label="Close alert details"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const firstWarningRow = page.querySelector('.alerts-table tbody tr') as HTMLTableRowElement;
    const acknowledgeButton = firstWarningRow.querySelector('.acknowledge-alert-action') as HTMLButtonElement;
    const acknowledgedAlertLabel = acknowledgeButton.getAttribute('aria-label') as string;
    const alertId = acknowledgedAlertLabel.replace('Acknowledge ', '');
    acknowledgeButton.click();
    fixture.detectChanges();
    const acknowledgedRow = page.querySelector(`[aria-label="Inspect ${alertId}"]`)?.closest('tr') as HTMLTableRowElement;
    expect(acknowledgedRow.querySelector('.alert-status-pill')?.textContent?.trim()).toBe('Acknowledged');
    expect(acknowledgedRow.querySelector('.acknowledge-alert-action')?.hasAttribute('disabled')).toBeTrue();

    const inspectAcknowledgedAlert = acknowledgedRow.querySelector('.inspect-alert-action') as HTMLButtonElement;
    inspectAcknowledgedAlert.click();
    fixture.detectChanges();
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain('Acknowledged');
    (page.querySelector('[role="dialog"] .resolve-alert-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.componentInstance.activeAlertCount).toBe(69);

    const profileRow = page.querySelector('.alerts-table tbody tr') as HTMLTableRowElement;
    const expectedProfileEmployee = profileRow.querySelector('.alert-employee-cell small')?.textContent?.trim().toUpperCase();
    (profileRow.querySelector('.profile-alert-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSection).toBe('employee-profile');
    expect(fixture.componentInstance.profileEmployee.number).toBe(expectedProfileEmployee ?? '');
  });

  it('should navigate the expiry calendar and email simulation', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();
    const alertsButton = Array.from(fixture.nativeElement.querySelectorAll('.hr-navigation button')) as HTMLButtonElement[];
    alertsButton.find((button) => button.textContent?.includes('Alerts & Expiries'))?.click();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    const calendarTab = Array.from(page.querySelectorAll('.alerts-navigation button')) as HTMLButtonElement[];
    calendarTab.find((button) => button.textContent?.includes('Expiry Calendar'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('August 2026');
    const dateButton = Array.from(page.querySelectorAll('.calendar-day')) as HTMLButtonElement[];
    dateButton.find((button) => button.textContent?.includes('18'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Alerts for 2026-08-18');
    (page.querySelector('.calendar-alert-card footer button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.alert-detail-dialog')?.textContent).toContain('Alert Details & Expiry Tracking');
    expect(page.querySelector('.alert-detail-dialog .alert-detail-timeline')).not.toBeNull();
    expect(page.querySelector('.alert-action-notes textarea')).not.toBeNull();
    expect(fixture.componentInstance.activeAlertsView).toBe('calendar');
    (page.querySelector('[aria-label="Close alert details"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Alerts for 2026-08-18');

    calendarTab.find((button) => button.textContent?.includes('Email Simulation'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Email Notification Simulation System');
    expect(page.querySelectorAll('.email-log-table tbody tr').length).toBe(2);
    const sendButton = Array.from(page.querySelectorAll('button')).find((button) => button.textContent?.includes('Send Weekly Summary Email')) as HTMLButtonElement;
    sendButton.click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.email-log-table tbody tr').length).toBe(3);
    expect(page.textContent).toContain('No email was sent');

    (page.querySelector('.email-log-table tbody tr:first-child .email-read-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.alert-email-preview-dialog')?.textContent).toContain('Email Content Preview');
    expect(page.querySelector('.alert-email-preview-body')?.textContent).toContain(String(fixture.componentInstance.criticalAlertCount));
    expect(page.querySelector('.alert-email-preview-body')?.textContent).toContain('التنبيهات التحذيرية');
    (page.querySelector('[aria-label="Close email preview"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    (page.querySelector('.email-log-table tbody tr:last-child .email-read-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.alert-email-preview-body')?.textContent).toContain('محمود إبراهيم عفيفي');
    expect(page.querySelector('.alert-email-preview-body')?.textContent).toContain('EMP-2026-005');
    expect(page.querySelector('.alert-email-preview-body')?.textContent).toContain('2026-08-19');
  });

  it('should save configurable expiry alert rules', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();
    const alertsButton = Array.from(fixture.nativeElement.querySelectorAll('.hr-navigation button')) as HTMLButtonElement[];
    alertsButton.find((button) => button.textContent?.includes('Alerts & Expiries'))?.click();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const rulesTab = Array.from(page.querySelectorAll('.alerts-navigation button')) as HTMLButtonElement[];
    rulesTab.find((button) => button.textContent?.includes('Alert Rules'))?.click();
    fixture.detectChanges();

    const expirySlider = page.querySelector('[aria-label="Days before expiry alert"]') as HTMLInputElement;
    expirySlider.value = '75';
    expirySlider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(page.textContent).toContain('75 days');
    (page.querySelector('.alert-rules-panel > footer button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Configuration saved.');
  });

  it('should open the employee profile and navigate its profile tabs', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const viewEmployee = page.querySelector('[aria-label="View employee EMP-2026-001"]') as HTMLButtonElement;
    viewEmployee.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Sulaiman Abdulmajeed Al-Rajhi');
    expect(page.textContent).toContain('Personal Details & Basic Identity');
    expect(page.textContent).toContain('1029384756');

    const tabs = Array.from(page.querySelectorAll('.employee-profile-tabs button')) as HTMLButtonElement[];
    tabs.find((button) => button.textContent?.includes('Employment & Job'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Employment & Organizational Details');
    expect(page.textContent).toContain('Permanent');

    tabs.find((button) => button.textContent?.includes('Financial & Salary'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('99,250');
    expect(page.textContent).toContain('SA0380000000123456789001');

    tabs.find((button) => button.textContent?.includes('Medical Insurance'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('POL-9920182');
    tabs.find((button) => button.textContent?.includes('Qualifications & Licenses'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('SCE-8839201');
  });

  it('should save profile edits and add downloadable document records', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    (page.querySelector('[aria-label="View employee EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.profile-page-actions .profile-save-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const email = page.querySelector('.employee-form-dialog [name="workEmail"]') as HTMLInputElement;
    email.value = 'sulaiman@example.sa';
    email.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (page.querySelector('.employee-form-submit') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.employeeActionMessage).toContain('was updated in the employee directory.');
    expect(fixture.componentInstance.employeeProfile.workEmail).toBe('sulaiman@example.sa');

    const tabs = Array.from(page.querySelectorAll('.employee-profile-tabs button')) as HTMLButtonElement[];
    tabs.find((button) => button.textContent?.includes('Documents & Attachments'))?.click();
    fixture.detectChanges();
    const fileName = page.querySelector('[aria-label="Profile document file name"]') as HTMLInputElement;
    fileName.value = 'Insurance_2026.pdf';
    fileName.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    const addButton = Array.from(page.querySelectorAll('.profile-document-form button'))[0] as HTMLButtonElement;
    addButton.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Insurance_2026.pdf');

    tabs.find((button) => button.textContent?.includes('Audit Log & History'))?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Document added: Insurance_2026.pdf');
  });

  it('should confirm employee offboarding from the profile and return to the directory', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('[aria-label="View employee EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('.profile-terminate-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Employee Offboarding & ESB Calculator');
    expect(fixture.componentInstance.terminationServiceDuration).toBe(8.66);
    expect(fixture.componentInstance.terminationBaseWage).toBe(81250);
    expect(fixture.componentInstance.terminationEndOfServiceBenefit).toBe(333667);
    expect(page.querySelector('.termination-settlement-unavailable')).toBeNull();
    expect(page.textContent).toContain('333,667 SAR');
    const confirmButton = page.querySelector('.termination-confirm-button') as HTMLButtonElement;
    confirmButton.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.profileEmployee.status).toBe('Terminated');
    (page.querySelector('.profile-back-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Showing 1 to 10 of 25 employees');
  });

  it('should terminate an employee from the directory with the selected reason', async () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'directory';
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    (page.querySelector('[aria-label="Terminate employment for EMP-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const reasonSelect = page.querySelector('[name="terminationReason"]') as HTMLSelectElement;
    expect(Array.from(reasonSelect.options).map((option) => option.value)).toEqual([
      'Resignation',
      'Contract Expiry',
      'Employer Termination',
      'Mutual Agreement'
    ]);
    reasonSelect.value = 'Contract Expiry';
    reasonSelect.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.terminationReason).toBe('Contract Expiry');

    (page.querySelector('.termination-confirm-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.employees.find((employee) => employee.number === 'EMP-2026-001')?.status).toBe('Terminated');
    expect(fixture.componentInstance.profileMessage).toContain('has been marked as terminated');
    expect(page.querySelector('.termination-modal')).toBeNull();
  });

  it('should calculate offboarding amounts from individual employee data', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    const employee = component.employees[1];
    component.openEmployeeTerminationDialog(employee);

    expect(component.terminationServiceDuration).toBeNull();
    component.confirmEmployeeOffboarding();
    expect(employee.status).toBe('Active');
    expect(component.terminationMessage).toContain('valid employee start date');

    component.closeProfileTerminationDialog();
    component.openPayrollMasterEditor(component.payrollRecords[1]);
    const payrollDraft = component.payrollMasterEditorDraft;
    expect(payrollDraft).not.toBeNull();
    if (payrollDraft) {
      payrollDraft.eosStartDate = '2020-03-15';
      payrollDraft.baseSalary = 30000;
      payrollDraft.housingAllowance = 9000;
    }
    component.savePayrollMasterEditor();

    component.openEmployeeTerminationDialog(employee);
    expect(component.terminationServiceDuration).toBe(6.46);
    expect(component.terminationBaseWage).toBe(39000);
    expect(component.terminationEndOfServiceBenefit).toBe(102960);
    fixture.destroy();
  });

  it('should display and update the onboarding checklist completion rate', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const onboardingButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Onboarding')) as HTMLButtonElement;
    onboardingButton.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('New Hire Onboarding Tracker');
    expect(page.textContent).toContain('67%');
    expect(page.querySelectorAll('.onboarding-task-card').length).toBe(6);
    expect(page.querySelectorAll('.onboarding-task-card.completed').length).toBe(4);

    const pendingTask = page.querySelector('.onboarding-task-card:not(.completed)') as HTMLButtonElement;
    pendingTask.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('83%');
    expect(page.querySelectorAll('.onboarding-task-card.completed').length).toBe(5);
  });

  it('should navigate recruitment views and approve a requisition', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Recruitment & Talent Acquisition');
    expect(page.querySelectorAll('.recruitment-kpi-grid > article').length).toBe(4);
    expect(fixture.componentInstance.openRequisitionCount).toBe(8);
    expect(fixture.componentInstance.pendingRequisitionCount).toBe(5);
    expect(fixture.componentInstance.unfilledRecruitmentPositions).toBe(13);
    expect(fixture.componentInstance.highPriorityVacancyCount).toBe(4);
    expect(fixture.componentInstance.candidatesInInterviewCount).toBe(18);
    expect(page.querySelectorAll('.pending-requisition-list > article').length).toBe(5);

    const firstPendingRequisition = page.querySelector('.pending-requisition-list > article') as HTMLElement;
    const approvedId = firstPendingRequisition.querySelector('article strong, div strong')?.textContent?.trim();
    const approveButton = firstPendingRequisition.querySelector('button') as HTMLButtonElement;
    approveButton.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.recruitmentRequisitions.find((item) => item.id === approvedId)?.status).toBe('Approved');
    (page.querySelector('.recruitment-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();
    const approvedRow = Array.from(page.querySelectorAll('.requisition-table tbody tr'))
      .find((row) => row.querySelector('.requisition-id')?.textContent?.trim() === approvedId) as HTMLElement;
    expect(approvedRow.querySelectorAll('.recruitment-row-actions button').length).toBe(4);
    expect(approvedRow.querySelector('.add-requisition-candidate')).not.toBeNull();

    expect(page.querySelectorAll('.requisition-table tbody tr').length).toBe(10);

    const departmentFilter = page.querySelector('[aria-label="Requisition department filter"]') as HTMLSelectElement;
    expect(Array.from(departmentFilter.options).map((option) => option.value)).toEqual([
      '',
      'إدارة المشاريع والعمليات',
      'المالية والحسابات',
      'الموارد البشرية والشؤون الإدارية',
      'المشتريات وسلسلة الإمداد',
      'التشغيل والصيانة',
      'الهندسة والتطوير'
    ]);

    const statusFilter = page.querySelector('[aria-label="Requisition status filter"]') as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((option) => option.value)).toEqual([
      '',
      'Draft',
      'Submitted',
      'Approved',
      'Published',
      'Closed',
      'Rejected'
    ]);

    const publishButton = page.querySelector('.publish-requisition') as HTMLButtonElement;
    const publishedId = publishButton.closest('tr')?.querySelector('.requisition-id')?.textContent?.trim();
    publishButton.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.recruitmentRequisitions.find((item) => item.id === publishedId)?.status).toBe('Published');
    const publishedStatus = page.querySelector('.requisition-published') as HTMLElement;
    expect(publishedStatus.textContent).toContain('Published');
    expect(publishedStatus.querySelector('.material-symbols-outlined')?.textContent?.trim()).toBe('auto_awesome');

    statusFilter.value = 'Published';
    statusFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredRequisitions.map((item) => item.id)).toEqual([publishedId ?? '']);

    const addCandidateButton = page.querySelector(`[aria-label="Add candidate for ${publishedId}"]`) as HTMLButtonElement;
    expect(addCandidateButton).not.toBeNull();
    addCandidateButton.click();
    fixture.detectChanges();
    expect(page.querySelector('.add-candidate-modal')).not.toBeNull();
    expect(fixture.componentInstance.newCandidateDraft.requisitionId).toBe(publishedId ?? '');
  });

  it('should open the full requisition form from both creation buttons and save its details', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    const headerCreateButton = page.querySelector('.recruitment-page-heading .recruitment-primary-button') as HTMLButtonElement;
    headerCreateButton.click();
    fixture.detectChanges();
    expect(page.querySelector('.requisition-edit-modal')).not.toBeNull();
    expect(page.textContent).toContain('Create New Job Requisition');

    (page.querySelector('.requisition-edit-cancel') as HTMLButtonElement).click();
    fixture.detectChanges();

    (page.querySelector('.recruitment-banner-new-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.requisition-edit-modal')).not.toBeNull();

    const component = fixture.componentInstance;
    const draft = component.requisitionEditDraft!;
    draft.title = 'Senior Civil Site Engineer';
    draft.reasonDescription = 'Cover phase 2 site operations';
    const existingCount = component.recruitmentRequisitions.length;
    (page.querySelector('.requisition-edit-save') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('.requisition-edit-modal')).toBeNull();
    expect(component.recruitmentRequisitions.length).toBe(existingCount + 1);
    expect(component.recruitmentRequisitions[0]).toEqual(jasmine.objectContaining({
      title: 'Senior Civil Site Engineer',
      department: draft.department,
      positions: 1,
      priority: 'Medium',
      status: 'Submitted',
      salary: 12000,
      reasonDescription: 'Cover phase 2 site operations',
      qualifications: draft.qualifications,
      skills: draft.skills
    }));
  });

  it('should show requisition requirements and candidates in the vacancy details panel', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    (page.querySelector('.recruitment-tabs button:nth-child(2)') as HTMLButtonElement).click();
    fixture.detectChanges();

    (page.querySelector('[aria-label="View REQ-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const requisition = component.recruitmentRequisitions.find((item) => item.id === 'REQ-2026-001')!;
    const candidates = component.candidatesForRequisition(requisition.id);
    const details = page.querySelector('.requisition-details-modal') as HTMLElement;

    expect(details).not.toBeNull();
    expect(details.textContent).toContain(requisition.title);
    expect(details.textContent).toContain(requisition.department);
    expect(details.textContent).toContain(requisition.reasonDescription);
    expect(details.textContent).toContain(requisition.experience);
    expect(details.textContent).toContain(`${requisition.salary.toLocaleString()} SAR`);
    expect(details.querySelectorAll('.requisition-details-qualifications li').length).toBe(requisition.qualifications?.length ?? 0);
    expect(details.querySelectorAll('.requisition-details-skills > div > span').length).toBe(requisition.skills?.length ?? 0);
    expect(details.querySelector('.requisition-details-candidates')?.textContent).toContain(`${candidates.length} candidates`);
    expect(details.querySelectorAll('.requisition-details-candidate-list article').length).toBe(candidates.length);
    expect(details.textContent).toContain('أحمد محمود عبدالله');
    expect(details.textContent).toContain('عمر القحطاني');
    expect(details.textContent).toContain('سعود بن بدر السديري');

    (details.querySelector('.requisition-details-candidates button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.querySelector('.requisition-details-modal')).toBeNull();
    expect(page.querySelector('.add-candidate-modal')).not.toBeNull();
    expect(component.newCandidateDraft.requisitionId).toBe(requisition.id);
  });

  it('should open candidate interview details from recent applications', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    const recentCandidate = page.querySelector('.recent-candidate-list > article') as HTMLElement;
    recentCandidate.click();
    fixture.detectChanges();

    expect(page.querySelector('.candidate-interview-modal')).not.toBeNull();
    expect(page.textContent).toContain('Candidate Evaluation Timeline');
    expect(page.textContent).toContain('Qualifications & Resume');
    expect(page.textContent).toContain('Interview Rating & Panel Notes');
  });

  it('should add a candidate with requisition, contact, qualification and screening details', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    (page.querySelector('.recruitment-banner .recruitment-primary-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Add Candidate to Job Requisition');
    expect(page.querySelector('[aria-label="Target job requisition"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Candidate email address"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Initial candidate rating"]')).not.toBeNull();

    const component = fixture.componentInstance;
    Object.assign(component.newCandidateDraft, {
      name: 'Mohammad Al-Qahtani',
      email: 'mohammad@example.com',
      phone: '0501234567',
      currentJob: 'Senior Engineer',
      currentCompany: 'Advanced Construction',
      cvFileName: 'CV_Mohammad_2026.pdf',
      panelNotes: 'Strong technical assessment'
    });
    const initialCount = component.recruitmentCandidates.length;
    (page.querySelector('.candidate-form-submit') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.recruitmentCandidates.length).toBe(initialCount + 1);
    expect(component.recruitmentCandidates[0]).toEqual(jasmine.objectContaining({
      name: 'Mohammad Al-Qahtani',
      email: 'mohammad@example.com',
      phone: '0501234567',
      requisitionId: component.newCandidateDraft.requisitionId,
      qualifications: ['Bachelor Degree'],
      status: 'Applied',
      rating: 4,
      cvFileName: 'CV_Mohammad_2026.pdf',
      panelNotes: 'Strong technical assessment'
    }));
    expect(page.querySelector('.add-candidate-modal')).toBeNull();
  });

  it('should show applied candidate details with no interview rating', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates
      .find((item) => item.status === 'Applied' && item.name === 'أحمد محمود عبدالله');
    expect(candidate).toBeDefined();

    fixture.componentInstance.inspectRecruitmentCandidate(candidate!);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('ahmed.abdullah@yahoo.com');
    expect(page.textContent).toContain('CV_أحمد_محمود_عبدالله.pdf');
    expect(page.textContent).toContain('(0 / 5)');
    expect(page.textContent).toContain('No interview notes logged yet.');
  });

  it('should show rejected candidate details without the evaluation timeline', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates
      .find((item) => item.status === 'Rejected');
    expect(candidate).toBeDefined();

    fixture.componentInstance.inspectRecruitmentCandidate(candidate!);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.candidate-evaluation-timeline')).toBeNull();
    expect(page.textContent).toContain('omar.qht@hotmail.com');
    expect(page.textContent).toContain('CV_عمر_القحطاني.pdf');
    expect(page.textContent).toContain('(2 / 5)');
  });

  it('should show screened candidate details and actions', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates
      .find((item) => item.status === 'Screened' && item.name === 'ياسر خالد المطيري');
    expect(candidate).toBeDefined();

    fixture.componentInstance.inspectRecruitmentCandidate(candidate!);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('yasser.almutairi@outlook.com');
    expect(page.textContent).toContain('CV_ياسر_خالد_المطيري.pdf');
    expect(page.textContent).toContain('Schedule Interview');
    expect(page.textContent).toContain('Extend Offer');
    expect(page.textContent).not.toContain('Hire & Create Employee');
  });

  it('should open the official offer letter preview from the candidate table action', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'recruitment';
    component.activeRecruitmentTab = 'candidates';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const candidate = component.recruitmentCandidates
      .find((item) => item.name === 'مهند عبدالكريم الدوسري');
    expect(candidate).toBeDefined();

    const row = page.querySelector(`[aria-label="View candidate ${candidate!.id}"]`)?.closest('tr') as HTMLElement;
    expect(row.querySelector('.candidate-status-interviewed')).not.toBeNull();
    expect(row.querySelectorAll('.candidate-rating button.rated').length).toBe(candidate!.rating);
    expect(row.querySelector('.schedule-candidate')).not.toBeNull();

    const previewOfferButton = row.querySelector('.preview-candidate-cv') as HTMLButtonElement;
    expect(previewOfferButton).not.toBeNull();
    expect(previewOfferButton.getAttribute('aria-label')).toBe(`Preview offer letter for ${candidate!.name}`);
    previewOfferButton.click();
    fixture.detectChanges();
    expect(component.offerCandidate).toBe(candidate!);
    expect(component.offerTab).toBe('preview');
    expect(page.querySelector('.job-offer-modal')).not.toBeNull();
    expect(page.textContent).toContain('Official Letter Preview');
    expect(page.textContent).toContain(candidate!.name);
  });

  it('should show status-specific candidate table actions', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    const component = fixture.componentInstance;
    component.activeSection = 'recruitment';
    component.activeRecruitmentTab = 'candidates';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const actionCount = (candidate: typeof component.recruitmentCandidates[number]) => {
      const row = page.querySelector(`[aria-label="View candidate ${candidate.id}"]`)?.closest('tr') as HTMLElement;
      return Array.from(row.querySelectorAll('.candidate-row-actions button')).map((button) =>
        button.className
      );
    };

    const interviewed = component.recruitmentCandidates.find((candidate) => candidate.status === 'Interviewed')!;
    expect(actionCount(interviewed).length).toBe(3);
    expect(actionCount(interviewed).some((className) => className.includes('preview-candidate-cv'))).toBeTrue();

    const screened = component.recruitmentCandidates.find((candidate) => candidate.status === 'Screened')!;
    expect(actionCount(screened).length).toBe(3);
    expect(actionCount(screened).some((className) => className.includes('preview-candidate-cv'))).toBeTrue();

    const rejected = component.recruitmentCandidates.find((candidate) => candidate.status === 'Rejected')!;
    expect(actionCount(rejected).length).toBe(1);

    const applied = component.recruitmentCandidates.find((candidate) => candidate.status === 'Applied')!;
    expect(actionCount(applied).length).toBe(2);
  });

  it('should edit candidate rating and panel notes inline', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates
      .find((item) => item.status === 'Screened');
    expect(candidate).toBeDefined();

    fixture.componentInstance.inspectRecruitmentCandidate(candidate!);
    fixture.componentInstance.openCandidateRatingEdit(candidate!);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.candidate-rating-editor')).not.toBeNull();
    expect(page.textContent).toContain('Rating (1-5 Stars):');

    const ratingButton = Array.from(page.querySelectorAll('.candidate-rating-options button'))
      .find((button) => button.textContent?.trim() === '★ 5') as HTMLButtonElement;
    ratingButton.click();
    fixture.detectChanges();

    const saveButton = Array.from(page.querySelectorAll('.candidate-rating-editor button'))
      .find((button) => button.textContent?.includes('Save Notes')) as HTMLButtonElement;
    saveButton.click();
    fixture.detectChanges();

    expect(candidate!.rating).toBe(5);
  });

  it('should open the schedule interview and official offer dialogs', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.componentInstance.activeRecruitmentTab = 'candidates';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates
      .find((item) => item.name === 'ياسر خالد المطيري');
    expect(candidate).toBeDefined();

    fixture.componentInstance.openInterviewSchedule(candidate!);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.interview-schedule-modal')).not.toBeNull();

    fixture.componentInstance.closeInterviewSchedule();
    fixture.componentInstance.openJobOffer(candidate!);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.job-offer-modal')).not.toBeNull();

    fixture.componentInstance.setOfferTab('preview');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Official Letter Preview');
  });

  it('should show offered candidate actions instead of extend offer', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.componentInstance.activeRecruitmentTab = 'candidates';
    fixture.detectChanges();

    const candidate = fixture.componentInstance.recruitmentCandidates.find((item) => item.status === 'Offered');
    expect(candidate).toBeDefined();
    const page = fixture.nativeElement as HTMLElement;
    const candidateRow = page.querySelector(`[aria-label="View candidate ${candidate!.id}"]`)?.closest('tr') as HTMLElement;
    expect(candidateRow.querySelector('.schedule-candidate')).not.toBeNull();
    expect(candidateRow.querySelector('.hire-candidate')).not.toBeNull();
    expect(candidateRow.querySelector('.preview-candidate-cv')).toBeNull();
    expect(candidateRow.querySelectorAll('.candidate-row-actions button').length).toBe(3);
    const employeeCountBeforeHire = fixture.componentInstance.employees.length;

    fixture.componentInstance.inspectRecruitmentCandidate(candidate!);
    fixture.detectChanges();

    expect(page.querySelector('.candidate-interview-modal')).not.toBeNull();
    expect(page.textContent).toContain('Hire & Create Employee');
    expect(page.textContent).not.toContain('Extend Offer');

    const hireButton = Array.from(page.querySelectorAll('.candidate-hire'))
      .find((button) => button.textContent?.includes('Hire & Create Employee')) as HTMLButtonElement;
    hireButton.click();
    fixture.detectChanges();

    expect(candidate!.status).toBe('Hired');
    expect(candidate!.employeeNumber).toBeTruthy();
    expect(candidateRow.querySelector('.preview-candidate-cv')).toBeNull();
    expect(candidateRow.querySelector('.hire-candidate')).toBeNull();
    expect(fixture.componentInstance.employees.length).toBe(employeeCountBeforeHire + 1);
    const employee = fixture.componentInstance.employees.find((item) => item.number === candidate!.employeeNumber);
    expect(employee?.name).toBe(candidate!.name);
    expect(employee?.status).toBe('Probation');

    fixture.componentInstance.hireCandidate(candidate!);
    expect(fixture.componentInstance.employees.length).toBe(employeeCountBeforeHire + 1);
  });

  it('should open and save the requisition edit dialog from pending approval', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const recruitmentButton = Array.from(page.querySelectorAll('.hr-navigation button'))
      .find((button) => button.textContent?.includes('Recruitment')) as HTMLButtonElement;
    recruitmentButton.click();
    fixture.detectChanges();

    const firstPendingRequisition = page.querySelector('.pending-requisition-list > article') as HTMLElement;
    firstPendingRequisition.click();
    fixture.detectChanges();

    expect(page.querySelector('.requisition-edit-modal')).not.toBeNull();
    expect(page.textContent).toContain('Edit Job Requisition');

    const titleInput = page.querySelector('.requisition-edit-modal input') as HTMLInputElement;
    titleInput.value = 'Senior Civil Site Engineer';
    titleInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveButton = Array.from(page.querySelectorAll('.requisition-edit-modal button'))
      .find((button) => button.textContent?.includes('Save Changes')) as HTMLButtonElement;
    saveButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.recruitmentRequisitions[0].title).toBe('Senior Civil Site Engineer');
  });

  it('should filter candidates by minimum rating and update onboarding progress', () => {
    const fixture = TestBed.createComponent(HumanResourcesComponent);
    fixture.componentInstance.activeSection = 'recruitment';
    fixture.componentInstance.activeRecruitmentTab = 'candidates';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const ratingFilter = page.querySelector('[aria-label="Candidate rating filter"]') as HTMLSelectElement;
    ratingFilter.value = '4';
    ratingFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredCandidates.length).toBeGreaterThan(0);
    expect(fixture.componentInstance.filteredCandidates.every((candidate) => candidate.rating >= 4)).toBeTrue();

    (page.querySelector('.recruitment-tabs button:nth-child(4)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('5 / 11 tasks (45%)');
    const employeeFilter = page.querySelector('[aria-label="Onboarding employee filter"]') as HTMLSelectElement;
    const employeeOptionValues = Array.from(employeeFilter.options)
      .map((option) => option.value)
      .filter((value) => value);
    expect(employeeOptionValues.length).toBe(new Set(employeeOptionValues).size);
    const pendingTask = Array.from(page.querySelectorAll('.onboarding-checklist-table select'))
      .find((select) => (select as HTMLSelectElement).value === 'Pending') as HTMLSelectElement;
    pendingTask.value = 'Completed';
    pendingTask.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('6 / 11 tasks (55%)');
    expect(Array.from(pendingTask.options).map((option) => option.value)).toEqual([
      'Pending',
      'In Progress',
      'Completed',
      'Skipped'
    ]);

    (page.querySelector('.recruitment-tabs button:nth-child(5)') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.textContent).toContain('Candidate Conversion Funnel');
    expect(page.textContent).toContain('Filled vs Unfilled Positions by Department');
  });
});
