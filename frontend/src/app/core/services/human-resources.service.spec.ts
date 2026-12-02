import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import {
  HumanResourcesEmployeeDocument,
  HumanResourcesPersistedData
} from '../models/human-resources.model';
import { HumanResourcesService } from './human-resources.service';

describe('HumanResourcesService server workflows', () => {
  let service: HumanResourcesService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    window.localStorage.removeItem('human-resources.data.v1.hr%40example.com');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        HumanResourcesService,
        {
          provide: AuthService,
          useValue: { getUser: () => ({ email: 'hr@example.com', role: 'HR' }) }
        }
      ]
    });
    service = TestBed.inject(HumanResourcesService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    window.localStorage.removeItem('human-resources.data.v1.hr%40example.com');
  });

  it('loads the signed-in account snapshot and sends complete updates to the server', () => {
    let restoredData: HumanResourcesPersistedData | null = null;
    service.loadFromBackend().subscribe(data => restoredData = data);
    httpTestingController.expectOne('http://localhost:8080/api/human-resources').flush({
      exists: false,
      data: null,
      updatedAt: null
    });
    expect(restoredData).toBeNull();

    const data = createPersistedData();
    service.save(data);
    const saveRequest = httpTestingController.expectOne('http://localhost:8080/api/human-resources');
    expect(saveRequest.request.method).toBe('PUT');
    expect(saveRequest.request.body.data).toEqual(data);
    saveRequest.flush({ exists: true, data, updatedAt: '2026-11-27T00:00:00Z' });
    expect(service.backendError).toBeNull();
  });

  it('normalizes JSON-encoded HR snapshots before saving them', () => {
    service.loadFromBackend().subscribe();
    httpTestingController.expectOne('http://localhost:8080/api/human-resources').flush({
      exists: false,
      data: null,
      updatedAt: null
    });

    const data = createPersistedData();
    service.save(JSON.stringify(data));

    const saveRequest = httpTestingController.expectOne('http://localhost:8080/api/human-resources');
    expect(saveRequest.request.body.data).toEqual(data);
    saveRequest.flush({ exists: true, data, updatedAt: '2026-11-27T00:00:00Z' });
  });

  it('normalizes a JSON-encoded snapshot returned by the backend', () => {
    const expectedData = createPersistedData();
    const result: { data: HumanResourcesPersistedData | null } = { data: null };
    service.loadFromBackend().subscribe(data => result.data = data);
    httpTestingController.expectOne('http://localhost:8080/api/human-resources').flush({
      exists: true,
      data: JSON.stringify(expectedData),
      updatedAt: '2026-11-27T00:00:00Z'
    });

    expect(result.data).toEqual(expectedData);
  });

  it('uploads and downloads employee document bytes using the backend storage key', async () => {
    const file = new File(['passport content'], 'passport.pdf', { type: 'application/pdf' });
    const uploadPromise = service.saveEmployeeDocument('EMP-100', 'Passport', file);

    const uploadRequest = httpTestingController.expectOne('http://localhost:8080/api/human-resources/documents');
    expect(uploadRequest.request.method).toBe('POST');
    expect(uploadRequest.request.body instanceof FormData).toBeTrue();
    const formData = uploadRequest.request.body as FormData;
    expect(formData.get('employeeNumber')).toBe('EMP-100');
    expect(formData.get('type')).toBe('Passport');
    const uploadedFile = formData.get('file') as File;
    expect(uploadedFile.name).toBe(file.name);
    expect(uploadedFile.size).toBe(file.size);
    uploadRequest.flush({
      employeeNumber: 'EMP-100',
      type: 'Passport',
      fileName: 'passport.pdf',
      uploadedAt: '2026-11-27',
      storageKey: '8f2f2341-f7cc-48a5-b894-2c2f758d66c1',
      contentType: 'application/pdf',
      sizeBytes: file.size
    });
    const savedDocument = await uploadPromise;

    expect(savedDocument.storageKey).toBe('8f2f2341-f7cc-48a5-b894-2c2f758d66c1');
    const downloadPromise = service.getEmployeeDocumentFile(savedDocument.storageKey!).then(blob => blob?.text());
    httpTestingController.expectOne(
      'http://localhost:8080/api/human-resources/documents/8f2f2341-f7cc-48a5-b894-2c2f758d66c1'
    ).flush(new Blob(['passport content'], { type: 'application/pdf' }));
    await expectAsync(downloadPromise).toBeResolvedTo('passport content');
  });
});

function createPersistedData(): HumanResourcesPersistedData {
  return {
    employees: [],
    employeeProfiles: [],
    employeeDocuments: [],
    employeeTerminations: [],
    employeeAuditEntries: [],
    masterCategories: [],
    masterRecords: [],
    onboardingTasks: [],
    recruitmentRequisitions: [],
    recruitmentCandidates: [],
    recruitmentInterviews: [],
    recruitmentOnboardingTasks: [],
    recruitmentDepartments: [],
    offboardingRequests: [],
    clearanceCards: [],
    settlements: [],
    accessRecords: [],
    archiveRecords: [],
    offboardingWizardDraft: {
      employeeNumber: '',
      terminationType: '',
      noticePeriodDays: 0,
      effectiveDate: '',
      lastWorkingDay: '',
      eosbOverride: null,
      reason: '',
      clearanceTasks: [],
      vacationDays: 0,
      vacationPay: 0,
      outstandingSalary: 0,
      overtimePay: 0,
      deductions: 0,
      otherPayments: 0,
      notes: ''
    },
    offboardingWizardStep: 0,
    payrollRuns: [],
    payrollCompensation: [],
    payrollProcessingDrafts: [],
    payrollAttendanceAdjustments: [],
    payrollBonuses: [],
    payrollUnpaidLeaves: [],
    payrollMasterItems: [],
    payrollLoans: [],
    payrollGosiSettings: [],
    payrollEmploymentSettings: [],
    payrollSalaryHistory: [],
    payrollAuditEvents: [],
    costCenters: [],
    alertStatuses: [],
    alertActionNotes: [],
    alertEmailLog: [],
    alertDaysBeforeExpiry: 60,
    alertSettings: {
      probationAlertDays: 15,
      dailyExpiredAlerts: true,
      weeklySummaryEmails: true,
      instantEmailNotifications: true
    }
  };
}
