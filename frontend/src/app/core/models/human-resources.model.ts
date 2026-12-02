export type HumanResourcesEmployeeStatus =
  | 'Active'
  | 'Probation'
  | 'On Leave'
  | 'Suspended'
  | 'Terminated';

export type HumanResourcesTerminationReason =
  | 'Resignation'
  | 'Contract Expiry'
  | 'Employer Termination'
  | 'Mutual Agreement';

export type HumanResourcesRecordStatus = 'Active' | 'Inactive';
export type HumanResourcesAccessStatus = 'Active' | 'Revoked';
export type HumanResourcesAlertStatus = 'Pending' | 'Acknowledged' | 'Resolved';
export type HumanResourcesCandidateStatus =
  | 'Applied'
  | 'Screened'
  | 'Interviewed'
  | 'Offered'
  | 'Hired'
  | 'Rejected';
export type HumanResourcesRequisitionStatus =
  | 'Draft'
  | 'Submitted'
  | 'Approved'
  | 'Published'
  | 'Closed'
  | 'Rejected';
export type HumanResourcesRecruitmentTaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Skipped';

export interface HumanResourcesEmployee {
  number: string;
  name: string;
  nationality: string;
  phone: string;
  jobTitle: string;
  department: string;
  project: string;
  manager: string;
  status: HumanResourcesEmployeeStatus;
  attachments: number;
  contractType: 'Fixed-term' | 'Indefinite' | 'Part-time';
}

export interface HumanResourcesEmployeeProfile {
  arabicName: string;
  englishName: string;
  gender: string;
  dateOfBirth: string;
  maritalStatus: string;
  nationalId: string;
  nationalIdExpiry: string;
  passportNumber: string;
  passportExpiry: string;
  workEmail: string;
  mobilePhone: string;
  nationalAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  hireDate: string;
  probationEndDate: string;
  bankName: string;
  iban: string;
  gosiNumber: string;
  medicalProvider: string;
  medicalPolicyNumber: string;
  medicalCoverageClass: string;
  medicalExpiry: string;
  qualification: string;
  specialization: string;
  graduationInstitute: string;
  graduationYear: string;
  professionalLicense: string;
  licenseExpiry: string;
}

export interface HumanResourcesEmployeeProfileRecord {
  employeeNumber: string;
  profile: Partial<HumanResourcesEmployeeProfile>;
  source: 'default' | 'edit';
}

export interface HumanResourcesEmployeeDocument {
  employeeNumber: string;
  type: string;
  fileName: string;
  uploadedAt: string;
  storageKey?: string;
  contentType?: string;
  sizeBytes?: number;
}

export interface HumanResourcesEmployeeTermination {
  employeeNumber: string;
  terminationDate: string;
  reason: HumanResourcesTerminationReason;
  notes: string;
  serviceYears: number | null;
  baseWage: number;
  endOfServiceBenefit: number | null;
}

export interface HumanResourcesEmployeeAuditEntry {
  employeeNumber: string;
  action: string;
  performedBy: string;
  timestamp: string;
}

export interface HumanResourcesMasterCategory {
  key: string;
  title: string;
  icon: string;
  subtitle: string;
}

export interface HumanResourcesMasterRecord {
  categoryKey: string;
  code: string;
  arabicName: string;
  englishName: string;
  description: string;
  arabicDescription?: string;
  englishDescription?: string;
  status: HumanResourcesRecordStatus;
}

export interface HumanResourcesOnboardingTask {
  id: string;
  title: string;
  employeeName: string;
  dueDate: string;
  completed: boolean;
}

export interface HumanResourcesRequisition {
  id: string;
  title: string;
  department: string;
  positions: number;
  priority: 'High' | 'Medium' | 'Low';
  status: HumanResourcesRequisitionStatus;
  requestedBy: string;
  salary: number;
  experience: string;
  requestedDate: string;
  approvedDate?: string;
  publishedDate?: string;
  filled: number;
  project?: string;
  reason?: 'New' | 'Expansion' | 'Replacement' | 'New Project' | 'Seasonal';
  reasonDescription?: string;
  qualifications?: string[];
  skills?: string[];
  notes?: string;
}

export interface HumanResourcesCandidate {
  id: string;
  name: string;
  nationality: string;
  phone: string;
  employeeNumber?: string;
  offeredSalary?: number;
  offerStartDate?: string;
  email?: string;
  cvFileName?: string;
  cvDate?: string;
  panelNotes?: string;
  qualifications?: string[];
  requisitionId: string;
  currentJob: string;
  currentCompany: string;
  experience: number;
  appliedDate: string;
  status: HumanResourcesCandidateStatus;
  rating: number;
}

export interface HumanResourcesRecruitmentInterview {
  id: string;
  candidateId: string;
  requisitionId: string;
  scheduledAt: string;
  type: 'In-Person' | 'Video Call' | 'Phone Call';
  location: string;
  meetingLink: string;
  panelMembers: string[];
  notes: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
}

export interface HumanResourcesRecruitmentOnboardingTask {
  id: string;
  title: string;
  description: string;
  employeeName: string;
  employeeJob: string;
  category: 'Document' | 'Account' | 'Equipment' | 'Training' | 'Other';
  dueDate: string;
  assignedTo: string;
  status: HumanResourcesRecruitmentTaskStatus;
}

export interface HumanResourcesRecruitmentDepartment {
  name: string;
  total: number;
  filled: number;
}

export interface HumanResourcesOffboardingClearanceTask {
  title: string;
  category: string;
  completed: boolean;
  verifiedBy: string;
  verifiedDate: string;
}

export interface HumanResourcesOffboardingRequest {
  requestNo: string;
  employeeNumber?: string;
  employee: string;
  type: string;
  lastWorkingDay: string;
  effectiveDate: string;
  requestedBy: string;
  approvedBy: string;
  reason: string;
  clearance: number;
  clearanceTaskCount: number;
  totalSettlement: number;
  status: string;
  statusClass: 'complete' | 'approved' | 'submitted' | 'draft';
  progressColor: string;
  employeeMeta: string;
  clearanceTasks?: HumanResourcesOffboardingClearanceTask[];
  restorationReason?: string;
}

export interface HumanResourcesClearanceCard {
  employee: string;
  requestNo: string;
  progress: number;
  completed: number;
  total: number;
  icon: string;
  group: string;
  tasks: HumanResourcesOffboardingClearanceTask[];
}

export interface HumanResourcesSettlement {
  employee: string;
  requestNo: string;
  effectiveDate: string;
  baseSalary: number;
  eosb: number;
  vacationPay: number;
  deductions: number;
  netSettlement: number;
  status: 'Paid' | 'Unpaid';
  vacationDays?: number;
  outstandingSalary?: number;
  overtimePay?: number;
  otherPayments?: number;
  notes?: string;
  paidDate?: string;
}

export interface HumanResourcesAccessRecord {
  employee: string;
  requestNo: string;
  lastDay: string;
  erp: HumanResourcesAccessStatus;
  email: HumanResourcesAccessStatus;
  projectFiles: HumanResourcesAccessStatus;
  overall: 'ACTIVE' | 'FULLY REVOKED';
  statusClass: string;
}

export interface HumanResourcesArchiveRecord {
  requestNo: string;
  employee: string;
  employeeMeta: string;
  archivedAt: string;
  totalSettlement: number;
  reason: string;
  action: 'Restore';
}

export interface HumanResourcesOffboardingWizardClearanceTask {
  title: string;
  category: string;
  included: boolean;
}

export interface HumanResourcesOffboardingWizardDraft {
  employeeNumber: string;
  terminationType: string;
  noticePeriodDays: number;
  effectiveDate: string;
  lastWorkingDay: string;
  eosbOverride: number | null;
  reason: string;
  clearanceTasks: HumanResourcesOffboardingWizardClearanceTask[];
  vacationDays: number;
  vacationPay: number;
  outstandingSalary: number;
  overtimePay: number;
  deductions: number;
  otherPayments: number;
  notes: string;
}

export interface HumanResourcesPayrollRun {
  period: string;
  runId: string;
  grossPay: number;
  deductions: number;
  processedDate: string;
  status?: 'Completed' | 'Posted';
  glStatus?: 'Draft GL' | 'Sent to GL';
}

export interface HumanResourcesPayrollCompensation {
  employeeNumber: string;
  arabicName: string;
  baseSalary: number;
  allowances: number;
  gosiSalary: number;
}

export interface HumanResourcesPayrollProcessingEntry {
  employeeId: string;
  name: string;
  jobTitle: string;
  department: string;
  basic: number;
  allowances: number;
  overtime: number;
  bonus: number;
  gross: number;
  gosi: number;
  deductions: number;
  netPay: number;
}

export interface HumanResourcesPayrollProcessingDraft {
  runId: string;
  notes: string;
  entries: HumanResourcesPayrollProcessingEntry[];
}

export interface HumanResourcesPayrollAttendanceAdjustment {
  employeeId: string;
  overtimeHours: number;
  absenceDays: number;
  lateDays: number;
  netAdjustment: number;
}

export interface HumanResourcesPayrollBonus {
  id: number;
  employeeId: string;
  title: string;
  type: string;
  amount: number;
  date: string;
  status: 'Included' | 'Pending';
}

export interface HumanResourcesPayrollUnpaidLeave {
  employeeId: string;
  startDate: string;
  endDate: string;
  days: number;
  deduction: number;
  status: 'Approved';
}

export interface HumanResourcesPayrollMasterItem {
  employeeNumber: string;
  id: number;
  title: string;
  amount: number;
  effectiveDate: string;
  kind: 'allowance' | 'deduction';
}

export interface HumanResourcesPayrollLoan {
  employeeNumber: string;
  type: 'Loan' | 'Advance';
  principal: number;
  monthlyInstallment: number;
  purpose: string;
}

export interface HumanResourcesPayrollGosiSetting {
  employeeNumber: string;
  enabled: boolean;
  number: string;
  subjectSalary: number;
}

export interface HumanResourcesPayrollEmploymentSetting {
  employeeNumber: string;
  housingAllowance?: number;
  transportAllowance?: number;
  eosStartDate?: string;
}

export interface HumanResourcesPayrollSalaryHistory {
  employeeNumber: string;
  title: string;
  effectiveDate: string;
  baseSalary: number;
  housingAllowance: number;
  approvedBy: string;
}

export interface HumanResourcesPayrollAuditEvent {
  timestamp: string;
  user: string;
  displayUser: string;
  role: string;
  action: 'GL Post' | 'Run Processed' | 'Salary Edit' | 'Allowance Edit' | 'Payslips Sent';
  details: string;
  target?: string;
  valueShift: string;
  previousValue?: string;
  currentValue?: string;
}

export interface HumanResourcesCostCenter {
  code: string;
  name: string;
  headcount: number;
  directGrossPay: number;
  employerCost: number;
}

export interface HumanResourcesExpiryAlertStatus {
  alertId: string;
  status: HumanResourcesAlertStatus;
}

export interface HumanResourcesAlertActionNote {
  alertId: string;
  note: string;
}

export interface HumanResourcesAlertEmailLog {
  subject: string;
  recipient: string;
  type: 'Weekly Summary' | 'Critical Alert';
  sentDate: string;
  summary?: {
    critical: number;
    warning: number;
    informational: number;
  };
  criticalAlert?: {
    employeeName: string;
    employeeNumber: string;
    residenceNumber: string;
    documentType: string;
    expiryDate: string;
    daysLeft: number;
  };
}

export interface HumanResourcesAlertSettings {
  probationAlertDays: number;
  dailyExpiredAlerts: boolean;
  weeklySummaryEmails: boolean;
  instantEmailNotifications: boolean;
}

export interface HumanResourcesPersistedData {
  employees: HumanResourcesEmployee[];
  employeeProfiles: HumanResourcesEmployeeProfileRecord[];
  employeeDocuments: HumanResourcesEmployeeDocument[];
  employeeTerminations: HumanResourcesEmployeeTermination[];
  employeeAuditEntries: HumanResourcesEmployeeAuditEntry[];
  masterCategories: HumanResourcesMasterCategory[];
  masterRecords: HumanResourcesMasterRecord[];
  onboardingTasks: HumanResourcesOnboardingTask[];
  recruitmentRequisitions: HumanResourcesRequisition[];
  recruitmentCandidates: HumanResourcesCandidate[];
  recruitmentInterviews: HumanResourcesRecruitmentInterview[];
  recruitmentOnboardingTasks: HumanResourcesRecruitmentOnboardingTask[];
  recruitmentDepartments: HumanResourcesRecruitmentDepartment[];
  offboardingRequests: HumanResourcesOffboardingRequest[];
  clearanceCards: HumanResourcesClearanceCard[];
  settlements: HumanResourcesSettlement[];
  accessRecords: HumanResourcesAccessRecord[];
  archiveRecords: HumanResourcesArchiveRecord[];
  offboardingWizardDraft: HumanResourcesOffboardingWizardDraft;
  offboardingWizardStep: number;
  payrollRuns: HumanResourcesPayrollRun[];
  payrollCompensation: HumanResourcesPayrollCompensation[];
  payrollProcessingDrafts: HumanResourcesPayrollProcessingDraft[];
  payrollAttendanceAdjustments: HumanResourcesPayrollAttendanceAdjustment[];
  payrollBonuses: HumanResourcesPayrollBonus[];
  payrollUnpaidLeaves: HumanResourcesPayrollUnpaidLeave[];
  payrollMasterItems: HumanResourcesPayrollMasterItem[];
  payrollLoans: HumanResourcesPayrollLoan[];
  payrollGosiSettings: HumanResourcesPayrollGosiSetting[];
  payrollEmploymentSettings: HumanResourcesPayrollEmploymentSetting[];
  payrollSalaryHistory: HumanResourcesPayrollSalaryHistory[];
  payrollAuditEvents: HumanResourcesPayrollAuditEvent[];
  costCenters: HumanResourcesCostCenter[];
  alertStatuses: HumanResourcesExpiryAlertStatus[];
  alertActionNotes: HumanResourcesAlertActionNote[];
  alertEmailLog: HumanResourcesAlertEmailLog[];
  alertDaysBeforeExpiry: number;
  alertSettings: HumanResourcesAlertSettings;
}

export interface HumanResourcesDataResponse {
  exists: boolean;
  data: HumanResourcesPersistedData | null;
  updatedAt: string | null;
}

export interface HumanResourcesStoredModel {
  schemaVersion: 2;
  updatedAt: string;
  data: HumanResourcesPersistedData;
}

export interface HumanResourcesStoredModelV1 {
  schemaVersion: 1;
  updatedAt: string;
  data: Omit<HumanResourcesPersistedData, 'alertSettings'>;
}
