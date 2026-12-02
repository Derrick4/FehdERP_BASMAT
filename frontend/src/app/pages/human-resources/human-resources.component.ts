import { CommonModule } from '@angular/common';
import { Component, DoCheck, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import * as XLSX from 'xlsx';
import {
  HumanResourcesEmployeeDocument,
  HumanResourcesPersistedData,
  HumanResourcesRecruitmentInterview
} from '../../core/models/human-resources.model';
import {
  HumanResourcesPersistenceError,
  HumanResourcesService
} from '../../core/services/human-resources.service';

type EmployeeStatus = 'Active' | 'Probation' | 'On Leave' | 'Suspended' | 'Terminated';
type TerminationReason = 'Resignation' | 'Contract Expiry' | 'Employer Termination' | 'Mutual Agreement';
type HumanResourcesSection =
  | 'dashboard'
  | 'directory'
  | 'payroll-runs'
  | 'payroll-master'
  | 'analytics'
  | 'report-generator'
  | 'self-service'
  | 'gosi'
  | 'payslip-mailer'
  | 'audit-log'
  | 'cost-centers'
  | 'alerts'
  | 'employee-profile'
  | 'onboarding'
  | 'recruitment'
  | 'offboarding'
  | 'master-data';
type PayrollTab = 'runs' | 'master' | 'analytics' | 'report-generator' | 'gosi' | 'payslip-mailer' | 'audit-log' | 'cost-centers';
type NewEmployeeTab = 'personal' | 'employment' | 'salary' | 'medical';
type HrMasterRecordStatus = 'Active' | 'Inactive';

const PAYROLL_TAB_BY_SECTION: Partial<Record<HumanResourcesSection, PayrollTab>> = {
  'payroll-runs': 'runs',
  'payroll-master': 'master',
  analytics: 'analytics',
  'report-generator': 'report-generator',
  gosi: 'gosi',
  'payslip-mailer': 'payslip-mailer',
  'audit-log': 'audit-log',
  'cost-centers': 'cost-centers'
};

interface HrMasterDataRecord {
  code: string;
  arabicName: string;
  englishName: string;
  description: string;
  arabicDescription?: string;
  englishDescription?: string;
  status: HrMasterRecordStatus;
}

type HrMasterDataEditorMode = 'add' | 'edit' | null;

interface HrMasterDataCategory {
  key: string;
  title: string;
  icon: string;
  subtitle: string;
  count: number;
  records: HrMasterDataRecord[];
}

const HUMAN_RESOURCES_SECTIONS = new Set<string>([
  'dashboard',
  'directory',
  'payroll-runs',
  'payroll-master',
  'analytics',
  'report-generator',
  'self-service',
  'gosi',
  'payslip-mailer',
  'audit-log',
  'cost-centers',
  'alerts',
  'employee-profile',
  'onboarding',
  'recruitment',
  'offboarding',
  'master-data'
]);

function isHumanResourcesSection(section: string | null): section is HumanResourcesSection {
  return section !== null && HUMAN_RESOURCES_SECTIONS.has(section);
}

interface NewEmployeeForm {
  arabicFirstName: string;
  arabicLastName: string;
  englishFirstName: string;
  englishLastName: string;
  gender: 'Male' | 'Female' | '';
  dateOfBirth: string;
  nationality: string;
  nationalId: string;
  idExpiryDate: string;
  passportNumber: string;
  workEmail: string;
  mobileNumber: string;
  emergencyContact: string;
  jobTitle: string;
  department: string;
  directManager: string;
  project: string;
  status: EmployeeStatus;
  contractType: 'Permanent' | 'Fixed-term' | 'Part-time';
  contractStartDate: string;
  probationMonths: number;
  baseSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  educationAllowance: number;
  otherAllowances: number;
  bankName: string;
  iban: string;
  insuranceProvider: string;
  policyNumber: string;
  coverageCategory: string;
}

interface Employee {
  number: string;
  name: string;
  nationality: string;
  phone: string;
  jobTitle: string;
  department: string;
  project: string;
  manager: string;
  status: EmployeeStatus;
  attachments: number;
  contractType: 'Fixed-term' | 'Indefinite' | 'Part-time';
}

interface EmployeeProfile {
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

interface EmployeeDocument {
  type: string;
  fileName: string;
  uploadedAt: string;
  storageKey?: string;
  contentType?: string;
  sizeBytes?: number;
}

interface EmployeeTerminationRecord {
  terminationDate: string;
  reason: TerminationReason;
  notes: string;
  serviceYears: number | null;
  baseWage: number;
  endOfServiceBenefit: number | null;
}

type OffboardingDetailsTab = 'overview' | 'clearance' | 'settlement' | 'access' | 'archive';

interface OffboardingRequestRow {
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
  clearanceTasks?: OffboardingClearanceTask[];
  restorationReason?: string;
}

interface OffboardingClearanceTask {
  title: string;
  category: string;
  completed: boolean;
  verifiedBy: string;
  verifiedDate: string;
}

interface OffboardingClearanceCard {
  employee: string;
  requestNo: string;
  progress: number;
  completed: number;
  total: number;
  icon: string;
  group: string;
  tasks: OffboardingClearanceTask[];
}

interface OffboardingWizardClearanceTask {
  title: string;
  category: string;
  included: boolean;
}

interface OffboardingWizardDraft {
  employeeNumber: string;
  terminationType: string;
  noticePeriodDays: number;
  effectiveDate: string;
  lastWorkingDay: string;
  eosbOverride: number | null;
  reason: string;
  clearanceTasks: OffboardingWizardClearanceTask[];
  vacationDays: number;
  vacationPay: number;
  outstandingSalary: number;
  overtimePay: number;
  deductions: number;
  otherPayments: number;
  notes: string;
}

interface OffboardingAccessService {
  name: string;
  description: string;
  active: boolean;
  revokedDescription?: string;
}

type OffboardingAccessStatus = 'Active' | 'Revoked';
type OffboardingAccessServiceKey = 'erp' | 'email' | 'projectFiles';

interface OffboardingAccessRow {
  employee: string;
  requestNo: string;
  lastDay: string;
  erp: OffboardingAccessStatus;
  email: OffboardingAccessStatus;
  projectFiles: OffboardingAccessStatus;
  overall: 'ACTIVE' | 'FULLY REVOKED';
  statusClass: string;
}

interface OffboardingArchiveRow {
  requestNo: string;
  employee: string;
  employeeMeta: string;
  archivedAt: string;
  totalSettlement: number;
  reason: string;
  action: 'Restore';
}

interface OffboardingSettlementRow {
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

interface EmployeeProfileAuditEntry {
  action: string;
  performedBy: string;
  timestamp: string;
}

interface OnboardingTask {
  id: string;
  title: string;
  employeeName: string;
  dueDate: string;
  completed: boolean;
}

interface Department {
  name: string;
  count: number;
}

interface ExpiringContract {
  number: string;
  name: string;
  jobTitle: string;
  contractEnd: string;
}

interface PayrollRun {
  period: string;
  runId: string;
  grossPay: number;
  deductions: number;
  processedDate: string;
  status?: 'Completed' | 'Posted';
  glStatus?: 'Draft GL' | 'Sent to GL';
}

interface PayrollProcessingEntry {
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

interface PayrollProcessingDraft {
  runId: string;
  notes: string;
  entries: PayrollProcessingEntry[];
}

interface PayrollRunEntry {
  employee: PayrollRecord;
  baseSalary: number;
  allowances: number;
  overtime: number;
  gross: number;
  gosi: number;
  loansAndDeductions: number;
  netPay: number;
}

interface PayrollJournalEntry {
  code: string;
  accountName: string;
  description: string;
  debit: number;
  credit: number;
}

interface PayrollCostAllocation {
  name: string;
  employeeCount: number;
  employerCost: number;
  share: number;
}

interface WpsExportRecord {
  employeeId: string;
  name: string;
  nationalId: string;
  iban: string;
  bankCode: 'RJHI' | 'RIBL';
  basic: number;
  housing: number;
  otherEarnings: number;
  deductions: number;
  netPay: number;
}

interface PayrollRegisterRow extends WpsExportRecord {
  rowNumber: number;
  department: string;
  transport: number;
  overtime: number;
  gosi: number;
  loanDeductions: number;
  gross: number;
}

interface PayrollRecord extends Employee {
  arabicName: string;
  baseSalary: number;
  allowances: number;
  fixedDeductions: number;
  gosiMonthly: number;
  gosiNumber: string | null;
}

type PayrollBonusStatus = 'Included' | 'Pending';

interface PayrollBonusRecord {
  id: number;
  employeeId: string;
  title: string;
  type: string;
  amount: number;
  date: string;
  status: PayrollBonusStatus;
}

interface PayrollUnpaidLeaveRecord {
  employeeId: string;
  startDate: string;
  endDate: string;
  days: number;
  deduction: number;
  status: 'Approved';
}

interface PayrollAttendanceAdjustment {
  employeeId: string;
  overtimeHours: number;
  absenceDays: number;
  lateDays: number;
  netAdjustment: number;
}

type PayrollMasterEditorTab = 'compensation' | 'deductions' | 'loans' | 'social-insurance' | 'end-of-service';

interface PayrollMasterLineItem {
  id: number;
  title: string;
  amount: number;
  effectiveDate: string;
}

interface PayrollMasterLoan {
  type: 'Loan' | 'Advance';
  principal: number;
  monthlyInstallment: number;
  purpose: string;
}

interface PayrollMasterGosiData {
  enabled: boolean;
  number: string;
  subjectSalary: number;
}

interface PayrollMasterEditDraft {
  employeeId: string;
  baseSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: PayrollMasterLineItem[];
  fixedDeductions: PayrollMasterLineItem[];
  loans: PayrollMasterLoan[];
  gosi: PayrollMasterGosiData;
  eosStartDate: string;
}

interface PayrollSalaryHistoryEntry {
  title: string;
  effectiveDate: string;
  baseSalary: number;
  housingAllowance: number;
  approvedBy: string;
}

interface AnalyticsBar {
  label: string;
  value: number;
  color: string;
}

type AnalyticsTrendSeries = 'employerCost' | 'grossPay' | 'netPay';
type AnalyticsBarChart = 'department' | 'project' | 'role';

interface PayrollTrendPoint {
  month: string;
  employerCost: number;
  grossPay: number;
  netPay: number;
  x: number;
  employerY: number;
  grossY: number;
  netY: number;
}

interface PayrollReportRow extends PayrollRecord {
  housing: number;
  transport: number;
  overtime: number;
  gross: number;
  employeeGosi: number;
  totalDeductions: number;
  netPay: number;
  employerGosi: number;
  eosAccrual: number;
}

interface Payslip {
  period: string;
  payDate: string;
  basic: number;
  allowances: number;
  deductions: number;
  netSalary: number;
}

interface PayrollEmployeePayslip {
  employeeId: string;
  name: string;
  jobTitle: string;
  department: string;
  bankName: string;
  iban: string;
  period: string;
  payDate: string;
  basic: number;
  housing: number;
  transport: number;
  otherAllowances: number;
  bonus: number;
  gross: number;
  gosi: number;
  fixedDeductions: number;
  deductions: number;
  netPay: number;
}

interface GosiContribution {
  employee: PayrollRecord;
  contributorySalary: number;
  employeeShare: number;
  employerShare: number;
}

const GOSI_PAYMENT_REGISTRATION_NUMBERS: Record<string, string> = {
  'EMP-2026-001': '3094829101',
  'EMP-2026-002': '3048291022',
  'EMP-2026-003': '3092837465',
  'EMP-2026-004': '3073829102',
  'EMP-2026-005': '7029810293',
  'EMP-2026-006': '3064738291',
  'EMP-2026-007': '7038192039',
  'EMP-2026-008': '7025910293',
  'EMP-2026-009': '7026810293',
  'EMP-2026-010': '7027710293',
  'EMP-2026-011': '3088776655',
  'EMP-2026-012': '3055443322',
  'EMP-2026-013': '3033221100',
  'EMP-2026-014': '7028810293',
  'EMP-2026-015': '3022114455',
  'EMP-2026-016': '3011998877',
  'EMP-2026-017': '7024710293',
  'EMP-2026-018': '3099887766',
  'EMP-2026-024': '3044556677',
  'EMP-2026-025': '3066554433',
  'EMP-2026-026': '3077112233',
  'EMP-2026-027': '7029910283',
  'EMP-2026-028': '7028819203',
  'EMP-2026-029': '3044332211',
  'EMP-2026-030': '3088990011'
};

const GOSI_NATIONALITY_LABELS: Record<string, string> = {
  'Saudi Arabia': 'السعودية (Saudi Arabia)',
  Egypt: 'مصر (Egypt)',
  India: 'الهند (India)',
  Pakistan: 'باكستان (Pakistan)',
  Philippines: 'الفلبين (Philippines)',
  Sudan: 'السودان (Sudan)',
  Jordan: 'الأردن (Jordan)',
  'Not specified': 'غير محدد (Not specified)'
};

const ENGLISH_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

interface PayslipDelivery {
  employeeNumber: string;
  recipient: string;
  email: string;
  subject: string;
  sentTimestamp: string;
  status: 'Delivered' | 'Pending';
}

const PAYSLIP_MAILER_RECIPIENTS: Omit<PayslipDelivery, 'subject' | 'sentTimestamp' | 'status'>[] = [
  { employeeNumber: 'EMP-001', recipient: 'م. خالد عبدالرحمن', email: 'k.abdulrahman@company.sa' },
  { employeeNumber: 'EMP-002', recipient: 'سارة المنصور', email: 's.almansour@company.sa' },
  { employeeNumber: 'EMP-003', recipient: 'طارق الزهراني', email: 't.alzahrani@company.sa' },
  { employeeNumber: 'EMP-004', recipient: 'جون سميث (John Smith)', email: 'j.smith@company.sa' },
  { employeeNumber: 'EMP-005', recipient: 'فهد المطيري', email: 'f.almutairi@company.sa' },
  { employeeNumber: 'EMP-006', recipient: 'د. يوسف العلي', email: 'y.alali@company.sa' }
];

interface PayrollAuditEvent {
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

interface CostCenter {
  code: string;
  name: string;
  headcount: number;
  directGrossPay: number;
  employerCost: number;
}

interface CostCenterRunOption {
  period: string;
  employerCost: number;
}

type AlertSeverity = 'Critical' | 'Warning' | 'Informational';
type ExpiryAlertStatus = 'Pending' | 'Acknowledged' | 'Resolved';
const ALERT_TRIGGERED_AT = '2026-08-16 08:30';

interface ExpiryAlert {
  id: string;
  employee: Employee;
  type: string;
  expiryDate: string;
  triggeredAt: string;
  daysLeft: number;
  severity: AlertSeverity;
  status: ExpiryAlertStatus;
  message: string;
}

interface ExpiryAlertSeed {
  employeeNumber: string;
  employeeName: string;
  type: string;
  expiryDate: string;
  daysLeft: number;
  severity: 'Warning' | 'Informational';
  status: ExpiryAlertStatus;
}

const WARNING_EXPIRY_ALERTS: ExpiryAlertSeed[] = [
  { employeeNumber: 'EMP-2026-024', employeeName: 'ياسر بن فهد الحربي', type: 'Contract Expiry', expiryDate: '2026-08-25', daysLeft: 8, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-011', employeeName: 'سارة بنت صالح الغامدي', type: 'Driving License Expiry', expiryDate: '2026-08-28', daysLeft: 11, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-008', employeeName: 'محمد عثمان خان', type: 'Iqama Expiry', expiryDate: '2026-08-30', daysLeft: 13, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-005', employeeName: 'م. محمود إبراهيم عفيفي', type: 'Probation End', expiryDate: '2026-09-01', daysLeft: 15, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-007', employeeName: 'راجش كومار شارما', type: 'Driving License Expiry', expiryDate: '2026-09-01', daysLeft: 15, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-015', employeeName: 'المحامي بدر بن تركي العنزي', type: 'Contract Expiry', expiryDate: '2026-09-01', daysLeft: 15, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-015', employeeName: 'المحامي بدر بن تركي العنزي', type: 'Work License Expiry', expiryDate: '2026-09-01', daysLeft: 15, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-009', employeeName: 'ماريا كريستينا سانتوس', type: 'Passport Expiry', expiryDate: '2026-09-02', daysLeft: 16, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-016', employeeName: 'تركي بن عائض الحارثي', type: 'Iqama Expiry', expiryDate: '2026-09-04', daysLeft: 18, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-007', employeeName: 'راجش كومار شارما', type: 'Iqama Expiry', expiryDate: '2026-09-05', daysLeft: 19, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-007', employeeName: 'راجش كومار شارما', type: 'National ID Expiry', expiryDate: '2026-09-05', daysLeft: 19, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-010', employeeName: 'م. طارق أحمد عثمان', type: 'Medical Insurance Expiry', expiryDate: '2026-09-05', daysLeft: 19, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-012', employeeName: 'م. خالد بن ناصر الدوسري', type: 'National ID Expiry', expiryDate: '2026-09-08', daysLeft: 22, severity: 'Warning', status: 'Acknowledged' },
  { employeeNumber: 'EMP-2026-013', employeeName: 'م. ريم بنت عبدالعزيز المطيري', type: 'Professional Cert Expiry', expiryDate: '2026-09-10', daysLeft: 24, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-014', employeeName: 'م. سامح عبدالمجيد مرسي', type: 'Contract Expiry', expiryDate: '2026-09-12', daysLeft: 26, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-018', employeeName: 'أمل بنت فهد الزهراني', type: 'Passport Expiry', expiryDate: '2026-09-14', daysLeft: 28, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-007', employeeName: 'راجش كومار شارما', type: 'Contract Expiry', expiryDate: '2026-09-15', daysLeft: 29, severity: 'Warning', status: 'Pending' },
  { employeeNumber: 'EMP-2026-019', employeeName: 'علي السيد حسن', type: 'Medical Insurance Expiry', expiryDate: '2026-09-15', daysLeft: 29, severity: 'Warning', status: 'Pending' }
];

const INFORMATIONAL_EXPIRY_ALERTS: ExpiryAlertSeed[] = [
  { employeeNumber: 'EMP-2026-002', employeeName: 'م. فهد بن خالد العتيبي', type: 'Work License Expiry', expiryDate: '2026-10-01', daysLeft: 45, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-013', employeeName: 'م. ريم بنت عبدالعزيز المطيري', type: 'Medical Insurance Expiry', expiryDate: '2026-10-12', daysLeft: 56, severity: 'Informational', status: 'Acknowledged' },
  { employeeNumber: 'EMP-2026-001', employeeName: 'سليمان بن عبدالمجيد الراجحي', type: 'National ID Expiry', expiryDate: '2026-10-15', daysLeft: 59, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-009', employeeName: 'ماريا كريستينا سانتوس', type: 'National ID Expiry', expiryDate: '2026-10-18', daysLeft: 62, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-011', employeeName: 'سارة بنت صالح الغامدي', type: 'Work License Expiry', expiryDate: '2026-10-22', daysLeft: 66, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-005', employeeName: 'م. محمود إبراهيم عفيفي', type: 'Contract Expiry', expiryDate: '2026-10-30', daysLeft: 74, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-006', employeeName: 'عبدالمجيد بن سعد الشهري', type: 'Professional Cert Expiry', expiryDate: '2026-11-05', daysLeft: 80, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-010', employeeName: 'م. طارق أحمد عثمان', type: 'Passport Expiry', expiryDate: '2026-11-12', daysLeft: 87, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-014', employeeName: 'م. سامح عبدالمجيد مرسي', type: 'Driving License Expiry', expiryDate: '2026-11-15', daysLeft: 90, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-012', employeeName: 'م. خالد بن ناصر الدوسري', type: 'Contract Expiry', expiryDate: '2026-11-20', daysLeft: 95, severity: 'Informational', status: 'Pending' },
  { employeeNumber: 'EMP-2026-015', employeeName: 'المحامي بدر بن تركي العنزي', type: 'Professional Cert Expiry', expiryDate: '2026-12-01', daysLeft: 106, severity: 'Informational', status: 'Pending' }
];

const ALERT_TYPE_ARABIC_DESCRIPTIONS: Record<string, string> = {
  'Iqama Expiry': 'إقامة الموظف',
  'Passport Expiry': 'جواز سفر الموظف',
  'Work License Expiry': 'رخصة العمل للموظف',
  'Contract Expiry': 'عقد العمل',
  'Medical Insurance Expiry': 'التأمين الطبي للموظف',
  'Driving License Expiry': 'رخصة القيادة للموظف',
  'Professional Cert Expiry': 'الشهادة المهنية للموظف',
  'Probation End': 'فترة التجربة للموظف',
  'National ID Expiry': 'الهوية الوطنية للموظف'
};

interface AlertCalendarDay {
  date: string;
  day: number;
  alerts: ExpiryAlert[];
}

interface AlertEmailLog {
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

type RecruitmentTab = 'dashboard' | 'requisitions' | 'candidates' | 'onboarding' | 'analytics';
type RequisitionStatus = 'Draft' | 'Submitted' | 'Approved' | 'Published' | 'Closed' | 'Rejected';
type RequisitionReason = 'New' | 'Expansion' | 'Replacement' | 'New Project' | 'Seasonal';
type CandidateStatus = 'Applied' | 'Screened' | 'Interviewed' | 'Offered' | 'Hired' | 'Rejected';
type RecruitmentTaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Skipped';

interface JobRequisition {
  id: string;
  title: string;
  department: string;
  positions: number;
  priority: 'High' | 'Medium' | 'Low';
  status: RequisitionStatus;
  requestedBy: string;
  salary: number;
  experience: string;
  requestedDate: string;
  approvedDate?: string;
  publishedDate?: string;
  filled: number;
  project?: string;
  reason?: RequisitionReason;
  reasonDescription?: string;
  qualifications?: string[];
  skills?: string[];
  notes?: string;
}

interface JobRequisitionEditDraft {
  id: string;
  title: string;
  department: string;
  project: string;
  positions: number;
  priority: 'High' | 'Medium' | 'Low';
  experience: number;
  reason: RequisitionReason;
  reasonDescription: string;
  salary: number;
  qualifications: string[];
  skills: string[];
  notes: string;
}

interface RecruitmentCandidate {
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
  status: CandidateStatus;
  rating: number;
}

type InitialCandidateStatus = 'Applied' | 'Screened' | 'Interviewed';

interface RecruitmentCandidateDraft {
  requisitionId: string;
  name: string;
  email: string;
  phone: string;
  nationality: string;
  currentJob: string;
  currentCompany: string;
  experience: number;
  qualifications: string[];
  status: InitialCandidateStatus;
  rating: number;
  cvFileName: string;
  panelNotes: string;
}

interface RecruitmentOnboardingTask {
  id: string;
  title: string;
  description: string;
  employeeName: string;
  employeeJob: string;
  category: 'Document' | 'Account' | 'Equipment' | 'Training' | 'Other';
  dueDate: string;
  assignedTo: string;
  status: RecruitmentTaskStatus;
}

interface RecruitmentDepartmentMetric {
  name: string;
  total: number;
  filled: number;
}

@Component({
  selector: 'app-human-resources',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './human-resources.component.html',
  styleUrls: [
    './human-resources.component.scss',
    './human-resources-employee-profile.scss'
  ]
})
export class HumanResourcesComponent implements DoCheck, OnDestroy {
  private readonly activeSectionStorageKey = 'human-resources.active-section';
  private currentSection: HumanResourcesSection = this.loadStoredSection();
  activePayrollTab: PayrollTab = 'runs';
  selectedPayrollRun: PayrollRun | null = null;
  payrollRunDetailTab: 'employees' | 'journal' | 'allocation' = 'employees';
  payrollRunSearchTerm = '';
  payrollRunActionMessage = '';
  payrollRunListActionMessage = '';
  selectedPayrollPreviewRun: PayrollRun | null = null;
  isWpsExportModalOpen = false;
  wpsExportCopyMessage = '';
  isGosiPaymentModalOpen = false;
  gosiPaymentFileCopyMessage = '';
  isPayrollRegisterModalOpen = false;
  isPayrollReadinessModalOpen = false;
  isPayrollAttendanceModalOpen = false;
  isPayrollBonusesModalOpen = false;
  isPayrollUnpaidLeaveModalOpen = false;
  isPayrollMasterEditorOpen = false;
  payrollHistoryEmployee: PayrollRecord | null = null;
  payrollBreakdownEmployee: PayrollRecord | null = null;
  payrollMasterEditorTab: PayrollMasterEditorTab = 'compensation';
  payrollMasterEditorDraft: PayrollMasterEditDraft | null = null;
  payrollMasterEditorMessage = '';
  payrollMasterAllowanceTitle = '';
  payrollMasterAllowanceAmount = 0;
  payrollMasterDeductionTitle = '';
  payrollMasterDeductionAmount = 0;
  payrollMasterLoanType: 'Loan' | 'Advance' = 'Loan';
  payrollMasterLoanPrincipal = 10000;
  payrollMasterLoanInstallment = 1000;
  payrollMasterLoanPurpose = '';
  private readonly payrollMasterAllowanceItemsByEmployee: Record<string, PayrollMasterLineItem[]> = {};
  private readonly payrollMasterDeductionItemsByEmployee: Record<string, PayrollMasterLineItem[]> = {};
  private readonly payrollMasterLoansByEmployee: Record<string, PayrollMasterLoan[]> = {};
  private readonly payrollMasterGosiByEmployee: Record<string, PayrollMasterGosiData> = {
    'EMP-2026-001': { enabled: true, number: '3094829101', subjectSalary: 45000 }
  };
  private readonly payrollMasterHousingByEmployee: Record<string, number> = {};
  private readonly payrollMasterTransportByEmployee: Record<string, number> = {};
  private readonly payrollMasterEosStartDates: Record<string, string> = {};
  private readonly payrollSalaryHistoryByEmployee: Record<string, PayrollSalaryHistoryEntry[]> = {
    'EMP-2026-001': [
      { title: 'Initial Salary Setup', effectiveDate: '2018-01-01', baseSalary: 55250, housingAllowance: 13813, approvedBy: 'مدير الموارد البشرية' },
      { title: 'Annual Salary Revision', effectiveDate: '2024-01-01', baseSalary: 61750, housingAllowance: 15438, approvedBy: 'الرئيس التنفيذي' },
      { title: 'Current Compensation Structure Approved', effectiveDate: '2025-06-01', baseSalary: 65000, housingAllowance: 16250, approvedBy: 'لجنة الأجور والمكافآت' }
    ]
  };
  isPayrollProcessingWizardOpen = false;
  payrollMasterActionMessage = '';
  attendanceEmployeeId = 'EMP-2026-001';
  attendanceOvertimeHours = 0;
  attendanceAbsenceDays = 0;
  attendanceLateDays = 0;
  attendanceValidationMessage = '';
  readonly payrollAttendanceAdjustments: PayrollAttendanceAdjustment[] = [];
  bonusEmployeeId = 'EMP-2026-001';
  bonusType = 'Performance';
  bonusTitle = '';
  bonusAmount = 5000;
  bonusValidationMessage = '';
  readonly payrollBonusTypes = ['Performance', 'Annual', 'Project', 'Special'];
  readonly payrollBonuses: PayrollBonusRecord[] = [
    { id: 1, employeeId: 'EMP-2026-001', title: 'مكافأة الأداء السنوي التنفيذي', type: 'Annual', amount: 150000, date: '15-01-2026', status: 'Included' },
    { id: 2, employeeId: 'EMP-2026-002', title: 'مكافأة إنجاز مرحلة المشروع الأولي', type: 'Project', amount: 20000, date: '01-02-2026', status: 'Pending' },
    { id: 3, employeeId: 'EMP-2026-003', title: 'مكافأة أداء قسم الموارد البشرية', type: 'Performance', amount: 15000, date: '15-01-2026', status: 'Included' },
    { id: 4, employeeId: 'EMP-2026-006', title: 'مكافأة تميز المشتريات لتوريدات نيوم', type: 'Project', amount: 8000, date: '20-01-2026', status: 'Included' },
    { id: 5, employeeId: 'EMP-2026-028', title: 'مكافأة الإقفال المالي السنوي', type: 'Annual', amount: 5000, date: '10-01-2026', status: 'Included' },
    { id: 6, employeeId: 'EMP-2026-009', title: 'مكافأة الجهد المتميز في تنظيم الاجتماعات', type: 'Performance', amount: 3000, date: '25-01-2026', status: 'Included' },
    { id: 7, employeeId: 'EMP-2026-017', title: 'مكافأة ضبط جودة صب خرسانات القواعد', type: 'Project', amount: 6000, date: '01-02-2026', status: 'Pending' },
    { id: 8, employeeId: 'EMP-2026-012', title: 'مكافأة السلامة والالتزام بالموقع', type: 'Performance', amount: 7500, date: '15-01-2026', status: 'Included' },
    { id: 9, employeeId: 'EMP-2026-011', title: 'مكافأة اعتماد مستخلص العميل الكبير', type: 'Project', amount: 8500, date: '20-01-2026', status: 'Included' },
    { id: 10, employeeId: 'EMP-2026-017', title: 'مكافأة تسوية نزاع قضائي مع مقاول باطن', type: 'Special', amount: 18000, date: '01-02-2026', status: 'Pending' },
    { id: 11, employeeId: 'EMP-2026-009', title: 'مكافأة إتمام صب خرسانة الممر المالي', type: 'Project', amount: 2500, date: '15-01-2026', status: 'Included' },
    { id: 12, employeeId: 'EMP-2026-004', title: 'عمولة فوز مناقصة مشروع المطار', type: 'Project', amount: 25000, date: '30-01-2026', status: 'Included' },
    { id: 13, employeeId: 'EMP-2026-007', title: 'مكافأة ربط الشبكة المركزية بالمواقع', type: 'Project', amount: 8000, date: '15-01-2026', status: 'Included' },
    { id: 14, employeeId: 'EMP-2026-016', title: 'مكافأة إنجاز دراسة مشروع نيوم', type: 'Project', amount: 12000, date: '18-01-2026', status: 'Included' },
    { id: 15, employeeId: 'EMP-2026-010', title: 'مكافأة الرفع المساحي الدقيق للطريق', type: 'Performance', amount: 3500, date: '22-01-2026', status: 'Included' },
    { id: 16, employeeId: 'EMP-2026-015', title: 'مكافأة اجتياز الفحص الفني للهيئة بدون ملاحظات', type: 'Performance', amount: 10000, date: '28-01-2026', status: 'Included' }
  ];
  unpaidLeaveEmployeeId = 'EMP-2026-001';
  unpaidLeaveStartDate = this.getLocalDateInputValue();
  unpaidLeaveEndDate = this.getLocalDateInputValue();
  unpaidLeaveDays = 1;
  unpaidLeaveValidationMessage = '';
  readonly payrollUnpaidLeaves: PayrollUnpaidLeaveRecord[] = [
    { employeeId: 'EMP-2026-009', startDate: '2026-08-10', endDate: '2026-08-12', days: 2, deduction: 678, status: 'Approved' },
    { employeeId: 'EMP-2026-017', startDate: '2026-08-01', endDate: '2026-08-05', days: 5, deduction: 1592, status: 'Approved' },
    { employeeId: 'EMP-2026-027', startDate: '2026-08-05', endDate: '2026-08-07', days: 3, deduction: 943, status: 'Approved' }
  ];
  payrollWizardStep = 1;
  payrollWizardYear = '2026';
  payrollWizardMonth = '7';
  payrollWizardNotes = '';
  payrollWizardEntries: PayrollProcessingEntry[] = [];
  payrollWizardEditingEmployeeId: string | null = null;
  payrollWizardMessage = '';
  payrollWizardValidationMessage = '';
  payrollWizardResult: 'Draft' | 'Posted' | null = null;
  payrollProcessingDrafts: PayrollProcessingDraft[] = [];
  selectedHrMasterCategoryKey = 'departments';
  offboardingTab: 'dashboard' | 'requests' | 'clearance' | 'settlements' | 'access-control' | 'archive' = 'dashboard';
  offboardingPage = 1;
  offboardingRequestSearch = '';
  offboardingRequestTypeFilter = 'All Termination Types';
  offboardingRequestStatusFilter = 'All Statuses';
  offboardingClearanceSearch = '';
  expandedOffboardingClearanceRequestNo: string | null = null;
  offboardingAccessSearch = '';
  selectedOffboardingAccessRequestNos = new Set<string>();
  offboardingAccessNotification = '';
  private offboardingAccessNotificationTimeout: ReturnType<typeof setTimeout> | null = null;
  masterDataSearch = '';
  masterDataSuccessMessage = '';
  masterDataEditorMode: HrMasterDataEditorMode = null;
  masterDataEditingRecord: HrMasterDataRecord | null = null;
  masterDataDraft: HrMasterDataRecord = this.createHrMasterDataDraft();
  masterDataFormError = '';
  masterDataDeleteTarget: HrMasterDataRecord | null = null;
  private masterDataSuccessTimeout: ReturnType<typeof setTimeout> | null = null;
  offboardingArchiveSearch = '';
  isOffboardingRestoreDialogOpen = false;
  offboardingRestoreRequestNo: string | null = null;
  offboardingRestoreReason = '';
  offboardingRestoreMessage = '';
  offboardingSettlementStatusFilter: 'All' | 'Paid' | 'Unpaid' = 'All';
  isKsaEosbFormulaOpen = false;
  offboardingSettlementExportMessage = '';
  isOffboardingWizardOpen = false;
  offboardingWizardStep = 1;
  offboardingWizardMessage = '';
  offboardingSubmissionMessage = '';
  offboardingWizardRequestNo: string | null = null;
  offboardingWizardDraft: OffboardingWizardDraft = this.createOffboardingWizardDraft();
  readonly offboardingTerminationTypes = [
    'Resignation',
    'Company Termination',
    'End Of Contract',
    'Other {Retirement/Mutual}'
  ];
  private readonly offboardingWizardClearanceTemplates: OffboardingWizardClearanceTask[] = [
    { title: 'تسليم جهاز المحمول (اللابتوب) والملحقات والشواحن', category: 'Equipment', included: true },
    { title: 'تسليم بطاقة الموظف التعريفية وتصاريح المبنى والمواقف', category: 'Security', included: true },
    { title: 'إبراء ذمة من السلف والعهود المالية الشخصية أو الميدانية', category: 'Financial', included: true },
    { title: 'تسليم جميع الملفات الوظيفية والوثائق والمفاتيح الخاصة بالقسم', category: 'Document', included: true },
    { title: 'تعطيل حساب الموظف في البريد الإلكتروني والأنظمة وشبكة VPN', category: 'IT', included: true },
    { title: 'تسليم سيارة الشركة أو حافلة النقل إن وجدت بحالة سليمة', category: 'Vehicle', included: true },
    { title: 'إلغاء التغطية التأمينية وإعادة بطاقات التأمين الصحي للموارد البشرية', category: 'Other', included: true }
  ];
  selectedOffboardingRequest: OffboardingRequestRow | null = null;
  activeOffboardingDetailsTab: OffboardingDetailsTab = 'overview';
  offboardingClearanceTasks: OffboardingClearanceTask[] = [];
  offboardingAccessServices: OffboardingAccessService[] = [];
  offboardingArchiveNote = '';
  offboardingArchiveMessage = '';
  activeAnalyticsView: 'dashboard' | 'report-generator' = 'dashboard';
  selectedAnalyticsMonthIndex: number | null = null;
  hoveredAnalyticsBar: { chart: AnalyticsBarChart; bar: AnalyticsBar; index: number } | null = null;
  activeSelfServiceTab: 'home' | 'payslips' | 'leave' | 'profile' = 'home';
  activeAlertsView: 'dashboard' | 'calendar' | 'email' | 'rules' = 'dashboard';
  activeRecruitmentTab: RecruitmentTab = 'dashboard';
  isNewEmployeeModalOpen = false;
  editingEmployeeNumber: string | null = null;
  isDirectoryAttachmentsModalOpen = false;
  directoryAttachmentEmployeeNumber: string | null = null;
  directoryAttachmentCategory = 'Employment Contract';
  directoryAttachmentFileName = '';
  directoryAttachmentMessage = '';
  directoryAttachmentFile: File | null = null;
  activeNewEmployeeTab: NewEmployeeTab = 'personal';
  newEmployeeForm: NewEmployeeForm = this.createNewEmployeeForm();
  newEmployeeFormMessage = '';
  employeeActionMessage = '';
  recruitmentSearchTerm = '';
  recruitmentDepartmentFilter = '';
  recruitmentRequisitionStatusFilter = '';
  recruitmentPriorityFilter = '';
  candidateRequisitionFilter = '';
  candidateStatusFilter = '';
  candidateRatingFilter = '';
  onboardingEmployeeFilter = '';
  onboardingCategoryFilter = '';
  recruitmentModal: 'candidate' | 'onboarding-task' | null = null;
  newCandidateDraft: RecruitmentCandidateDraft = {
    requisitionId: '',
    name: '',
    email: '',
    phone: '',
    nationality: 'Saudi',
    currentJob: '',
    currentCompany: '',
    experience: 3,
    qualifications: ['Bachelor Degree'],
    status: 'Applied',
    rating: 4,
    cvFileName: '',
    panelNotes: ''
  };
  newCandidateQualificationInput = '';
  selectedRecruitmentCandidate: RecruitmentCandidate | null = null;
  requisitionDetails: JobRequisition | null = null;
  requisitionEditDraft: JobRequisitionEditDraft | null = null;
  isCreatingRequisition = false;
  requisitionEditMessage = '';
  requisitionQualificationInput = '';
  requisitionSkillInput = '';
  editingCandidateRating = false;
  candidateRatingDraft = 0;
  candidateNotesDraft = '';
  interviewScheduleCandidate: RecruitmentCandidate | null = null;
  interviewDateTime = '2026-08-20T10:00';
  interviewType: 'In-Person' | 'Video Call' | 'Phone Call' = 'In-Person';
  interviewLocation = 'Main Conference Room - Floor 3';
  videoMeetingLink = 'https://meet.google.com/';
  interviewPanelMembers = ['مدير المشروع (م. أحمد كمال)', 'مدير الموارد البشرية (نورة الشهري)'];
  interviewPanelInput = '';
  interviewNotes = '';
  offerCandidate: RecruitmentCandidate | null = null;
  offerTab: 'details' | 'preview' = 'details';
  offerSalary = 15000;
  offerStartDate = '2026-09-01';
  offerExpiryDate = '2026-08-25';
  offerBenefits = {
    medical: true,
    housing: true,
    transport: true,
    bonus: false,
    tickets: true,
    vehicle: false
  };
  recruitmentActionMessage = '';
  newOnboardingTaskTitle = '';
  newOnboardingTaskDescription = '';
  newOnboardingTaskEmployee = '';
  newOnboardingTaskCategory: 'Document' | 'Account' | 'Equipment' | 'Training' | 'Other' = 'Document';
  newOnboardingTaskDueDate = '2026-08-20';
  newOnboardingTaskAssignedTo = 'HR Manager';
  activeProfileTab: 'personal' | 'employment' | 'financial' | 'medical' | 'qualifications' | 'documents' | 'audit' = 'personal';
  readonly hrMasterDataCategories: HrMasterDataCategory[] = [
    { key: 'departments', title: 'Departments & Org Units', icon: 'business', subtitle: 'Configure main departments, divisions, and corporate units', count: 9, records: [
      { code: 'ENG', arabicName: 'الهندسة والتطوير', englishName: 'Engineering & Development', description: 'No custom description', status: 'Active' },
      { code: 'PMO', arabicName: 'إدارة المشاريع والمشاريع', englishName: 'Projects & Operations', description: 'No custom description', status: 'Active' },
      { code: 'FIN', arabicName: 'المحاسبة والمالية', englishName: 'Finance & Accounting', description: 'No custom description', status: 'Active' },
      { code: 'HR', arabicName: 'الموارد البشرية والإدارة', englishName: 'Human Resources & Admin', description: 'No custom description', status: 'Active' },
      { code: 'PROC', arabicName: 'المشتريات وسلسلة الإمداد', englishName: 'Procurement & Supply Chain', description: 'No custom description', status: 'Active' },
      { code: 'OM', arabicName: 'التشغيل والصيانة', englishName: 'Operations & Maintenance', description: 'No custom description', status: 'Active' },
      { code: 'SBD', arabicName: 'المبيعات وتطوير الأعمال', englishName: 'Sales & Business Development', description: 'No custom description', status: 'Active' },
      { code: 'HSE', arabicName: 'السلامة والصحة المهنية', englishName: 'Health, Safety & Environment', description: 'No custom description', status: 'Active' },
      { code: 'LEG', arabicName: 'الشؤون القانونية والحوكمة', englishName: 'Legal & Governance', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'job-titles', title: 'Job Titles & Designations', icon: 'work', subtitle: 'Approved corporate job titles and positional designations', count: 10, records: [
      { code: 'EXE-01', arabicName: 'الرئيس التنفيذي', englishName: 'Chief Executive Officer', description: 'No custom description', status: 'Active' },
      { code: 'HR-01', arabicName: 'مدير الموارد البشرية', englishName: 'HR Manager', description: 'No custom description', status: 'Active' },
      { code: 'PM-01', arabicName: 'مدير مشروع', englishName: 'Site Project Manager', description: 'No custom description', status: 'Active' },
      { code: 'ENG-01', arabicName: 'مهندس مدني أول', englishName: 'Senior Civil Engineer', description: 'No custom description', status: 'Active' },
      { code: 'FIN-01', arabicName: 'محاسب أول', englishName: 'Senior Accountant', description: 'No custom description', status: 'Active' },
      { code: 'PROC-01', arabicName: 'أخصائي مشتريات وتوريد', englishName: 'Procurement Specialist', description: 'No custom description', status: 'Active' },
      { code: 'HSE-01', arabicName: 'مفتش سلامة وصحة مهنية', englishName: 'HSE Officer', description: 'No custom description', status: 'Active' },
      { code: 'LEG-01', arabicName: 'محامٍ', englishName: 'Legal Counsel', description: 'No custom description', status: 'Active' },
      { code: 'ENG-02', arabicName: 'مهندس معماري', englishName: 'Architectural Engineer', description: 'No custom description', status: 'Active' },
      { code: 'IT-01', arabicName: 'IT مسؤول تقنية المعلومات', englishName: 'IT Specialist', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'employment-contracts', title: 'Employment & Contract Types', icon: 'article', subtitle: 'Contract classification (Permanent, Fixed-term, Probation, Part-time)', count: 5, records: [
      { code: 'FT-PERM', arabicName: 'عقد دائم', englishName: 'Full-Time Permanent', description: 'No custom description', status: 'Active' },
      { code: 'FT-FIX', arabicName: 'عقد محدود', englishName: 'Fixed-Term Contract', description: 'No custom description', status: 'Active' },
      { code: 'PROB', arabicName: 'فترة تجربة واختبار', englishName: 'Probationary Period', description: 'No custom description', status: 'Active' },
      { code: 'PT', arabicName: 'عقد جزئي', englishName: 'Part-Time Contract', description: 'No custom description', status: 'Active' },
      { code: 'OUT', arabicName: 'عقد مقاول / بائع', englishName: 'Subcontractor / Outsource', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'nationalities', title: 'Nationalities & Residency Categories', icon: 'public', subtitle: 'Nationalities and Saudization Nitaqat compliance mappings', count: 8, records: [
      { code: 'SA', arabicName: 'المملكة العربية السعودية', englishName: 'Saudi Arabia', description: 'No custom description', status: 'Active' },
      { code: 'EG', arabicName: 'جمهورية مصر العربية', englishName: 'Egypt', description: 'No custom description', status: 'Active' },
      { code: 'IN', arabicName: 'جمهورية الهند', englishName: 'India', description: 'No custom description', status: 'Active' },
      { code: 'PK', arabicName: 'باكستان', englishName: 'Pakistan', description: 'No custom description', status: 'Active' },
      { code: 'PH', arabicName: 'الفلبين', englishName: 'Philippines', description: 'No custom description', status: 'Active' },
      { code: 'SD', arabicName: 'السودان', englishName: 'Sudan', description: 'No custom description', status: 'Active' },
      { code: 'JO', arabicName: 'الأردن', englishName: 'Jordan', description: 'No custom description', status: 'Active' },
      { code: 'LB', arabicName: 'لبنان', englishName: 'Lebanon', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'clearance-categories', title: 'Clearance Checklist Categories', icon: 'check_box', subtitle: 'Categories for offboarding task checklists and asset returns', count: 5, records: [
      { code: 'IT-CLR', arabicName: 'إدارة تقارير تقنية المعلومات والحسابات', englishName: 'IT & Digital Accounts Clearance', description: 'No custom description', status: 'Active' },
      { code: 'FIN-CLR', arabicName: 'التقارير المالية والقروض والحسابات', englishName: 'Financial & Loan Settlement', description: 'No custom description', status: 'Active' },
      { code: 'ASSET-CLR', arabicName: 'تسجيل المركبات والحقائب', englishName: 'Company Vehicle & Asset Handover', description: 'No custom description', status: 'Active' },
      { code: 'SEC-CLR', arabicName: 'بطاقات الدخول والمواقع', englishName: 'Badges & Security Access', description: 'No custom description', status: 'Active' },
      { code: 'HR-CLR', arabicName: 'تقارير الموارد البشرية', englishName: 'HR Exit Interview & Final Signoff', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'termination-types', title: 'Termination Types & Reasons', icon: 'logout', subtitle: 'Termination types under KSA Labor Law (Resignation, Art. 77, Expiry)', count: 6, records: [
      { code: 'RESIGN', arabicName: 'استقالة منظمية', englishName: 'Formal Resignation with Notice', description: 'No custom description', status: 'Active' },
      { code: 'ART-77', arabicName: 'إنهاء الخدمة بموجب المادة 77', englishName: 'Article 77 Termination', description: 'No custom description', status: 'Active' },
      { code: 'EXPIRY', arabicName: 'إنهاء عقد محدد', englishName: 'Contract Expiration', description: 'No custom description', status: 'Active' },
      { code: 'PROB-TERM', arabicName: 'إنهاء الخدمة خلال فترة التجربة', englishName: 'Probation Termination', description: 'No custom description', status: 'Active' },
      { code: 'MUTUAL', arabicName: 'إنهاء الخدمة بالتراضي', englishName: 'Mutual Agreement / Retirement', description: 'No custom description', status: 'Active' },
      { code: 'MEDICAL', arabicName: 'إصابة أو عجز طبي', englishName: 'Death / Medical Incapacity', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'leave-types', title: 'Leave & Vacation Types', icon: 'event_available', subtitle: 'Statutory leave types (Annual, Sick, Family, Hajj, Educational)', count: 6, records: [
      { code: 'ANNUAL', arabicName: 'إجازة سنوية مدفوعة', englishName: 'Annual Paid Leave', description: 'No custom description', status: 'Active' },
      { code: 'SICK', arabicName: 'إجازة مرضية', englishName: 'Certified Sick Leave', description: 'No custom description', status: 'Active' },
      { code: 'SOCIAL', arabicName: 'إجازة maternity / مرافقة', englishName: 'Social / Family Leave', description: 'No custom description', status: 'Active' },
      { code: 'HAJJ', arabicName: 'إجازة الحج', englishName: 'Hajj Pilgrimage Leave', description: 'No custom description', status: 'Active' },
      { code: 'EXAM', arabicName: 'إجازة للدراسات', englishName: 'Educational Exam Leave', description: 'No custom description', status: 'Active' },
      { code: 'UNPAID', arabicName: 'إجازة بدون راتب', englishName: 'Unpaid Leave', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'work-locations', title: 'Work Locations & Branch Offices', icon: 'location_on', subtitle: 'HQ, regional branch offices, and site locations', count: 5, records: [
      { code: 'RUH-HQ', arabicName: 'المركز الرئيسي - الرياض', englishName: 'Riyadh HQ - Olaya', description: 'No custom description', status: 'Active' },
      { code: 'JED-01', arabicName: 'فرع المنطقة الغربية - جدة', englishName: 'Jeddah Branch Office', description: 'No custom description', status: 'Active' },
      { code: 'DMM-01', arabicName: 'فرع المنطقة الشرقية - الدمام', englishName: 'Dammam Operations Hub', description: 'No custom description', status: 'Active' },
      { code: 'NEOM-01', arabicName: 'موقع مشروع نيوم', englishName: 'NEOM Project Site', description: 'No custom description', status: 'Active' },
      { code: 'RSG-01', arabicName: 'موقع مشروع البحر الأحمر', englishName: 'Red Sea Global Site', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'grade-levels', title: 'Grade Levels & Salary Bands', icon: 'workspace_premium', subtitle: 'Grade levels and organizational tiering (Executive, Senior, Staff)', count: 5, records: [
      { code: 'GR-E1', arabicName: 'الدرجة الأولى: كبار التنفيذيين', englishName: 'Grade E1 - Executive', description: 'No custom description', status: 'Active' },
      { code: 'GR-M1', arabicName: 'الدرجة الثانية: الإدارة العليا', englishName: 'Grade M1 - Senior Management', description: 'No custom description', status: 'Active' },
      { code: 'GR-S1', arabicName: 'الدرجة الثالثة: الخبراء والمميزون', englishName: 'Grade S1 - Senior Specialist', description: 'No custom description', status: 'Active' },
      { code: 'GR-P1', arabicName: 'الدرجة الرابعة: المهنية', englishName: 'Grade P1 - Professional', description: 'No custom description', status: 'Active' },
      { code: 'GR-A1', arabicName: 'الدرجة الخامسة: الدعم الإداري', englishName: 'Grade A1 - Administrative', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'allowances', title: 'Allowances & Deductions', icon: 'payments', subtitle: 'Standard allowances (Housing, Transport, Mobile, Site Hardship)', count: 6, records: [
      { code: 'HOUSING', arabicName: 'بدل سكن', englishName: 'Housing Allowance', description: 'No custom description', status: 'Active' },
      { code: 'TRANSPORT', arabicName: 'بدل مواصلات', englishName: 'Transport Allowance', description: 'No custom description', status: 'Active' },
      { code: 'MOBILE', arabicName: 'بدل اتصال ووصول', englishName: 'Mobile Allowance', description: 'No custom description', status: 'Active' },
      { code: 'HARDSHIP', arabicName: 'بدل صعوبة ومشقة', englishName: 'Site Hardship Allowance', description: 'No custom description', status: 'Active' },
      { code: 'OVERTIME', arabicName: 'بدل عمل إضافي', englishName: 'Overtime Allowance', description: 'No custom description', status: 'Active' },
      { code: 'EDUCATION', arabicName: 'بدل تعليم الأبناء', englishName: 'Education Allowance', description: 'No custom description', status: 'Active' }
    ] },
    { key: 'documents', title: 'Document & Qualification Types', icon: 'folder_copy', subtitle: 'Official document categories and employee profile attachments', count: 7, records: [
      { code: 'DOC-ID', arabicName: 'هوية وطنية / إقامة', englishName: 'National ID / Iqama', description: 'No custom description', status: 'Active' },
      { code: 'DOC-PASS', arabicName: 'جواز سفر', englishName: 'Valid Passport', description: 'No custom description', status: 'Active' },
      { code: 'DOC-GOSI', arabicName: 'شهادة تأمينات اجتماعية', englishName: 'GOSI Registration Certificate', description: 'No custom description', status: 'Active' },
      { code: 'DOC-EDU', arabicName: 'المؤهل العلمي', englishName: 'Educational Certificate', description: 'No custom description', status: 'Active' },
      { code: 'DOC-MED', arabicName: 'شهادة طبية', englishName: 'Medical Fitness Report', description: 'No custom description', status: 'Active' },
      { code: 'DOC-CONTRACT', arabicName: 'عقد العمل الموقّع', englishName: 'Signed Contract', description: 'No custom description', status: 'Active' },
      { code: 'DOC-DL', arabicName: 'رخصة القيادة', englishName: 'Driving License', description: 'No custom description', status: 'Active' }
    ] }
  ];

  get selectedHrMasterCategory() {
    return this.hrMasterDataCategories.find((category) => category.key === this.selectedHrMasterCategoryKey) ?? this.hrMasterDataCategories[0];
  }

  get filteredHrMasterRecords(): HrMasterDataRecord[] {
    const query = this.masterDataSearch.trim().toLocaleLowerCase();
    return query
      ? this.selectedHrMasterCategory.records.filter((record) =>
        `${record.code} ${record.arabicName} ${record.englishName} ${record.arabicDescription ?? ''} ${record.englishDescription ?? ''} ${record.description}`.toLocaleLowerCase().includes(query)
      )
      : this.selectedHrMasterCategory.records;
  }

  toggleHrMasterRecordStatus(record: HrMasterDataRecord): void {
    record.status = record.status === 'Active' ? 'Inactive' : 'Active';
    this.showMasterDataSavedMessage();
  }

  openHrMasterRecordEditor(record?: HrMasterDataRecord): void {
    this.masterDataEditorMode = record ? 'edit' : 'add';
    this.masterDataEditingRecord = record ?? null;
    this.masterDataDraft = record
      ? {
        ...record,
        arabicDescription: record.arabicDescription ?? '',
        englishDescription: record.englishDescription ?? (record.description === 'No custom description' ? '' : record.description)
      }
      : this.createHrMasterDataDraft(this.generateHrMasterRecordCode(this.selectedHrMasterCategory));
    this.masterDataFormError = '';
  }

  closeHrMasterRecordEditor(): void {
    this.masterDataEditorMode = null;
    this.masterDataEditingRecord = null;
    this.masterDataFormError = '';
  }

  toggleHrMasterDraftStatus(): void {
    this.masterDataDraft.status = this.masterDataDraft.status === 'Active' ? 'Inactive' : 'Active';
  }

  saveHrMasterRecord(): void {
    const category = this.selectedHrMasterCategory;
    const code = this.masterDataDraft.code.trim() || this.generateHrMasterRecordCode(category);
    const arabicName = this.masterDataDraft.arabicName.trim();
    const englishName = this.masterDataDraft.englishName.trim();

    if (!arabicName || !englishName) {
      this.masterDataFormError = 'Arabic Name and English Name are required.';
      return;
    }

    const duplicateCode = category.records.some((record) =>
      record !== this.masterDataEditingRecord && record.code.trim().toLocaleLowerCase() === code.toLocaleLowerCase()
    );
    if (duplicateCode) {
      this.masterDataFormError = 'This reference code is already used in this category.';
      return;
    }

    const savedRecord: HrMasterDataRecord = {
      code,
      arabicName,
      englishName,
      description: this.masterDataDraft.englishDescription?.trim() || this.masterDataDraft.arabicDescription?.trim() || '',
      arabicDescription: this.masterDataDraft.arabicDescription?.trim() ?? '',
      englishDescription: this.masterDataDraft.englishDescription?.trim() ?? '',
      status: this.masterDataDraft.status
    };

    if (this.masterDataEditorMode === 'edit' && this.masterDataEditingRecord) {
      Object.assign(this.masterDataEditingRecord, savedRecord);
    } else {
      category.records.push(savedRecord);
    }
    category.count = category.records.length;
    this.masterDataSearch = '';
    this.closeHrMasterRecordEditor();
    this.showMasterDataSavedMessage();
  }

  requestHrMasterRecordDelete(record: HrMasterDataRecord): void {
    this.masterDataDeleteTarget = record;
  }

  cancelHrMasterRecordDelete(): void {
    this.masterDataDeleteTarget = null;
  }

  confirmHrMasterRecordDelete(): void {
    const target = this.masterDataDeleteTarget;
    if (!target) {
      return;
    }

    const category = this.selectedHrMasterCategory;
    const recordIndex = category.records.indexOf(target);
    if (recordIndex === -1) {
      this.masterDataDeleteTarget = null;
      return;
    }

    category.records.splice(recordIndex, 1);
    category.count = category.records.length;
    this.masterDataDeleteTarget = null;
    this.showMasterDataSavedMessage();
  }

  private createHrMasterDataDraft(code = ''): HrMasterDataRecord {
    return {
      code,
      arabicName: '',
      englishName: '',
      description: '',
      arabicDescription: '',
      englishDescription: '',
      status: 'Active'
    };
  }

  private generateHrMasterRecordCode(category: HrMasterDataCategory): string {
    const prefixes: Record<string, string> = {
      departments: 'DEPT',
      'job-titles': 'JOB',
      'employment-contracts': 'CONTRACT',
      nationalities: 'NAT',
      'clearance-categories': 'CLR',
      'termination-types': 'TERM',
      'leave-types': 'LEAVE',
      'work-locations': 'LOC',
      'grade-levels': 'GRADE',
      allowances: 'ALLOW',
      documents: 'DOC'
    };
    const prefix = prefixes[category.key] ?? category.key.toLocaleUpperCase();
    let suffix = category.records.length + 1;
    let code = `${prefix}-${suffix}`;
    while (category.records.some((record) => record.code.toLocaleLowerCase() === code.toLocaleLowerCase())) {
      suffix += 1;
      code = `${prefix}-${suffix}`;
    }
    return code;
  }

  private showMasterDataSavedMessage(): void {
    this.masterDataSuccessMessage = 'Changes Saved Successfully';
    if (this.masterDataSuccessTimeout !== null) {
      clearTimeout(this.masterDataSuccessTimeout);
    }
    this.masterDataSuccessTimeout = setTimeout(() => {
      this.masterDataSuccessMessage = '';
      this.masterDataSuccessTimeout = null;
    }, 4000);
  }

  readonly offboardingRequestRows: OffboardingRequestRow[] = [
    { requestNo: 'TERM-2026-001', employee: 'فهد بن خالد الغامدي', type: 'Resignation', lastWorkingDay: '2026-05-15', effectiveDate: '2026-04-15', requestedBy: 'فهد بن خالد الغامدي', approvedBy: 'سليمان الراجحي', reason: 'استقالة الموظف مع الالتزام بفترة الإشعار.', clearance: 100, clearanceTaskCount: 6, totalSettlement: 45200, status: 'Completed', statusClass: 'complete', progressColor: '#00bd83', employeeMeta: 'مهندس برمجيات • الهندسة والتطوير' },
    { requestNo: 'TERM-2026-002', employee: 'ريان بن عبدالله العريضي', type: 'Termination', lastWorkingDay: '2026-03-31', effectiveDate: '2026-03-01', requestedBy: 'ريان بن عبدالله العريضي', approvedBy: 'سليمان الراجحي', reason: 'إنهاء عقد العمل بناءً على طلب الموظف.', clearance: 100, clearanceTaskCount: 5, totalSettlement: 65533, status: 'Completed', statusClass: 'complete', progressColor: '#00bd83', employeeMeta: 'أخصائي تسويق • المبيعات وتطوير الأعمال' },
    { requestNo: 'TERM-2026-003', employee: 'محمد بن سيد إبراهيم', type: 'End of Contract', lastWorkingDay: '2026-05-31', effectiveDate: '2026-05-31', requestedBy: 'محمد بن سيد إبراهيم', approvedBy: 'سليمان الراجحي', reason: 'انتهاء مدة عقد العمل المحدد.', clearance: 100, clearanceTaskCount: 5, totalSettlement: 58200, status: 'Completed', statusClass: 'complete', progressColor: '#00bd83', employeeMeta: 'كبير محاسبين • المالية والحسابات' },
    { requestNo: 'TERM-2026-004', employee: 'طارق بن زياد المنصور', type: 'Resignation', lastWorkingDay: '2026-08-20', effectiveDate: '2026-07-20', requestedBy: 'طارق بن زياد المنصور', approvedBy: 'سليمان الراجحي', reason: 'طلب استقالة مقدم من الموظف.', clearance: 50, clearanceTaskCount: 6, totalSettlement: 73366, status: 'Approved', statusClass: 'approved', progressColor: '#635bff', employeeMeta: 'مدير مشروع • إدارة المشاريع والعمليات' },
    { requestNo: 'TERM-2026-005', employee: 'سلطان بن عبدالعزيز العتيبي', type: 'Termination', lastWorkingDay: '2026-08-18', effectiveDate: '2026-08-01', requestedBy: 'مدير السلامة والجودة', approvedBy: 'نورة الشهري', reason: 'إنهاء الخدمة خلال فترة التجربة بناءً على عدم اجتياز التقييم الفني.', clearance: 60, clearanceTaskCount: 5, totalSettlement: 8066, status: 'Approved', statusClass: 'approved', progressColor: '#635bff', employeeMeta: 'مشرف سلامة وصحة مهنية • إدارة المشاريع والعمليات' },
    { requestNo: 'TERM-2026-006', employee: 'أميت شارما (Amit Sharma)', type: 'End of Contract', lastWorkingDay: '2026-08-31', effectiveDate: '2026-08-10', requestedBy: 'أميت شارما', approvedBy: 'سليمان الراجحي', reason: 'عدم رغبة الموظف بالتجديد ورغبته بالعودة لوطنه', clearance: 40, clearanceTaskCount: 5, totalSettlement: 54900, status: 'Approved', statusClass: 'approved', progressColor: '#635bff', employeeMeta: 'مهندس شبكات وبنية تحتية • الهندسة والتطوير' },
    { requestNo: 'TERM-2026-007', employee: 'خالد بن ناصر الغامدي', type: 'Resignation', lastWorkingDay: '2026-09-14', effectiveDate: '2026-08-14', requestedBy: 'خالد بن ناصر الغامدي', approvedBy: '—', reason: 'طلب استقالة مقدم من الموظف.', clearance: 0, clearanceTaskCount: 5, totalSettlement: 29166, status: 'Submitted', statusClass: 'submitted', progressColor: '#e5eaf2', employeeMeta: 'أخصائي موارد بشرية • الموارد البشرية والشؤون الإدارية' },
    { requestNo: 'TERM-2026-008', employeeNumber: 'EMP-2026-012', employee: 'م. خالد بن ناصر الدوسري', type: 'Termination', lastWorkingDay: '2026-08-30', effectiveDate: '2026-08-16', requestedBy: 'م. خالد بن ناصر الدوسري', approvedBy: '—', reason: 'إنهاء الخدمة وفق إجراءات الشركة.', clearance: 0, clearanceTaskCount: 4, totalSettlement: 7416, status: 'Draft', statusClass: 'draft', progressColor: '#e5eaf2', employeeMeta: 'مهندس كهربائي موقع • الهندسة والتطوير' },
    { requestNo: 'TERM-2026-009', employee: 'حسن بن علي الشره', type: 'Other', lastWorkingDay: '2026-02-28', effectiveDate: '2026-02-28', requestedBy: 'حسن بن علي الشره', approvedBy: 'سليمان الراجحي', reason: 'إنهاء الخدمة بناءً على اتفاق الطرفين.', clearance: 100, clearanceTaskCount: 5, totalSettlement: 234000, status: 'Completed', statusClass: 'complete', progressColor: '#00bd83', employeeMeta: 'مستشار مالي رئيسي • المالية والحسابات' },
    { requestNo: 'TERM-2026-010', employee: 'عادل بن محمد المطيري', type: 'Other', lastWorkingDay: '2026-06-30', effectiveDate: '2026-06-30', requestedBy: 'عادل بن محمد المطيري', approvedBy: 'سليمان الراجحي', reason: 'انتهاء علاقة العمل وفق اتفاق الطرفين.', clearance: 100, clearanceTaskCount: 5, totalSettlement: 165533, status: 'Completed', statusClass: 'complete', progressColor: '#00bd83', employeeMeta: 'مدير مشتريات وسلسلة الإمداد • المشتريات وسلسلة الإمداد' }
  ];
  get offboardingDashboardCards() {
    const archivedRequestNumbers = new Set(this.offboardingArchiveRows.map((request) => request.requestNo));
    const inProgressCount = this.offboardingRequestRows.filter((request) =>
      request.statusClass !== 'complete' && !archivedRequestNumbers.has(request.requestNo)
    ).length;
    const completedOrArchivedRequestNumbers = new Set([
      ...this.offboardingRequestRows
        .filter((request) => request.statusClass === 'complete')
        .map((request) => request.requestNo),
      ...this.offboardingArchiveRows.map((request) => request.requestNo)
    ]);
    const unpaidRows = this.offboardingSettlementRows.filter((row) => row.status !== 'Paid');

    return [
      { title: 'Total Termination Requests', total: this.offboardingRequestRows.length, accent: 'dark', icon: 'logout', footer: 'Including resignations & contract ends' },
      { title: 'In Progress Requests', total: inProgressCount, accent: 'amber', icon: 'schedule', footer: 'Under active clearance & calculation' },
      { title: 'Completed & Archived', total: completedOrArchivedRequestNumbers.size, accent: 'mint', icon: 'check_circle', footer: 'Settlement paid & access revoked' },
      { title: 'Unpaid Settlements', total: unpaidRows.reduce((total, row) => total + row.netSettlement, 0), accent: 'rose', icon: 'payments', footer: `${unpaidRows.length} unpaid settlement records` }
    ];
  }

  get selectedOffboardingWizardEmployee(): Employee | undefined {
    return this.employees.find((employee) => employee.number === this.offboardingWizardDraft.employeeNumber);
  }

  get offboardingWizardEmployees(): Employee[] {
    return this.employees;
  }

  get offboardingWizardBaseSalary(): number {
    const employee = this.selectedOffboardingWizardEmployee;
    const index = employee ? this.employees.findIndex((entry) => entry.number === employee.number) : -1;
    return index >= 0 ? this.payrollBaseSalaries[index] ?? 0 : 0;
  }

  get offboardingWizardStartDate(): string {
    const employeeNumber = this.offboardingWizardDraft.employeeNumber;
    return this.getPayrollEosStartDate(employeeNumber)
      ?? this.payrollSalaryHistoryByEmployee[employeeNumber]?.[0]?.effectiveDate
      ?? '';
  }

  get offboardingWizardYearsOfService(): number {
    const startDate = this.offboardingWizardStartDate;
    const effectiveDate = this.offboardingWizardDraft.effectiveDate;
    if (!startDate || !effectiveDate) {
      return 0;
    }

    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${effectiveDate}T00:00:00`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) {
      return 0;
    }

    let years = end.getFullYear() - start.getFullYear();
    if (end.getMonth() < start.getMonth()
      || (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())) {
      years -= 1;
    }
    return Math.max(0, years);
  }

  get offboardingWizardEosBenefit(): number {
    if (this.offboardingWizardDraft.eosbOverride !== null) {
      return this.offboardingWizardDraft.eosbOverride;
    }
    const years = this.offboardingWizardYearsOfService;
    const baseSalary = this.offboardingWizardBaseSalary;
    const fullBenefit = baseSalary / 2 * Math.min(years, 5) + baseSalary * Math.max(0, years - 5);
    if (this.offboardingWizardDraft.terminationType !== 'Resignation') {
      return Math.round(fullBenefit);
    }
    if (years < 2) {
      return 0;
    }
    if (years < 5) {
      return Math.round(fullBenefit / 3);
    }
    if (years < 10) {
      return Math.round(fullBenefit * 2 / 3);
    }
    return Math.round(fullBenefit);
  }

  get offboardingWizardNetSettlement(): number {
    return Math.max(0,
      this.offboardingWizardEosBenefit
      + this.offboardingWizardDraft.vacationPay
      + this.offboardingWizardDraft.outstandingSalary
      + this.offboardingWizardDraft.overtimePay
      + this.offboardingWizardDraft.otherPayments
      - this.offboardingWizardDraft.deductions
    );
  }

  getOffboardingWizardEmployeeName(employee: Employee): string {
    return this.payrollRecords.find((record) => record.number === employee.number)?.arabicName ?? employee.name;
  }

  getOffboardingSettlementStatus(requestNo: string): 'Paid' | 'Unpaid' {
    return this.offboardingSettlementRows.find((row) => row.requestNo === requestNo)?.status ?? 'Unpaid';
  }

  openOffboardingWizard(request?: OffboardingRequestRow): void {
    this.offboardingWizardDraft = this.createOffboardingWizardDraft();
    this.offboardingWizardDraft.employeeNumber = this.employees[0]?.number ?? '';
    this.offboardingWizardDraft.clearanceTasks = this.offboardingWizardClearanceTemplates.map((task) => ({ ...task }));
    this.offboardingWizardRequestNo = request?.requestNo ?? null;
    this.offboardingWizardStep = 1;
    this.offboardingWizardMessage = '';
    this.offboardingSubmissionMessage = '';
    this.updateOffboardingWizardAmounts();
    if (request) {
      this.populateOffboardingWizardDraft(request);
    }
    this.isOffboardingWizardOpen = true;
  }

  closeOffboardingWizard(): void {
    this.isOffboardingWizardOpen = false;
    this.offboardingWizardMessage = '';
    this.offboardingWizardRequestNo = null;
  }

  setOffboardingWizardStep(step: number): void {
    if (step >= 1 && step <= 4) {
      this.offboardingWizardStep = step;
      this.offboardingWizardMessage = '';
    }
  }

  onOffboardingWizardEmployeeChange(): void {
    this.offboardingWizardDraft.eosbOverride = null;
    this.offboardingWizardDraft.clearanceTasks = this.offboardingWizardClearanceTemplates.map((task) => ({ ...task }));
    this.updateOffboardingWizardAmounts();
    this.offboardingWizardMessage = '';
  }

  onOffboardingRequestFilterChange(): void {
    this.offboardingPage = 1;
  }

  submitOffboardingRequestForApproval(request: OffboardingRequestRow): void {
    if (request.statusClass !== 'draft') {
      return;
    }
    request.status = 'Submitted';
    request.statusClass = 'submitted';
    this.offboardingSubmissionMessage = `${request.requestNo} was submitted for approval.`;
  }

  approveOffboardingRequest(request: OffboardingRequestRow): void {
    if (request.statusClass !== 'submitted') {
      return;
    }
    request.status = 'Approved';
    request.statusClass = 'approved';
    request.approvedBy = 'HR Administrator';
    this.offboardingSubmissionMessage = `${request.requestNo} was approved.`;
  }

  updateOffboardingWizardLastDay(): void {
    const noticeDays = Math.max(0, Number(this.offboardingWizardDraft.noticePeriodDays) || 0);
    this.offboardingWizardDraft.lastWorkingDay = this.addDaysToDate(this.offboardingWizardDraft.effectiveDate, noticeDays);
  }

  updateOffboardingWizardDates(): void {
    this.offboardingWizardDraft.eosbOverride = null;
    this.updateOffboardingWizardLastDay();
    this.updateOffboardingWizardSettlement();
  }

  updateOffboardingWizardTerminationType(): void {
    this.offboardingWizardDraft.eosbOverride = null;
    this.updateOffboardingWizardSettlement();
  }

  updateOffboardingWizardVacationPay(): void {
    const vacationDays = Math.max(0, Number(this.offboardingWizardDraft.vacationDays) || 0);
    this.offboardingWizardDraft.vacationPay = Math.round(this.offboardingWizardBaseSalary / 30 * vacationDays);
    this.offboardingWizardMessage = '';
  }

  updateOffboardingWizardSettlement(): void {
    this.offboardingWizardMessage = '';
  }

  recalculateOffboardingWizardSettlement(): void {
    this.offboardingWizardDraft.eosbOverride = null;
    this.updateOffboardingWizardVacationPay();
    this.updateOffboardingWizardSettlement();
  }

  nextOffboardingWizardStep(): void {
    if (this.offboardingWizardStep === 1 && !this.selectedOffboardingWizardEmployee) {
      this.offboardingWizardMessage = 'Select an employee to continue.';
      return;
    }
    if (this.offboardingWizardStep === 2) {
      if (!this.offboardingWizardDraft.reason.trim()) {
        this.offboardingWizardMessage = 'Enter the termination reason and justifications.';
        return;
      }
      if (!this.offboardingWizardDraft.effectiveDate
        || !this.offboardingWizardDraft.lastWorkingDay
        || this.offboardingWizardDraft.lastWorkingDay < this.offboardingWizardDraft.effectiveDate) {
        this.offboardingWizardMessage = 'Enter valid effective and last working dates.';
        return;
      }
    }
    if (this.offboardingWizardStep === 3
      && !this.offboardingWizardDraft.clearanceTasks.some((task) => task.included)) {
      this.offboardingWizardMessage = 'Select at least one clearance task.';
      return;
    }

    this.setOffboardingWizardStep(this.offboardingWizardStep + 1);
  }

  previousOffboardingWizardStep(): void {
    this.setOffboardingWizardStep(this.offboardingWizardStep - 1);
  }

  submitOffboardingWizard(): void {
    const employee = this.selectedOffboardingWizardEmployee;
    if (!employee) {
      this.offboardingWizardStep = 1;
      this.offboardingWizardMessage = 'Select a valid employee for this request.';
      return;
    }
    if (!this.offboardingWizardDraft.reason.trim()) {
      this.offboardingWizardStep = 2;
      this.offboardingWizardMessage = 'Enter the termination reason and justifications.';
      return;
    }
    if (!this.offboardingWizardDraft.effectiveDate
      || !this.offboardingWizardDraft.lastWorkingDay
      || this.offboardingWizardDraft.lastWorkingDay < this.offboardingWizardDraft.effectiveDate) {
      this.offboardingWizardStep = 2;
      this.offboardingWizardMessage = 'Enter valid effective and last working dates.';
      return;
    }
    const includedTasks = this.offboardingWizardDraft.clearanceTasks.filter((task) => task.included);
    if (!includedTasks.length) {
      this.offboardingWizardStep = 3;
      this.offboardingWizardMessage = 'Select at least one clearance task.';
      return;
    }
    const amounts = [
      this.offboardingWizardDraft.noticePeriodDays,
      this.offboardingWizardDraft.vacationDays,
      this.offboardingWizardDraft.vacationPay,
      this.offboardingWizardDraft.outstandingSalary,
      this.offboardingWizardDraft.overtimePay,
      this.offboardingWizardDraft.deductions,
      this.offboardingWizardDraft.otherPayments
    ];
    if (amounts.some((amount) => !Number.isFinite(amount) || amount < 0)) {
      this.offboardingWizardMessage = 'Notice period and settlement amounts must be valid non-negative numbers.';
      return;
    }
    const requestNo = this.offboardingWizardRequestNo ?? this.nextOffboardingRequestNumber();
    const requestEmployeeName = this.getOffboardingWizardEmployeeName(employee);
    const employeeMeta = `${employee.jobTitle} • ${employee.department}`;
    const clearanceTasks: OffboardingClearanceTask[] = includedTasks.map((task) => ({
      title: task.title,
      category: task.category,
      completed: false,
      verifiedBy: '',
      verifiedDate: ''
    }));
    const request: OffboardingRequestRow = {
      requestNo,
      employeeNumber: employee.number,
      employee: requestEmployeeName,
      type: this.offboardingWizardDraft.terminationType,
      lastWorkingDay: this.offboardingWizardDraft.lastWorkingDay,
      effectiveDate: this.offboardingWizardDraft.effectiveDate,
      requestedBy: 'HR Administrator',
      approvedBy: '—',
      reason: this.offboardingWizardDraft.reason.trim(),
      clearance: 0,
      clearanceTaskCount: clearanceTasks.length,
      totalSettlement: this.offboardingWizardNetSettlement,
      status: 'Submitted',
      statusClass: 'submitted',
      progressColor: '#e5eaf2',
      employeeMeta,
      clearanceTasks
    };
    const settlement: OffboardingSettlementRow = {
      employee: requestEmployeeName,
      requestNo,
      effectiveDate: request.effectiveDate,
      baseSalary: this.offboardingWizardBaseSalary,
      eosb: this.offboardingWizardEosBenefit,
      vacationPay: this.offboardingWizardDraft.vacationPay,
      deductions: -this.offboardingWizardDraft.deductions,
      netSettlement: request.totalSettlement,
      status: 'Unpaid',
      vacationDays: this.offboardingWizardDraft.vacationDays,
      outstandingSalary: this.offboardingWizardDraft.outstandingSalary,
      overtimePay: this.offboardingWizardDraft.overtimePay,
      otherPayments: this.offboardingWizardDraft.otherPayments,
      notes: this.offboardingWizardDraft.notes.trim()
    };
    if (this.offboardingWizardRequestNo) {
      const existingRequest = this.offboardingRequestRows.find((row) => row.requestNo === this.offboardingWizardRequestNo);
      if (!existingRequest || existingRequest.statusClass !== 'draft') {
        this.offboardingWizardMessage = 'This draft is no longer available to edit.';
        return;
      }
      Object.assign(existingRequest, request);
      const existingSettlement = this.offboardingSettlementRows.find((row) => row.requestNo === requestNo);
      if (existingSettlement) {
        Object.assign(existingSettlement, settlement, { status: existingSettlement.status });
      } else {
        this.offboardingSettlementRows.unshift(settlement);
      }
      const clearanceCard = this.offboardingClearanceCards.find((card) => card.requestNo === requestNo);
      if (clearanceCard) {
        clearanceCard.employee = requestEmployeeName;
        clearanceCard.progress = 0;
        clearanceCard.completed = 0;
        clearanceCard.total = clearanceTasks.length;
        clearanceCard.group = employeeMeta;
        clearanceCard.tasks = clearanceTasks.map((task) => ({ ...task }));
      } else {
        this.offboardingClearanceCards.unshift({
          employee: requestEmployeeName,
          requestNo,
          progress: 0,
          completed: 0,
          total: clearanceTasks.length,
          icon: 'person',
          group: employeeMeta,
          tasks: clearanceTasks.map((task) => ({ ...task }))
        });
      }
      const access = this.offboardingAccessRows.find((row) => row.requestNo === requestNo);
      if (access) {
        access.employee = requestEmployeeName;
        access.lastDay = request.lastWorkingDay;
      } else {
        this.offboardingAccessRows.unshift({
          employee: requestEmployeeName,
          requestNo,
          lastDay: request.lastWorkingDay,
          erp: 'Active',
          email: 'Active',
          projectFiles: 'Active',
          overall: 'ACTIVE',
          statusClass: 'active'
        });
      }
      this.offboardingSubmissionMessage = `${requestNo} was updated and submitted for approval.`;
    } else {
      this.offboardingRequestRows.unshift(request);
      this.offboardingSettlementRows.unshift(settlement);
      this.offboardingClearanceCards.unshift({
        employee: requestEmployeeName,
        requestNo,
        progress: 0,
        completed: 0,
        total: clearanceTasks.length,
        icon: 'person',
        group: employeeMeta,
        tasks: clearanceTasks.map((task) => ({ ...task }))
      });
      this.offboardingAccessRows.unshift({
        employee: requestEmployeeName,
        requestNo,
        lastDay: request.lastWorkingDay,
        erp: 'Active',
        email: 'Active',
        projectFiles: 'Active',
        overall: 'ACTIVE',
        statusClass: 'active'
      });
      this.offboardingSubmissionMessage = `${requestNo} was created and submitted.`;
    }
    this.offboardingPage = 1;
    this.offboardingTab = 'requests';
    this.closeOffboardingWizard();
  }

  private populateOffboardingWizardDraft(request: OffboardingRequestRow): void {
    const payrollRecord = this.payrollRecords.find((record) => record.arabicName === request.employee);
    const employee = this.employees.find((item) =>
      item.number === request.employeeNumber
      || item.number === payrollRecord?.number
      || item.name === request.employee
    );
    if (employee) {
      this.offboardingWizardDraft.employeeNumber = employee.number;
      this.updateOffboardingWizardAmounts();
    } else {
      this.offboardingWizardDraft.employeeNumber = '';
    }
    const settlement = this.offboardingSettlementRows.find((row) => row.requestNo === request.requestNo);
    const start = new Date(`${request.effectiveDate}T00:00:00`);
    const last = new Date(`${request.lastWorkingDay}T00:00:00`);
    this.offboardingWizardDraft.terminationType = this.normalizeOffboardingTerminationType(request.type);
    this.offboardingWizardDraft.effectiveDate = request.effectiveDate;
    this.offboardingWizardDraft.lastWorkingDay = request.lastWorkingDay;
    this.offboardingWizardDraft.noticePeriodDays = Number.isFinite(start.getTime()) && Number.isFinite(last.getTime())
      ? Math.max(0, Math.round((last.getTime() - start.getTime()) / 86400000))
      : 0;
    this.offboardingWizardDraft.reason = request.reason;
    this.offboardingWizardDraft.clearanceTasks = this.offboardingWizardClearanceTemplates.map((task) => ({ ...task }));
    if (settlement) {
      this.offboardingWizardDraft.eosbOverride = settlement.eosb;
      this.offboardingWizardDraft.vacationDays = settlement.vacationDays ?? this.offboardingWizardDraft.vacationDays;
      this.offboardingWizardDraft.vacationPay = settlement.vacationPay;
      this.offboardingWizardDraft.outstandingSalary = settlement.outstandingSalary ?? this.offboardingWizardDraft.outstandingSalary;
      this.offboardingWizardDraft.overtimePay = settlement.overtimePay ?? 0;
      this.offboardingWizardDraft.deductions = Math.abs(settlement.deductions);
      this.offboardingWizardDraft.otherPayments = settlement.otherPayments ?? 0;
      this.offboardingWizardDraft.notes = settlement.notes ?? '';
    }
  }

  private normalizeOffboardingTerminationType(type: string): string {
    if (type === 'Termination') return 'Company Termination';
    if (type === 'End of Contract') return 'End Of Contract';
    if (type === 'Mutual Agreement' || type === 'Other') return 'Other {Retirement/Mutual}';
    return type;
  }

  private createOffboardingWizardDraft(): OffboardingWizardDraft {
    const effectiveDate = this.getLocalDateInputValue();
    return {
      employeeNumber: 'EMP-2026-001',
      terminationType: 'Resignation',
      noticePeriodDays: 30,
      effectiveDate,
      lastWorkingDay: this.addDaysToDate(effectiveDate, 30),
      eosbOverride: null,
      reason: '',
      clearanceTasks: [],
      vacationDays: 15,
      vacationPay: 0,
      outstandingSalary: 0,
      overtimePay: 0,
      deductions: 0,
      otherPayments: 0,
      notes: ''
    };
  }

  private updateOffboardingWizardAmounts(): void {
    this.offboardingWizardDraft.outstandingSalary = Math.round(this.offboardingWizardBaseSalary / 2);
    this.updateOffboardingWizardVacationPay();
    this.updateOffboardingWizardSettlement();
  }

  private addDaysToDate(dateValue: string, days: number): string {
    if (!dateValue) {
      return '';
    }
    const [year, month, day] = dateValue.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private nextOffboardingRequestNumber(): string {
    const nextSequence = this.offboardingRequestRows.reduce((maximum, request) => {
      const sequence = Number(request.requestNo.match(/TERM-\d{4}-(\d+)$/)?.[1]);
      return Number.isFinite(sequence) ? Math.max(maximum, sequence) : maximum;
    }, 0) + 1;
    return `TERM-${new Date().getFullYear()}-${String(nextSequence).padStart(3, '0')}`;
  }

  readonly offboardingClearanceCards: OffboardingClearanceCard[] = [
    {
      employee: 'طارق بن زياد المنصور', requestNo: 'TERM-2026-004', progress: 50, completed: 3, total: 6, icon: 'person', group: 'مدير مشروع أجهزة ومعدات • إدارة المشاريع والعمليات',
      tasks: [
        { title: 'تسليم اللابتوب ومعدات المكتب المستلمة', category: 'Equipment', completed: true, verifiedBy: 'التقنية', verifiedDate: '10-08-2026' },
        { title: 'تسليم سيارة المشروع (تويوتا فورتشنر) وفحص الهيكل', category: 'Vehicle', completed: true, verifiedBy: 'إدارة الحركة', verifiedDate: '12-08-2026' },
        { title: 'إغلاق عهدة مشروع توسعة المستودعات (45,000 ريال)', category: 'Financial', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'تسليم المخططات والتقارير الفنية للمستلم الجديد', category: 'Document', completed: true, verifiedBy: 'مدير العمليات', verifiedDate: '14-08-2026' },
        { title: 'سحب صلاحيات إدارة المشاريع والبريد', category: 'IT', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'تسليم البطاقة الأمنية وبطاقة الموقع', category: 'Security', completed: false, verifiedBy: '', verifiedDate: '' }
      ]
    },
    {
      employee: 'سلطان بن عبدالعزيز العتيبي', requestNo: 'TERM-2026-005', progress: 60, completed: 3, total: 5, icon: 'person', group: 'مشرف سلامة وصحة مهنية • إدارة المشاريع والعمليات',
      tasks: [
        { title: 'تسليم أدوات السلامة وخوذة الموقع وجهاز القياس', category: 'Equipment', completed: true, verifiedBy: 'قسم السلامة', verifiedDate: '16-08-2026' },
        { title: 'تسليم بطاقات دخول الموقع الإلكترونية', category: 'Security', completed: true, verifiedBy: 'أمن المشروع', verifiedDate: '16-08-2026' },
        { title: 'إلغاء الوصول لأنظمة البلاغات والبريد الإلكتروني', category: 'IT', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'مراجعة قسم المالية لإبراء الذمم والمستحقات', category: 'Financial', completed: true, verifiedBy: 'المالية', verifiedDate: '17-08-2026' },
        { title: 'إلغاء التغطية التأمينية الطبية', category: 'Other', completed: false, verifiedBy: '', verifiedDate: '' }
      ]
    },
    {
      employee: 'Amit Sharma', requestNo: 'TERM-2026-006', progress: 40, completed: 2, total: 5, icon: 'person', group: 'مهندس شبكات وبنية تحتية • الهندسة والتطوير',
      tasks: [
        { title: 'تسليم أجهزة الشبكات ومعدات الاختبار', category: 'Equipment', completed: true, verifiedBy: 'قسم التقنية', verifiedDate: '18-08-2026' },
        { title: 'تسليم مخططات الشبكة وإعدادات البنية التحتية', category: 'Document', completed: true, verifiedBy: 'مدير الهندسة', verifiedDate: '18-08-2026' },
        { title: 'إغلاق العهدة المالية للمشروع', category: 'Financial', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إلغاء الوصول لأنظمة الشبكات والخوادم', category: 'IT', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إلغاء التأمين الطبي وإرجاع البطاقة', category: 'Other', completed: false, verifiedBy: '', verifiedDate: '' }
      ]
    },
    {
      employee: 'خالد بن ناصر الغامدي', requestNo: 'TERM-2026-007', progress: 0, completed: 0, total: 5, icon: 'person', group: 'أخصائي موارد بشرية • الموارد البشرية والشؤون الإدارية',
      tasks: [
        { title: 'تسليم الحاسب المحمول وملحقاته', category: 'Equipment', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'تسليم ملفات الموظفين والسجلات الإدارية', category: 'Document', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إبراء الذمة من السلف والعهد المالية', category: 'Financial', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إلغاء صلاحيات نظام الموارد البشرية والبريد', category: 'IT', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'تسليم بطاقة الدخول وبطاقة الموظف', category: 'Security', completed: false, verifiedBy: '', verifiedDate: '' }
      ]
    },
    {
      employee: 'م. خالد بن ناصر الدوسري', requestNo: 'TERM-2026-008', progress: 0, completed: 0, total: 4, icon: 'person', group: 'مهندس كهربائي موقع • الهندسة والتطوير',
      tasks: [
        { title: 'تسليم أدوات ومعدات الموقع الكهربائية', category: 'Equipment', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'تسليم المخططات وسجلات الأعمال الكهربائية', category: 'Document', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إغلاق العهدة المالية ومطالبات المشروع', category: 'Financial', completed: false, verifiedBy: '', verifiedDate: '' },
        { title: 'إلغاء صلاحيات أنظمة الموقع وبطاقة الدخول', category: 'IT', completed: false, verifiedBy: '', verifiedDate: '' }
      ]
    }
  ];
  readonly offboardingSettlementRows: OffboardingSettlementRow[] = [
    { employee: 'فهد بن خالد الغامدي', requestNo: 'TERM-2026-001', effectiveDate: '2026-04-15', baseSalary: 18000, eosb: 27000, vacationPay: 7200, deductions: -500, netSettlement: 45200, status: 'Paid', vacationDays: 12, outstandingSalary: 9000, overtimePay: 1500, paidDate: '2026-05-15' },
    { employee: 'ريان بن عبدالله العريضي', requestNo: 'TERM-2026-002', effectiveDate: '2026-03-01', baseSalary: 14000, eosb: 21000, vacationPay: 3733, deductions: -1200, netSettlement: 65533, status: 'Paid' },
    { employee: 'محمد بن سيد إبراهيم', requestNo: 'TERM-2026-003', effectiveDate: '2026-05-31', baseSalary: 16000, eosb: 32000, vacationPay: 8000, deductions: 0, netSettlement: 58200, status: 'Paid' },
    { employee: 'طارق بن زياد المنصور', requestNo: 'TERM-2026-004', effectiveDate: '2026-07-20', baseSalary: 22000, eosb: 44000, vacationPay: 13200, deductions: -2000, netSettlement: 73366, status: 'Unpaid' },
    { employee: 'سلطان بن عبدالعزيز العتيبي', requestNo: 'TERM-2026-005', effectiveDate: '2026-08-01', baseSalary: 11000, eosb: 0, vacationPay: 1466, deductions: 0, netSettlement: 8066, status: 'Unpaid', vacationDays: 4, outstandingSalary: 6600, overtimePay: 0 },
    { employee: 'Amit Sharma', requestNo: 'TERM-2026-006', effectiveDate: '2026-08-10', baseSalary: 15500, eosb: 23250, vacationPay: 10850, deductions: 0, netSettlement: 54900, status: 'Unpaid', outstandingSalary: 15500, overtimePay: 1800 },
    { employee: 'خالد بن ناصر الغامدي', requestNo: 'TERM-2026-007', effectiveDate: '2026-08-14', baseSalary: 12500, eosb: 12500, vacationPay: 4166, deductions: 0, netSettlement: 29166, status: 'Unpaid' },
    { employee: 'م. خالد بن ناصر الدوسري', requestNo: 'TERM-2026-008', effectiveDate: '2026-08-16', baseSalary: 15500, eosb: 4250, vacationPay: 1416, deductions: -2500, netSettlement: 7416, status: 'Unpaid' },
    { employee: 'حسن بن علي الشره', requestNo: 'TERM-2026-009', effectiveDate: '2026-02-28', baseSalary: 32000, eosb: 16000, vacationPay: 32000, deductions: 0, netSettlement: 234000, status: 'Paid' },
    { employee: 'عادل بن محمد المطيري', requestNo: 'TERM-2026-010', effectiveDate: '2026-06-30', baseSalary: 28000, eosb: 98000, vacationPay: 20533, deductions: 0, netSettlement: 165533, status: 'Paid' }
  ];
  readonly offboardingAccessRows: OffboardingAccessRow[] = [
    { employee: 'فهد بن خالد الغامدي', requestNo: 'TERM-2026-001', lastDay: '2026-05-15', erp: 'Active', email: 'Revoked', projectFiles: 'Revoked', overall: 'ACTIVE', statusClass: 'active' },
    { employee: 'طارق بن زياد المنصور', requestNo: 'TERM-2026-004', lastDay: '2026-08-20', erp: 'Active', email: 'Active', projectFiles: 'Active', overall: 'ACTIVE', statusClass: 'active' },
    { employee: 'سلطان بن عبدالعزيز العتيبي', requestNo: 'TERM-2026-005', lastDay: '2026-08-18', erp: 'Revoked', email: 'Active', projectFiles: 'Revoked', overall: 'ACTIVE', statusClass: 'active' },
    { employee: 'Amit Sharma', requestNo: 'TERM-2026-006', lastDay: '2026-08-31', erp: 'Active', email: 'Active', projectFiles: 'Active', overall: 'ACTIVE', statusClass: 'active' },
    { employee: 'خالد بن ناصر الغامدي', requestNo: 'TERM-2026-007', lastDay: '2026-09-14', erp: 'Active', email: 'Active', projectFiles: 'Active', overall: 'ACTIVE', statusClass: 'active' },
    { employee: 'م. خالد بن ناصر الدوسري', requestNo: 'TERM-2026-008', lastDay: '2026-08-30', erp: 'Active', email: 'Active', projectFiles: 'Active', overall: 'ACTIVE', statusClass: 'active' }
  ];
  readonly offboardingArchiveRows: OffboardingArchiveRow[] = [
    { requestNo: 'TERM-2026-001', employee: 'فهد بن خالد الغامدي', employeeMeta: 'مهندس برمجيات • الهندسة والتطوير', archivedAt: '2026-05-16', totalSettlement: 45200, reason: 'الانتقال لفرصة عمل جديدة واكتساب خبرات قطاعية مختلفة', action: 'Restore' },
    { requestNo: 'TERM-2026-002', employee: 'ريان بن عبدالله العريضي', employeeMeta: 'أخصائي تسويق • المبيعات وتطوير الأعمال', archivedAt: '2026-04-01', totalSettlement: 65533, reason: 'إنهاء الخدمات بناءً على المادة 77 لعدم تحقيق مستهدفات الأداء', action: 'Restore' },
    { requestNo: 'TERM-2026-003', employee: 'محمد بن سيد إبراهيم', employeeMeta: 'كبير محاسبين • المالية والحسابات', archivedAt: '2026-06-01', totalSettlement: 58200, reason: 'انتهاء مدة العقد المحددة وعدم الرغبة في التجديد من الطرفين', action: 'Restore' },
    { requestNo: 'TERM-2026-009', employee: 'حسن بن علي الشره', employeeMeta: 'مستشار مالي رئيسي • المالية والحسابات', archivedAt: '2026-03-01', totalSettlement: 234000, reason: 'التقاعد المبكر والوصول السن النظامي للتقاعد', action: 'Restore' },
    { requestNo: 'TERM-2026-010', employee: 'عادل بن محمد المطيري', employeeMeta: 'مدير مشتريات وسلسلة الإمداد • المشتريات وسلسلة الإمداد', archivedAt: '2026-07-01', totalSettlement: 165533, reason: 'إنهاء الخدمة بالتراضي والاتفاق المتبادل بين الشركة والموظف', action: 'Restore' }
  ];
  private readonly offboardingClearanceTaskTemplates: Omit<OffboardingClearanceTask, 'completed'>[] = [
    { title: 'تسليم جهاز اللابتوب ومستلزمات العمل للموظف', category: 'Equipment', verifiedBy: 'أمين شارب', verifiedDate: '15-08-2026' },
    { title: 'تسليم بطاقات الدخول للمبنى والمستندات الرسمية المستلمة', category: 'Document', verifiedBy: 'رئيس القسم', verifiedDate: '16-08-2026' },
    { title: 'تسليم تذكرة الخروج النهائي ومستحقات الإقامة', category: 'Financial', verifiedBy: '', verifiedDate: '' },
    { title: 'تسليم بطاقة الإقامة وتسوية الخروج النهائي مع الجوازات', category: 'Security', verifiedBy: '', verifiedDate: '' },
    { title: 'إلغاء حسابات الموظف وصلاحيات السيرفرات', category: 'IT', verifiedBy: '', verifiedDate: '' },
    { title: 'إلغاء التأمين الطبي وإرجاع بطاقة التأمين', category: 'Other', verifiedBy: '', verifiedDate: '' }
  ];
  private readonly offboardingCompletedClearanceTaskTemplates: Omit<OffboardingClearanceTask, 'completed'>[] = [
    { title: 'تسليم جهاز اللابتوب ومستلزمات العمل للموظف', category: 'Equipment', verifiedBy: 'إدارة التقنية', verifiedDate: '12-05-2026' },
    { title: 'تسليم بطاقة الدخول الأمنية وتصريح الموظف', category: 'Security', verifiedBy: 'الأمن والسلامة', verifiedDate: '14-05-2026' },
    { title: 'إبراء ذمة من المستحقات المالية العالقة', category: 'Financial', verifiedBy: 'الإدارة المالية', verifiedDate: '13-05-2026' },
    { title: 'تسليم السجلات والمستندات والمراسلات الرسمية', category: 'Document', verifiedBy: 'مدير المرافق', verifiedDate: '10-05-2026' },
    { title: 'تعطيل حساب الموظف في البوابة والأنظمة الداخلية', category: 'IT', verifiedBy: 'قسم التقنية', verifiedDate: '15-05-2026' },
    { title: 'إلغاء التأمين الطبي وإرجاع بطاقة التأمين', category: 'Other', verifiedBy: 'الموارد البشرية', verifiedDate: '14-05-2026' }
  ];
  readonly offboardingPageSize = 5;
  readonly offboardingRequestsPageSize = 10;

  get visibleOffboardingRequestRows(): OffboardingRequestRow[] {
    const start = (this.offboardingPage - 1) * this.offboardingPageSize;
    return this.offboardingRequestRows.slice(start, start + this.offboardingPageSize);
  }

  get filteredOffboardingRequestRows(): OffboardingRequestRow[] {
    const search = this.offboardingRequestSearch.trim().toLocaleLowerCase();
    return this.offboardingRequestRows.filter((request) => {
      const matchesSearch = !search
        || request.employee.toLocaleLowerCase().includes(search)
        || request.requestNo.toLocaleLowerCase().includes(search);
      const matchesType = this.offboardingRequestTypeFilter === 'All Termination Types'
        || request.type === this.offboardingRequestTypeFilter;
      const matchesStatus = this.offboardingRequestStatusFilter === 'All Statuses'
        || request.status === this.offboardingRequestStatusFilter;
      return matchesSearch && matchesType && matchesStatus;
    });
  }

  get visibleFilteredOffboardingRequestRows(): OffboardingRequestRow[] {
    const pageSize = this.offboardingRequestsPageSize;
    const start = (this.offboardingPage - 1) * pageSize;
    return this.filteredOffboardingRequestRows.slice(start, start + pageSize);
  }

  get filteredOffboardingRequestPageCount(): number {
    return Math.max(1, Math.ceil(this.filteredOffboardingRequestRows.length / this.offboardingRequestsPageSize));
  }

  get offboardingRequestTypes(): string[] {
    return Array.from(new Set(this.offboardingRequestRows.map((request) => request.type)));
  }

  get offboardingRequestStatuses(): string[] {
    return Array.from(new Set(this.offboardingRequestRows.map((request) => request.status)));
  }

  get offboardingRequestPageCount(): number {
    return Math.max(1, Math.ceil(this.offboardingRequestRows.length / this.offboardingPageSize));
  }

  get filteredOffboardingClearanceCards(): OffboardingClearanceCard[] {
    const query = this.offboardingClearanceSearch.trim().toLocaleLowerCase();
    if (!query) {
      return this.offboardingClearanceCards;
    }
    return this.offboardingClearanceCards.filter((card) =>
      `${card.employee} ${card.requestNo} ${card.group}`.toLocaleLowerCase().includes(query)
    );
  }

  get offboardingClearanceCompletedCount(): number {
    return this.offboardingClearanceTasks.filter((task) => task.completed).length;
  }

  get offboardingClearancePercent(): number {
    return this.offboardingClearanceTasks.length
      ? Math.round(this.offboardingClearanceCompletedCount / this.offboardingClearanceTasks.length * 100)
      : 0;
  }

  get activeOffboardingAccessCount(): number {
    return this.offboardingAccessServices.filter((service) => service.active).length;
  }

  get filteredOffboardingAccessRows(): OffboardingAccessRow[] {
    const query = this.offboardingAccessSearch.trim().toLocaleLowerCase();
    return query
      ? this.offboardingAccessRows.filter((row) =>
        `${row.employee} ${row.requestNo}`.toLocaleLowerCase().includes(query)
      )
      : this.offboardingAccessRows;
  }

  get selectedOffboardingAccessCount(): number {
    return this.offboardingAccessRows.filter((row) =>
      this.selectedOffboardingAccessRequestNos.has(row.requestNo)
    ).length;
  }

  get allFilteredOffboardingAccessRowsSelected(): boolean {
    return this.filteredOffboardingAccessRows.length > 0
      && this.filteredOffboardingAccessRows.every((row) =>
        this.selectedOffboardingAccessRequestNos.has(row.requestNo)
      );
  }

  get filteredOffboardingArchiveRows(): OffboardingArchiveRow[] {
    const query = this.offboardingArchiveSearch.trim().toLocaleLowerCase();
    return query
      ? this.offboardingArchiveRows.filter((row) =>
        `${row.requestNo} ${row.employee} ${row.employeeMeta} ${row.reason}`.toLocaleLowerCase().includes(query)
      )
      : this.offboardingArchiveRows;
  }

  get selectedOffboardingRestoreEmployee(): string {
    return this.offboardingArchiveRows.find((row) =>
      row.requestNo === this.offboardingRestoreRequestNo
    )?.employee ?? '';
  }

  get selectedOffboardingSettlement() {
    return this.offboardingSettlementRows.find((row) => row.requestNo === this.selectedOffboardingRequest?.requestNo);
  }

  get filteredOffboardingSettlementRows(): OffboardingSettlementRow[] {
    return this.offboardingSettlementStatusFilter === 'All'
      ? this.offboardingSettlementRows
      : this.offboardingSettlementRows.filter((row) => row.status === this.offboardingSettlementStatusFilter);
  }

  get offboardingSettlementTotals(): { total: number; paid: number; unpaid: number } {
    return this.offboardingSettlementRows.reduce((totals, row) => {
      totals.total += row.netSettlement;
      if (row.status === 'Paid') {
        totals.paid += row.netSettlement;
      } else {
        totals.unpaid += row.netSettlement;
      }
      return totals;
    }, { total: 0, paid: 0, unpaid: 0 });
  }

  get selectedOffboardingArchiveRecord() {
    return this.offboardingArchiveRows.find((row) => row.requestNo === this.selectedOffboardingRequest?.requestNo);
  }

  get isSelectedOffboardingCompletedOrArchived(): boolean {
    return this.selectedOffboardingRequest?.statusClass === 'complete' || Boolean(this.selectedOffboardingArchiveRecord);
  }

  get selectedOffboardingSettlementBreakdown(): Array<{ label: string; amount: number; prefix: string; tone: 'neutral' | 'positive' | 'negative' }> {
    const settlement = this.selectedOffboardingSettlement;
    if (!settlement) {
      return [];
    }

    return [
      { label: 'Base Salary', amount: settlement.baseSalary, prefix: '', tone: 'neutral' },
      { label: 'End of Service Benefit', amount: settlement.eosb, prefix: '+ ', tone: 'positive' },
      { label: `Vacation Pay (${settlement.vacationDays ?? 21} days)`, amount: settlement.vacationPay, prefix: '+ ', tone: 'positive' },
      { label: 'Outstanding Salary', amount: settlement.outstandingSalary ?? 0, prefix: '+ ', tone: 'neutral' },
      { label: 'Overtime Pay', amount: settlement.overtimePay ?? 0, prefix: '+ ', tone: 'positive' },
      { label: 'Other Payments', amount: settlement.otherPayments ?? 0, prefix: '+ ', tone: 'positive' },
      { label: 'Deductions', amount: Math.abs(settlement.deductions), prefix: '- ', tone: 'negative' }
    ];
  }

  openOffboardingRequest(request: OffboardingRequestRow): void {
    this.selectedOffboardingRequest = request;
    this.activeOffboardingDetailsTab = 'overview';
    this.offboardingArchiveNote = '';
    this.offboardingArchiveMessage = '';
    const isCompletedOrArchived = request.statusClass === 'complete'
      || this.offboardingArchiveRows.some((row) => row.requestNo === request.requestNo);
    const clearanceCard = this.offboardingClearanceCards.find((card) => card.requestNo === request.requestNo);
    const taskCount = clearanceCard?.total ?? request.clearanceTaskCount;
    const hasPersistedClearanceTasks = Boolean(clearanceCard?.tasks || request.clearanceTasks);
    const taskTemplates: OffboardingClearanceTask[] = clearanceCard?.tasks
      ?? request.clearanceTasks
      ?? (request.requestNo === 'TERM-2026-001'
        ? this.offboardingCompletedClearanceTaskTemplates.map((task) => ({ ...task, completed: true }))
        : this.offboardingClearanceTaskTemplates.map((task) => ({ ...task, completed: false })));
    const completedTasks = clearanceCard?.completed ?? Math.round(request.clearance / 100 * taskCount);
    this.offboardingClearanceTasks = taskTemplates.slice(0, taskCount).map((task, index) => ({
      ...task,
      completed: hasPersistedClearanceTasks
        ? task.completed
        : index < completedTasks
    }));

    const access = this.offboardingAccessRows.find((row) => row.requestNo === request.requestNo);
    this.offboardingAccessServices = [
      {
        name: 'ERP & Internal Systems Access',
        description: 'Account active',
        active: access ? access.erp === 'Active' : !isCompletedOrArchived
      },
      {
        name: 'Corporate Email Account',
        description: 'Email active',
        revokedDescription: request.requestNo === 'TERM-2026-001' ? 'Email closed & archived' : 'Access revoked',
        active: access ? access.email === 'Active' : !isCompletedOrArchived
      },
      {
        name: 'Cloud Drive & Project Files',
        description: 'Files active',
        revokedDescription: request.requestNo === 'TERM-2026-001' ? 'Files access revoked' : 'Access revoked',
        active: access ? access.projectFiles === 'Active' : !isCompletedOrArchived
      }
    ];
  }

  isOffboardingRequestArchived(requestNo: string): boolean {
    return this.offboardingArchiveRows.some((row) => row.requestNo === requestNo);
  }

  openOffboardingArchiveDetails(request: OffboardingRequestRow): void {
    if (this.isOffboardingRequestArchived(request.requestNo)) {
      return;
    }
    this.openOffboardingRequest(request);
    this.activeOffboardingDetailsTab = 'archive';
  }

  closeOffboardingDetails(): void {
    this.selectedOffboardingRequest = null;
    this.offboardingArchiveNote = '';
    this.offboardingArchiveMessage = '';
  }

  openOffboardingClearanceDetails(card: OffboardingClearanceCard): void {
    const request = this.offboardingRequestRows.find((row) => row.requestNo === card.requestNo);
    if (!request) {
      throw new Error(`Missing offboarding request for clearance card ${card.requestNo}.`);
    }
    this.openOffboardingRequest(request);
  }

  toggleOffboardingClearanceDropdown(requestNo: string): void {
    this.expandedOffboardingClearanceRequestNo = this.expandedOffboardingClearanceRequestNo === requestNo
      ? null
      : requestNo;
  }

  completeOffboardingClearanceCardTask(requestNo: string, task: OffboardingClearanceTask): void {
    const card = this.offboardingClearanceCards.find((item) => item.requestNo === requestNo);
    if (!card) {
      throw new Error(`Missing clearance card for request ${requestNo}.`);
    }
    this.setOffboardingClearanceTaskCompleted(requestNo, task, true, card.tasks);
  }

  setOffboardingClearanceTaskCompleted(
    requestNo: string,
    task: OffboardingClearanceTask,
    completed: boolean,
    tasks: OffboardingClearanceTask[]
  ): void {
    if (task.completed === completed) {
      return;
    }
    if (completed) {
      this.verifyOffboardingClearanceTask(task);
    } else {
      task.completed = false;
      task.verifiedBy = '';
      task.verifiedDate = '';
    }
    this.updateOffboardingClearanceProgress(requestNo, tasks);
  }

  setOffboardingPage(page: number): void {
    const pageCount = this.offboardingTab === 'requests'
      ? this.filteredOffboardingRequestPageCount
      : this.offboardingRequestPageCount;
    this.offboardingPage = Math.min(Math.max(1, page), pageCount);
  }

  completeOffboardingClearanceTask(task: OffboardingClearanceTask): void {
    const request = this.selectedOffboardingRequest;
    if (!request) {
      throw new Error('Cannot complete a clearance task without a selected request.');
    }
    this.setOffboardingClearanceTaskCompleted(request.requestNo, task, true, this.offboardingClearanceTasks);
  }

  private verifyOffboardingClearanceTask(task: OffboardingClearanceTask): void {
    task.completed = true;
    task.verifiedBy = 'Noura Al-Shehri (HR)';
    const [year, month, day] = this.getLocalDateInputValue().split('-');
    task.verifiedDate = `${day}-${month}-${year}`;
  }

  private updateOffboardingClearanceProgress(requestNo: string, tasks: OffboardingClearanceTask[]): void {
    const completed = tasks.filter((task) => task.completed).length;
    const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
    const request = this.offboardingRequestRows.find((row) => row.requestNo === requestNo);
    if (request) {
      request.clearance = progress;
      request.clearanceTaskCount = tasks.length;
      request.progressColor = progress === 100 ? '#00bd83' : '#635bff';
      request.clearanceTasks = tasks.map((task) => ({ ...task }));
    }
    const card = this.offboardingClearanceCards.find((item) => item.requestNo === requestNo);
    if (card) {
      card.completed = completed;
      card.total = tasks.length;
      card.progress = progress;
      card.tasks = tasks.map((task) => ({ ...task }));
    }
  }

  toggleOffboardingAccess(service: OffboardingAccessService): void {
    const request = this.selectedOffboardingRequest;
    if (!request) {
      return;
    }

    let access = this.offboardingAccessRows.find((row) => row.requestNo === request.requestNo);
    if (!access) {
      access = {
        employee: request.employee,
        requestNo: request.requestNo,
        lastDay: request.lastWorkingDay,
        erp: 'Revoked',
        email: 'Revoked',
        projectFiles: 'Revoked',
        overall: 'FULLY REVOKED',
        statusClass: 'active'
      };
      this.offboardingAccessRows.push(access);
    }

    service.active = !service.active;
    const status = service.active ? 'Active' : 'Revoked';
    if (service.name === 'ERP & Internal Systems Access') {
      access.erp = status;
    } else if (service.name === 'Corporate Email Account') {
      access.email = status;
    } else {
      access.projectFiles = status;
    }
    this.updateOffboardingAccessOverall(access);
  }

  toggleOffboardingAccessSelection(requestNo: string, selected: boolean): void {
    if (selected) {
      this.selectedOffboardingAccessRequestNos.add(requestNo);
    } else {
      this.selectedOffboardingAccessRequestNos.delete(requestNo);
    }
  }

  toggleAllFilteredOffboardingAccessRows(selected: boolean): void {
    this.filteredOffboardingAccessRows.forEach((row) =>
      this.toggleOffboardingAccessSelection(row.requestNo, selected)
    );
  }

  onOffboardingAccessSelectAllChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.toggleAllFilteredOffboardingAccessRows(target.checked);
    }
  }

  onOffboardingAccessRowSelectionChange(requestNo: string, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.toggleOffboardingAccessSelection(requestNo, target.checked);
    }
  }

  toggleOffboardingAccessRowService(row: OffboardingAccessRow, service: OffboardingAccessServiceKey): void {
    row[service] = row[service] === 'Active' ? 'Revoked' : 'Active';
    this.updateOffboardingAccessOverall(row);
    this.syncOffboardingAccessServices(row);
  }

  bulkRevokeSelectedOffboardingAccess(): void {
    const selectedRows = this.offboardingAccessRows.filter((row) =>
      this.selectedOffboardingAccessRequestNos.has(row.requestNo)
    );
    selectedRows.forEach((row) => {
      row.erp = 'Revoked';
      row.email = 'Revoked';
      row.projectFiles = 'Revoked';
      this.updateOffboardingAccessOverall(row);
      this.syncOffboardingAccessServices(row);
      this.selectedOffboardingAccessRequestNos.delete(row.requestNo);
    });
  }

  sendOffboardingConfirmationEmail(): void {
    this.offboardingAccessNotification = 'Simulated notification email sent to IT heads and department managers.';
    if (this.offboardingAccessNotificationTimeout !== null) {
      clearTimeout(this.offboardingAccessNotificationTimeout);
    }
    this.offboardingAccessNotificationTimeout = setTimeout(() => {
      this.offboardingAccessNotification = '';
      this.offboardingAccessNotificationTimeout = null;
    }, 4000);
  }

  ngDoCheck(): void {
    if (!this.persistenceReady) {
      return;
    }

    try {
      this.humanResourcesService.save(this.createHumanResourcesPersistedData());
      this.localPersistenceError = null;
      this.persistenceError = this.humanResourcesService.backendError;
    } catch (error: unknown) {
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      this.localPersistenceError = error.message;
      this.persistenceError = error.message;
      if (this.humanResourcesService.hasBackend) {
        this.persistenceLoading = true;
        this.humanResourcesService.loadFromBackend().subscribe({
          next: (serverData) => {
            if (!serverData) {
              this.persistenceLoading = false;
              return;
            }
            this.restoreHumanResourcesPersistedData(serverData);
            try {
              this.humanResourcesService.save(serverData);
              this.localPersistenceError = null;
              this.persistenceError = this.humanResourcesService.backendError;
            } catch (storageError: unknown) {
              if (!(storageError instanceof HumanResourcesPersistenceError)) {
                throw storageError;
              }
              this.localPersistenceError = storageError.message;
              this.persistenceError = storageError.message;
            }
            this.persistenceReady = true;
            this.persistenceLoading = false;
          },
          error: () => {
            this.persistenceLoading = false;
            this.persistenceError = this.localPersistenceError
              ?? this.humanResourcesService.backendError;
          }
        });
      }
    }
  }

  retryHumanResourcesSave(): void {
    if (!this.persistenceReady) {
      return;
    }

    try {
      this.humanResourcesService.retrySave(this.createHumanResourcesPersistedData());
      this.localPersistenceError = null;
      this.persistenceError = this.humanResourcesService.backendError;
    } catch (error: unknown) {
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      this.localPersistenceError = error.message;
      this.persistenceError = error.message;
    }
  }

  ngOnDestroy(): void {
    this.backendErrorSubscription.unsubscribe();
    if (this.offboardingAccessNotificationTimeout !== null) {
      clearTimeout(this.offboardingAccessNotificationTimeout);
      this.offboardingAccessNotificationTimeout = null;
    }
    if (this.masterDataSuccessTimeout !== null) {
      clearTimeout(this.masterDataSuccessTimeout);
      this.masterDataSuccessTimeout = null;
    }
  }

  private createHumanResourcesPersistedData(): HumanResourcesPersistedData {
    const payrollEmployeeNumbers = new Set([
      ...Object.keys(this.payrollMasterHousingByEmployee),
      ...Object.keys(this.payrollMasterTransportByEmployee),
      ...Object.keys(this.payrollMasterEosStartDates)
    ]);

    return {
      employees: this.employees,
      employeeProfiles: [
        ...Object.entries(this.profileOverrides).map(([employeeNumber, profile]) => ({
          employeeNumber,
          profile,
          source: 'default' as const
        })),
        ...Object.entries(this.profileEdits).map(([employeeNumber, profile]) => ({
          employeeNumber,
          profile,
          source: 'edit' as const
        }))
      ],
      employeeDocuments: Object.entries(this.profileDocumentsByEmployee).flatMap(([employeeNumber, documents]) =>
        documents.map((document) => ({ employeeNumber, ...document }))
      ),
      employeeTerminations: Object.entries(this.terminationRecordsByEmployee).map(([employeeNumber, record]) => ({
        employeeNumber,
        ...record
      })),
      employeeAuditEntries: Object.entries(this.profileAuditByEmployee).flatMap(([employeeNumber, entries]) =>
        entries.map((entry) => ({ employeeNumber, ...entry }))
      ),
      masterCategories: this.hrMasterDataCategories.map(({ key, title, icon, subtitle }) => ({
        key,
        title,
        icon,
        subtitle
      })),
      masterRecords: this.hrMasterDataCategories.flatMap((category) =>
        category.records.map((record) => ({ categoryKey: category.key, ...record }))
      ),
      onboardingTasks: this.onboardingTasks,
      recruitmentRequisitions: this.recruitmentRequisitions,
      recruitmentCandidates: this.recruitmentCandidates,
      recruitmentInterviews: this.recruitmentInterviews,
      recruitmentOnboardingTasks: this.recruitmentOnboardingTasks,
      recruitmentDepartments: this.recruitmentDepartments,
      offboardingRequests: this.offboardingRequestRows,
      clearanceCards: this.offboardingClearanceCards,
      settlements: this.offboardingSettlementRows,
      accessRecords: this.offboardingAccessRows,
      archiveRecords: this.offboardingArchiveRows,
      offboardingWizardDraft: this.offboardingWizardDraft,
      offboardingWizardStep: this.offboardingWizardStep,
      payrollRuns: this.payrollRuns,
      payrollCompensation: this.employees.map((employee, index) => ({
        employeeNumber: employee.number,
        arabicName: this.payrollArabicNames[index] ?? employee.name,
        baseSalary: this.payrollBaseSalaries[index] ?? 0,
        allowances: this.payrollAllowances[index] ?? 0,
        gosiSalary: this.gosiSalaryByEmployee[index] ?? 0
      })),
      payrollProcessingDrafts: this.getPayrollProcessingDraftsForPersistence(),
      payrollAttendanceAdjustments: this.payrollAttendanceAdjustments,
      payrollBonuses: this.payrollBonuses,
      payrollUnpaidLeaves: this.payrollUnpaidLeaves,
      payrollMasterItems: [
        ...Object.entries(this.payrollMasterAllowanceItemsByEmployee).flatMap(([employeeNumber, items]) =>
          items.map((item) => ({ employeeNumber, ...item, kind: 'allowance' as const }))
        ),
        ...Object.entries(this.payrollMasterDeductionItemsByEmployee).flatMap(([employeeNumber, items]) =>
          items.map((item) => ({ employeeNumber, ...item, kind: 'deduction' as const }))
        )
      ],
      payrollLoans: Object.entries(this.payrollMasterLoansByEmployee).flatMap(([employeeNumber, loans]) =>
        loans.map((loan) => ({ employeeNumber, ...loan }))
      ),
      payrollGosiSettings: Object.entries(this.payrollMasterGosiByEmployee).map(([employeeNumber, settings]) => ({
        employeeNumber,
        ...settings
      })),
      payrollEmploymentSettings: Array.from(payrollEmployeeNumbers).map((employeeNumber) => ({
        employeeNumber,
        ...(employeeNumber in this.payrollMasterHousingByEmployee
          ? { housingAllowance: this.payrollMasterHousingByEmployee[employeeNumber] }
          : {}),
        ...(employeeNumber in this.payrollMasterTransportByEmployee
          ? { transportAllowance: this.payrollMasterTransportByEmployee[employeeNumber] }
          : {}),
        ...(employeeNumber in this.payrollMasterEosStartDates
          ? { eosStartDate: this.payrollMasterEosStartDates[employeeNumber] }
          : {})
      })),
      payrollSalaryHistory: Object.entries(this.payrollSalaryHistoryByEmployee).flatMap(([employeeNumber, entries]) =>
        entries.map((entry) => ({ employeeNumber, ...entry }))
      ),
      payrollAuditEvents: this.payrollAuditEvents,
      costCenters: this.costCenters,
      alertStatuses: Object.entries(this.expiryAlertStatuses).map(([alertId, status]) => ({ alertId, status })),
      alertActionNotes: Object.entries(this.alertActionNotes).map(([alertId, note]) => ({ alertId, note })),
      alertEmailLog: this.alertEmailLog,
      alertDaysBeforeExpiry: this.alertDaysBeforeExpiry,
      alertSettings: {
        probationAlertDays: this.probationAlertDays,
        dailyExpiredAlerts: this.dailyExpiredAlerts,
        weeklySummaryEmails: this.weeklySummaryEmails,
        instantEmailNotifications: this.instantEmailNotifications
      }
    };
  }

  private getPayrollProcessingDraftsForPersistence(): PayrollProcessingDraft[] {
    const drafts = this.payrollProcessingDrafts.map((draft) => ({
      ...draft,
      entries: draft.entries.map((entry) => ({ ...entry }))
    }));

    if (this.payrollWizardEntries.length === 0
      || this.payrollWizardResult === 'Posted'
      || this.payrollWizardHasDuplicateRun) {
      return drafts;
    }

    const currentDraft: PayrollProcessingDraft = {
      runId: this.payrollWizardRunId,
      notes: this.payrollWizardNotes,
      entries: this.payrollWizardEntries.map((entry) => ({ ...entry }))
    };
    const existingIndex = drafts.findIndex((draft) => draft.runId === currentDraft.runId);
    if (existingIndex >= 0) {
      drafts[existingIndex] = currentDraft;
    } else {
      drafts.push(currentDraft);
    }
    return drafts;
  }

  private restoreHumanResourcesPersistedData(data: HumanResourcesPersistedData): void {
    this.replaceArray(this.employees, data.employees);
    this.replaceRecord(
      this.profileOverrides,
      data.employeeProfiles
        .filter((record) => record.source === 'default')
        .map((record) => [record.employeeNumber, record.profile])
    );
    this.replaceRecord(
      this.profileEdits,
      data.employeeProfiles
        .filter((record) => record.source === 'edit')
        .map((record) => [record.employeeNumber, record.profile])
    );

    const documentsByEmployee: Record<string, EmployeeDocument[]> = {};
    data.employeeDocuments.forEach(({ employeeNumber, ...document }) => {
      (documentsByEmployee[employeeNumber] ??= []).push(document);
    });
    this.replaceRecord(this.profileDocumentsByEmployee, Object.entries(documentsByEmployee));

    const terminationsByEmployee: Record<string, EmployeeTerminationRecord> = {};
    data.employeeTerminations.forEach(({ employeeNumber, ...termination }) => {
      terminationsByEmployee[employeeNumber] = termination;
    });
    this.replaceRecord(this.terminationRecordsByEmployee, Object.entries(terminationsByEmployee));

    const auditByEmployee: Record<string, EmployeeProfileAuditEntry[]> = {};
    data.employeeAuditEntries.forEach(({ employeeNumber, ...entry }) => {
      (auditByEmployee[employeeNumber] ??= []).push(entry);
    });
    this.replaceRecord(this.profileAuditByEmployee, Object.entries(auditByEmployee));

    const recordsByCategory = new Map<string, HrMasterDataRecord[]>();
    data.masterRecords.forEach(({ categoryKey, ...record }) => {
      const records = recordsByCategory.get(categoryKey) ?? [];
      records.push(record);
      recordsByCategory.set(categoryKey, records);
    });
    this.replaceArray(this.hrMasterDataCategories, data.masterCategories.map((category) => {
      const records = recordsByCategory.get(category.key) ?? [];
      return { ...category, count: records.length, records };
    }));

    this.replaceArray(this.onboardingTasks, data.onboardingTasks);
    this.replaceArray(this.recruitmentRequisitions, data.recruitmentRequisitions);
    this.replaceArray(this.recruitmentCandidates, data.recruitmentCandidates);
    this.replaceArray(this.recruitmentInterviews, data.recruitmentInterviews);
    this.replaceArray(this.recruitmentOnboardingTasks, data.recruitmentOnboardingTasks);
    this.replaceArray(this.recruitmentDepartments, data.recruitmentDepartments);
    this.replaceArray(this.offboardingRequestRows, data.offboardingRequests);
    this.replaceArray(this.offboardingClearanceCards, data.clearanceCards);
    this.replaceArray(this.offboardingSettlementRows, data.settlements);
    this.replaceArray(this.offboardingAccessRows, data.accessRecords);
    this.replaceArray(this.offboardingArchiveRows, data.archiveRecords);
    this.offboardingWizardDraft = data.offboardingWizardDraft;
    this.offboardingWizardStep = Math.min(4, Math.max(1, data.offboardingWizardStep));
    this.replaceArray(this.payrollRuns, data.payrollRuns);

    const compensationByEmployee = new Map(
      data.payrollCompensation.map((compensation) => [compensation.employeeNumber, compensation])
    );
    this.replaceArray(this.payrollArabicNames, this.employees.map((employee) =>
      compensationByEmployee.get(employee.number)?.arabicName ?? employee.name
    ));
    this.replaceArray(this.payrollBaseSalaries, this.employees.map((employee) =>
      compensationByEmployee.get(employee.number)?.baseSalary ?? 0
    ));
    this.replaceArray(this.payrollAllowances, this.employees.map((employee) =>
      compensationByEmployee.get(employee.number)?.allowances ?? 0
    ));
    this.replaceArray(this.gosiSalaryByEmployee, this.employees.map((employee) =>
      compensationByEmployee.get(employee.number)?.gosiSalary ?? 0
    ));

    this.replaceArray(this.payrollProcessingDrafts, data.payrollProcessingDrafts);
    this.replaceArray(this.payrollAttendanceAdjustments, data.payrollAttendanceAdjustments);
    this.replaceArray(this.payrollBonuses, data.payrollBonuses);
    this.replaceArray(this.payrollUnpaidLeaves, data.payrollUnpaidLeaves);

    const allowanceItems: Record<string, PayrollMasterLineItem[]> = {};
    const deductionItems: Record<string, PayrollMasterLineItem[]> = {};
    data.payrollMasterItems.forEach(({ employeeNumber, kind, ...item }) => {
      const items = kind === 'allowance' ? allowanceItems : deductionItems;
      (items[employeeNumber] ??= []).push(item);
    });
    this.replaceRecord(this.payrollMasterAllowanceItemsByEmployee, Object.entries(allowanceItems));
    this.replaceRecord(this.payrollMasterDeductionItemsByEmployee, Object.entries(deductionItems));

    const loansByEmployee: Record<string, PayrollMasterLoan[]> = {};
    data.payrollLoans.forEach(({ employeeNumber, ...loan }) => {
      (loansByEmployee[employeeNumber] ??= []).push(loan);
    });
    this.replaceRecord(this.payrollMasterLoansByEmployee, Object.entries(loansByEmployee));

    const gosiByEmployee: Record<string, PayrollMasterGosiData> = {};
    data.payrollGosiSettings.forEach(({ employeeNumber, ...settings }) => {
      gosiByEmployee[employeeNumber] = settings;
    });
    this.replaceRecord(this.payrollMasterGosiByEmployee, Object.entries(gosiByEmployee));

    const housingByEmployee: Record<string, number> = {};
    const transportByEmployee: Record<string, number> = {};
    const eosStartDatesByEmployee: Record<string, string> = {};
    data.payrollEmploymentSettings.forEach((setting) => {
      if (setting.housingAllowance !== undefined) housingByEmployee[setting.employeeNumber] = setting.housingAllowance;
      if (setting.transportAllowance !== undefined) transportByEmployee[setting.employeeNumber] = setting.transportAllowance;
      if (setting.eosStartDate !== undefined) eosStartDatesByEmployee[setting.employeeNumber] = setting.eosStartDate;
    });
    this.replaceRecord(this.payrollMasterHousingByEmployee, Object.entries(housingByEmployee));
    this.replaceRecord(this.payrollMasterTransportByEmployee, Object.entries(transportByEmployee));
    this.replaceRecord(this.payrollMasterEosStartDates, Object.entries(eosStartDatesByEmployee));

    const salaryHistoryByEmployee: Record<string, PayrollSalaryHistoryEntry[]> = {};
    data.payrollSalaryHistory.forEach(({ employeeNumber, ...entry }) => {
      (salaryHistoryByEmployee[employeeNumber] ??= []).push(entry);
    });
    this.replaceRecord(this.payrollSalaryHistoryByEmployee, Object.entries(salaryHistoryByEmployee));
    this.replaceArray(this.payrollAuditEvents, data.payrollAuditEvents);
    this.replaceArray(this.costCenters, data.costCenters);

    this.replaceRecord(
      this.expiryAlertStatuses,
      data.alertStatuses.map(({ alertId, status }) => [alertId, status])
    );
    this.replaceRecord(
      this.alertActionNotes,
      data.alertActionNotes.map(({ alertId, note }) => [alertId, note])
    );
    this.replaceArray(this.alertEmailLog, data.alertEmailLog);
    this.alertDaysBeforeExpiry = data.alertDaysBeforeExpiry;
    this.probationAlertDays = data.alertSettings.probationAlertDays;
    this.dailyExpiredAlerts = data.alertSettings.dailyExpiredAlerts;
    this.weeklySummaryEmails = data.alertSettings.weeklySummaryEmails;
    this.instantEmailNotifications = data.alertSettings.instantEmailNotifications;
  }

  private replaceArray<T>(target: T[], records: readonly T[]): void {
    target.splice(0, target.length, ...records);
  }

  private replaceRecord<T>(target: Record<string, T>, entries: ReadonlyArray<[string, T]>): void {
    Object.keys(target).forEach((key) => delete target[key]);
    entries.forEach(([key, value]) => {
      target[key] = value;
    });
  }

  private updateOffboardingAccessOverall(row: OffboardingAccessRow): void {
    row.overall = row.erp === 'Active' || row.email === 'Active' || row.projectFiles === 'Active'
      ? 'ACTIVE'
      : 'FULLY REVOKED';
  }

  private syncOffboardingAccessServices(row: OffboardingAccessRow): void {
    if (this.selectedOffboardingRequest?.requestNo !== row.requestNo) {
      return;
    }

    this.offboardingAccessServices.forEach((service) => {
      if (service.name === 'ERP & Internal Systems Access') {
        service.active = row.erp === 'Active';
      } else if (service.name === 'Corporate Email Account') {
        service.active = row.email === 'Active';
      } else {
        service.active = row.projectFiles === 'Active';
      }
    });
  }

  markOffboardingSettlementPaid(): void {
    const settlement = this.selectedOffboardingSettlement;
    if (!settlement || settlement.status === 'Paid' || !this.selectedOffboardingRequest) {
      return;
    }

    settlement.status = 'Paid';
    settlement.paidDate = this.getLocalDateInputValue();
  }

  archiveOffboardingRequest(): void {
    const request = this.selectedOffboardingRequest;
    const note = this.offboardingArchiveNote.trim();
    if (!request) {
      return;
    }
    if (!note) {
      this.offboardingArchiveMessage = 'Add an archive note before archiving this request.';
      return;
    }
    if (this.offboardingArchiveRows.some((row) => row.requestNo === request.requestNo)) {
      this.offboardingArchiveMessage = 'This request is already in the employee archive.';
      return;
    }

    this.offboardingArchiveRows.unshift({
      requestNo: request.requestNo,
      employee: request.employee,
      employeeMeta: request.employeeMeta,
      archivedAt: new Date().toISOString().slice(0, 10),
      totalSettlement: request.totalSettlement,
      reason: note,
      action: 'Restore'
    });
    this.offboardingArchiveMessage = 'Termination and employee records were archived.';
  }

  openOffboardingArchivedRequest(requestNo: string): void {
    const request = this.offboardingRequestRows.find((row) => row.requestNo === requestNo);
    if (!request) {
      throw new Error(`Missing offboarding request for archived record ${requestNo}.`);
    }
    this.openOffboardingRequest(request);
  }

  openOffboardingRestoreDialog(requestNo: string): void {
    if (!this.offboardingArchiveRows.some((row) => row.requestNo === requestNo)) {
      throw new Error(`Cannot restore missing archived request ${requestNo}.`);
    }
    this.offboardingRestoreRequestNo = requestNo;
    this.offboardingRestoreReason = '';
    this.offboardingRestoreMessage = '';
    this.isOffboardingRestoreDialogOpen = true;
  }

  cancelOffboardingRestore(): void {
    this.isOffboardingRestoreDialogOpen = false;
    this.offboardingRestoreRequestNo = null;
    this.offboardingRestoreReason = '';
    this.offboardingRestoreMessage = '';
  }

  confirmOffboardingRestore(): void {
    const requestNo = this.offboardingRestoreRequestNo;
    const restoreReason = this.offboardingRestoreReason.trim();
    if (!requestNo) {
      return;
    }
    if (!restoreReason) {
      this.offboardingRestoreMessage = 'Enter a reason for restoring this employee record.';
      return;
    }

    const archiveIndex = this.offboardingArchiveRows.findIndex((row) => row.requestNo === requestNo);
    const request = this.offboardingRequestRows.find((row) => row.requestNo === requestNo);
    if (archiveIndex < 0 || !request) {
      this.offboardingRestoreMessage = 'The archived record or its original request could not be found.';
      return;
    }

    request.status = 'Approved';
    request.statusClass = 'approved';
    request.progressColor = request.clearance === 100 ? '#00bd83' : '#635bff';
    request.restorationReason = restoreReason;
    this.offboardingArchiveRows.splice(archiveIndex, 1);
    this.offboardingRequestSearch = '';
    this.offboardingRequestTypeFilter = 'All Termination Types';
    this.offboardingRequestStatusFilter = 'All Statuses';
    this.offboardingPage = 1;
    this.offboardingTab = 'requests';
    this.cancelOffboardingRestore();
  }

  exportOffboardingArchiveReport(): void {
    const rows = this.filteredOffboardingArchiveRows;
    const worksheet = XLSX.utils.aoa_to_sheet([
      ['Request No.', 'Employee', 'Archived At', 'Total Settlement (SAR)', 'Reason'],
      ...rows.map((row) => [row.requestNo, row.employee, row.archivedAt, row.totalSettlement, row.reason])
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Employee Archive');
    XLSX.writeFile(workbook, `offboarding-archive-${this.getLocalDateInputValue()}.xlsx`);
  }

  printOffboardingClearance(): void {
    window.print();
  }

  exportOffboardingSettlement(): void {
    window.print();
  }

  exportOffboardingSettlementsExcel(): void {
    this.offboardingSettlementExportMessage = '';
    const headers = [
      'Employee',
      'Request No.',
      'Effective Date',
      'Base Salary (SAR)',
      'EOSB (SAR)',
      'Vacation Pay (SAR)',
      'Deductions (SAR)',
      'Net Settlement (SAR)',
      'Payment Status'
    ];
    const rows = this.offboardingSettlementRows.map((row) => [
      row.employee,
      row.requestNo,
      row.effectiveDate,
      row.baseSalary,
      row.eosb,
      row.vacationPay,
      row.deductions,
      row.netSettlement,
      row.status
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([
      ['Settlement & End of Service Reports'],
      ['Total Settlement Value (SAR)', this.offboardingSettlementTotals.total],
      ['Paid Settlements (SAR)', this.offboardingSettlementTotals.paid],
      ['Unpaid Pending (SAR)', this.offboardingSettlementTotals.unpaid],
      [],
      headers,
      ...rows
    ]);
    worksheet['!cols'] = [
      { wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 16 },
      { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 16 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Settlements');
    XLSX.writeFile(workbook, `offboarding-settlements-${this.getLocalDateInputValue()}.xlsx`);
  }

  async exportOffboardingSettlementsPdf(): Promise<void> {
    this.offboardingSettlementExportMessage = '';
    const settlementPanel = document.querySelector<HTMLElement>('.offboarding-settlement-panel');
    if (!settlementPanel) {
      this.offboardingSettlementExportMessage = 'Could not find the settlement report to export.';
      return;
    }

    const report = settlementPanel.cloneNode(true) as HTMLElement;
    report.querySelector('.settlement-actions')?.remove();
    report.querySelector('.table-filter-row')?.remove();
    report.querySelector('.settlement-export-message')?.remove();
    report.style.width = '1100px';
    report.style.background = '#ffffff';

    try {
      const { default: html2pdf } = await import('html2pdf.js');
      await html2pdf()
        .set({
          margin: 8,
          filename: `offboarding-settlements-${this.getLocalDateInputValue()}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
        })
        .from(report)
        .save();
    } catch (error) {
      console.error('Failed to export Offboarding settlements as PDF.', error);
      this.offboardingSettlementExportMessage = 'PDF export failed. Please try again.';
    }
  }

  readonly onboardingTasks: OnboardingTask[] = [
    { id: 'mohammed-qiwa', title: 'Register Contract on Qiwa Platform', employeeName: 'م. محمود إبراهيم عفيفي (مهندس موقع مدني)', dueDate: '2026-06-05', completed: true },
    { id: 'mohammed-medical', title: 'Issue CCHI Medical Insurance', employeeName: 'م. محمود إبراهيم عفيفي (مهندس موقع مدني)', dueDate: '2026-06-10', completed: true },
    { id: 'mohammed-gosi', title: 'Register in GOSI Portal', employeeName: 'م. محمود إبراهيم عفيفي (مهندس موقع مدني)', dueDate: '2026-08-25', completed: false },
    { id: 'sarah-laptop', title: 'Issue Laptop & Field Safety Gear', employeeName: 'سارة بنت صالح الغامدي (أخصائية عمليات الموارد البشرية والتوظيف)', dueDate: '2026-06-16', completed: true },
    { id: 'sarah-email', title: 'Activate Corporate Email & Single Sign-On', employeeName: 'سارة بنت صالح الغامدي (أخصائية عمليات الموارد البشرية والتوظيف)', dueDate: '2026-06-16', completed: true },
    { id: 'sarah-iban', title: 'Link IBAN to WPS System', employeeName: 'سارة بنت صالح الغامدي (أخصائية عمليات الموارد البشرية والتوظيف)', dueDate: '2026-08-30', completed: false }
  ];
  readonly recruitmentRequisitions: JobRequisition[] = [
    { id: 'REQ-2026-001', title: 'مهندس موقع مدني أول (Senior Civil Site Engineer)', department: 'إدارة المشاريع والعمليات', positions: 3, priority: 'High', status: 'Submitted', requestedBy: 'م. أحمد كمال (مدير المشاريع)', salary: 18000, experience: '7+ yrs exp', requestedDate: '2026-08-01', filled: 0, project: 'PRJ-2026-01: Riyadh Tower', reason: 'Expansion', reasonDescription: 'لشركة ولتة وانشاء الإشاعات الرئيسية بمشروع الرياض البحادي', qualifications: ['بكالوريوس هندسة مدنية', 'اعتماد هيئة المهندسين (درجة محترف)', 'PMP شهادة'], skills: ['AutoCAD', 'Revit', 'إدارة المقاولين من الباطن', 'قراءة المخططات التفصيلية'], notes: 'تطلب المنشأة الخبرة المباشرة في الموقع.' },
    { id: 'REQ-2026-002', title: 'محاسب تكاليف مشاريع (Project Cost Accountant)', department: 'المالية والحسابات', positions: 1, priority: 'Medium', status: 'Approved', requestedBy: 'أ. طارق محمود (المدير المالي)', salary: 12000, experience: '4+ yrs exp', requestedDate: '2026-08-04', filled: 0 },
    { id: 'REQ-2026-003', title: 'أخصائي استقطاب وتوظيف (Talent Acquisition Specialist)', department: 'الموارد البشرية والشؤون الإدارية', positions: 1, priority: 'High', status: 'Approved', requestedBy: 'نورة الشهري (مديرة الموارد البشرية)', salary: 11500, experience: '3+ yrs exp', requestedDate: '2026-08-05', filled: 0 },
    { id: 'REQ-2026-004', title: 'مدير عقود ومشتريات (Contracts & Procurement Manager)', department: 'المشتريات وسلسلة الإمداد', positions: 1, priority: 'High', status: 'Submitted', requestedBy: 'خالد الغامدي (مدير المشتريات)', salary: 28000, experience: '10+ yrs exp', requestedDate: '2026-08-10', filled: 0 },
    { id: 'REQ-2026-005', title: 'مهندس سلامة وصحة مهنية (HSE Engineer)', department: 'التشغيل والصيانة', positions: 2, priority: 'High', status: 'Approved', requestedBy: 'مهند الشهري (مدير السلامة)', salary: 14000, experience: '5+ yrs exp', requestedDate: '2026-08-11', filled: 0 },
    { id: 'REQ-2026-006', title: 'مساح أراضي ومواقع (Land Surveyor)', department: 'إدارة المشاريع والعمليات', positions: 2, priority: 'Medium', status: 'Submitted', requestedBy: 'م. أحمد كمال (مدير المشاريع)', salary: 9500, experience: '4+ yrs exp', requestedDate: '2026-08-12', filled: 0 },
    { id: 'REQ-2026-007', title: 'مطور أنظمة وخدمات سحابية (Cloud Systems Developer)', department: 'الهندسة والتطوير', positions: 1, priority: 'Low', status: 'Submitted', requestedBy: 'د. سامي العتيبي (مدير التقنية)', salary: 15000, experience: '3+ yrs exp', requestedDate: '2026-08-14', filled: 0 },
    { id: 'REQ-2026-008', title: 'مدير مشروع إنشاءات (Construction Project Manager)', department: 'إدارة المشاريع والعمليات', positions: 1, priority: 'High', status: 'Closed', requestedBy: 'م. أحمد كمال (مدير المشاريع)', salary: 35000, experience: '12+ yrs exp', requestedDate: '2026-07-20', filled: 1 },
    { id: 'REQ-2026-009', title: 'أخصائي علاقات حكومية (معقب)', department: 'الموارد البشرية والشؤون الإدارية', positions: 1, priority: 'Medium', status: 'Closed', requestedBy: 'نورة الشهري (مديرة الموارد البشرية)', salary: 9000, experience: '5+ yrs exp', requestedDate: '2026-07-18', filled: 1 },
    { id: 'REQ-2026-010', title: 'مهندس ميكانيكا وكهرباء (MEP Engineer)', department: 'الهندسة والتطوير', positions: 2, priority: 'Medium', status: 'Submitted', requestedBy: 'م. أحمد كمال (مدير المشاريع)', salary: 16000, experience: '6+ yrs exp', requestedDate: '2026-08-15', filled: 0 }
  ];
  readonly recruitmentCandidates: RecruitmentCandidate[] = this.createRecruitmentCandidates();
  readonly recruitmentInterviews: HumanResourcesRecruitmentInterview[] = [];
  readonly recruitmentOnboardingTasks: RecruitmentOnboardingTask[] = [
    { id: 'RT-001', title: 'استلام العقد الموقع والمصدق عليه', description: 'تأكيد رفع العقد الموقع إلكترونياً على منصة قوى وتخزين النسخة الورقية بأرشيف الموارد البشرية.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Document', dueDate: '2026-08-12', assignedTo: 'نورة الشهري (مديرة الموارد البشرية)', status: 'Completed' },
    { id: 'RT-002', title: 'إضافة الحساب البنكي برقم البيان (IBAN)', description: 'تسجيل بيانات البيان مع شهادة البنك للتحويل الشهري ضمن مسيرات الرواتب.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Document', dueDate: '2026-08-13', assignedTo: 'طاهر المحاسب', status: 'Completed' },
    { id: 'RT-003', title: 'تفعيل التأمين الطبي وإصدار البوليصة', description: 'ربط الموظف والتابعين في بوابة شركة بوبا للرعاية الصحية.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Document', dueDate: '2026-08-14', assignedTo: 'أخصائي المزايا والتعويضات', status: 'In Progress' },
    { id: 'RT-004', title: 'إنشاء حساب النظام والبريد الإلكتروني المؤسسي', description: 'بوابات الشركة الداخلية مع صلاحيات الموارد البشرية Google Workspace وتهيئة حساب الموظف.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Account', dueDate: '2026-08-14', assignedTo: 'د. سامي العتيبي (مدير التقنية)', status: 'Completed' },
    { id: 'RT-005', title: 'تجهيز جهاز العمل والمستلزمات المكتبية', description: 'تسليم جهاز محمول مع ملحقاته والتوقيع على عهدة الجهاز.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Equipment', dueDate: '2026-08-15', assignedTo: 'قسم تقنية المعلومات والمخزن', status: 'In Progress' },
    { id: 'RT-006', title: 'إكمال بيانات الهوية الوطنية / الإقامة والطلب', description: 'التحقق من سريان الهوية والتحديث لدى الجهات المختصة.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Document', dueDate: '2026-08-15', assignedTo: 'أخصائي العلاقات الحكومية', status: 'Pending' },
    { id: 'RT-007', title: 'تقديم المؤهلات والشهادات الأصلية للمطابقة', description: 'مطابقة شهادة البكالوريوس الأصلية وسجل الدرجات المصدقة.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Document', dueDate: '2026-08-17', assignedTo: 'الموارد البشرية', status: 'Pending' },
    { id: 'RT-008', title: 'استلام البطاقة الوظيفية وبوابة الدخول الذكية', description: 'طباعة وتسليم بطاقة تعريف الموظف وتهيئة الدخول للأبواب.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Other', dueDate: '2026-08-19', assignedTo: 'الأمن والسلامة بالمبنى', status: 'Pending' },
    { id: 'RT-009', title: 'إكمال برنامج التدريب التعريفي بثقافة الشركة', description: 'حضور الجلسة التعريفية بالسياسات والأنظمة الداخلية مع مدير القطاع.', employeeName: 'ريم بنت مساعد العتيبي', employeeJob: 'أخصائية استقطاب وتوظيف', category: 'Training', dueDate: '2026-09-12', assignedTo: 'مديرة الموارد البشرية', status: 'Pending' },
    { id: 'RT-010', title: 'استلام العقد الموقع وتفعيل قوى للموظف', description: 'تأكيد العقد وتحديد ميزانية المشروع السعودي.', employeeName: 'م. إبراهيم بن صالح الغامدي', employeeJob: 'مدير مشروع إنشاءات', category: 'Document', dueDate: '2026-08-01', assignedTo: 'نورة الشهري (مديرة الموارد البشرية)', status: 'Completed' },
    { id: 'RT-011', title: 'تسليم معدات السلامة والتعريف بالموقع', description: 'تسليم سترة سلامة وخوذة وحذاء موقع وزيارة الموقع مع مسؤول السلامة.', employeeName: 'م. إبراهيم بن صالح الغامدي', employeeJob: 'مدير مشروع إنشاءات', category: 'Equipment', dueDate: '2026-08-03', assignedTo: 'قسم الحركة والخدمات', status: 'Completed' }
  ];
  readonly recruitmentDepartments: RecruitmentDepartmentMetric[] = [
    { name: 'إدارة المشاريع والعمليات', total: 6, filled: 1 },
    { name: 'المالية والحسابات', total: 1, filled: 0 },
    { name: 'الموارد البشرية والشؤون الإدارية', total: 2, filled: 1 },
    { name: 'المشتريات وسلسلة الإمداد', total: 1, filled: 0 },
    { name: 'التشغيل والصيانة', total: 2, filled: 0 },
    { name: 'الهندسة والتطوير', total: 3, filled: 0 }
  ];
  selectedProfileEmployeeNumber = 'EMP-2026-001';
  profileEditMode = false;
  profileEditDraft: Partial<EmployeeProfile> | null = null;
  profileTerminationDialogOpen = false;
  terminationEmployeeNumber: string | null = null;
  terminationDate = '2026-08-31';
  terminationReason: TerminationReason = 'Resignation';
  terminationNotes = '';
  terminationMessage = '';
  readonly terminationReasonOptions: TerminationReason[] = [
    'Resignation',
    'Contract Expiry',
    'Employer Termination',
    'Mutual Agreement'
  ];
  profileMessage = '';
  newProfileDocumentType = 'National ID / Iqama';
  newProfileDocumentName = '';
  newProfileDocumentFile: File | null = null;
  readonly directoryAttachmentCategories = [
    'Employment Contract',
    'National ID',
    'Iqama',
    'Passport',
    'Degree Certificate',
    'Professional License',
    'Other File'
  ];
  alertSearchTerm = '';
  alertTypeFilter = '';
  alertSeverityFilter = '';
  alertStatusFilter = 'active';
  alertSortAscending = true;
  alertPageSize = 10;
  alertPage = 1;
  selectedAlert: ExpiryAlert | null = null;
  selectedAlertEmail: AlertEmailLog | null = null;
  readonly alertActionNotes: Record<string, string> = {};
  selectedCalendarDate = '';
  calendarMonth = 7;
  calendarYear = 2026;
  alertDaysBeforeExpiry = 60;
  probationAlertDays = 15;
  dailyExpiredAlerts = true;
  weeklySummaryEmails = true;
  instantEmailNotifications = true;
  alertRulesSaved = false;
  alertActionMessage = '';
  alertLastRefreshedAt: string | null = null;
  persistenceError: string | null = null;
  persistenceReady = false;
  persistenceLoading = false;
  private localPersistenceError: string | null = null;
  private readonly backendErrorSubscription: Subscription;
  readonly expiryAlertStatuses: Record<string, ExpiryAlertStatus> = {};
  selectedSelfServiceEmployee = 'EMP-2026-001';
  annualStatementEmployee: PayrollRecord | null = null;
  selectedPayslip: Payslip | null = null;
  isPayslipModalOpen = false;
  selectedPayrollEmployeePayslip: PayrollEmployeePayslip | null = null;
  isPayrollEmployeePayslipOpen = false;
  private selfServicePayslipPeriod: Pick<Payslip, 'period' | 'payDate'> | null = null;
  payrollPayslipMessage = '';
  selectedPayslipEmailPreview: PayslipDelivery | null = null;
  searchTerm = '';
  departmentFilter = '';
  projectFilter = '';
  statusFilter = '';
  nationalityFilter = '';
  contractTypeFilter = '';
  payrollSearchTerm = '';
  payrollDepartmentFilter = '';
  payrollNationalityFilter = '';
  payrollGosiFilter = '';
  reportType = 'monthly';
  reportYear = 2026;
  reportMonth = 6;
  reportDepartment = '';
  reportEmployee = '';
  gosiRunPeriod = '6/2026';
  costCenterRunPeriod = '6/2026';
  mailerRunPeriod = '6/2026';
  auditSearchTerm = '';
  auditActionFilter = '';
  auditUserFilter = '';
  emailsDispatched = false;
  pageSize = 10;
  currentPage = 1;
  payrollPage = 1;
  payrollPageSize = 10;

  readonly payrollWizardMonths = [
    { value: '1', label: '(01) يناير' },
    { value: '2', label: '(02) فبراير' },
    { value: '3', label: '(03) مارس' },
    { value: '4', label: '(04) أبريل' },
    { value: '5', label: '(05) مايو' },
    { value: '6', label: '(06) يونيو' },
    { value: '7', label: '(07) يوليو' },
    { value: '8', label: '(08) أغسطس' },
    { value: '9', label: '(09) سبتمبر' },
    { value: '10', label: '(10) أكتوبر' },
    { value: '11', label: '(11) نوفمبر' },
    { value: '12', label: '(12) ديسمبر' }
  ];

  readonly payrollWizardYears = ['2025', '2026', '2027', '2028'];
  readonly payrollWizardStepLabels = ['Pay Period', 'Validate Data', 'Review Calcs', 'GL Journal', 'Process & Post'];

  get activeSection(): HumanResourcesSection {
    return this.currentSection;
  }

  constructor(private readonly humanResourcesService: HumanResourcesService) {
    this.backendErrorSubscription = this.humanResourcesService.backendError$.subscribe((error) => {
      this.persistenceError = this.localPersistenceError ?? error;
    });
    this.activePayrollTab = PAYROLL_TAB_BY_SECTION[this.currentSection] ?? 'runs';
    this.activeAnalyticsView = this.currentSection === 'report-generator' ? 'report-generator' : 'dashboard';
    try {
      const savedData = this.humanResourcesService.load(this.createHumanResourcesPersistedData());
      this.restoreHumanResourcesPersistedData(savedData);
      if (!this.humanResourcesService.hasBackend) {
        this.persistenceReady = true;
        return;
      }

      this.persistenceLoading = true;
      this.humanResourcesService.loadFromBackend().subscribe({
        next: (serverData) => {
          const currentData = serverData ?? savedData;
          if (serverData) {
            this.restoreHumanResourcesPersistedData(serverData);
          }
          try {
            this.humanResourcesService.save(currentData);
            this.localPersistenceError = null;
          } catch (error: unknown) {
            if (!(error instanceof HumanResourcesPersistenceError)) {
              throw error;
            }
            this.localPersistenceError = error.message;
            this.persistenceError = error.message;
          }
          this.persistenceReady = true;
          this.persistenceLoading = false;
        },
        error: () => {
          this.persistenceReady = true;
          this.persistenceLoading = false;
          this.persistenceError = this.localPersistenceError
            ?? this.humanResourcesService.backendError;
        }
      });
    } catch (error: unknown) {
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      this.localPersistenceError = error.message;
      this.persistenceError = error.message;
    }
  }

  set activeSection(section: HumanResourcesSection) {
    if (this.currentSection === 'directory' && section !== 'directory') {
      this.resetDirectoryFilters();
    }
    this.currentSection = section;
    const payrollTab = PAYROLL_TAB_BY_SECTION[section];
    if (payrollTab) {
      this.activePayrollTab = payrollTab;
      this.activeAnalyticsView = section === 'report-generator' ? 'report-generator' : 'dashboard';
    }
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(this.activeSectionStorageKey, section);
    }
  }

  private loadStoredSection(): HumanResourcesSection {
    if (typeof window === 'undefined') {
      return 'dashboard';
    }
    const storedSection = window.sessionStorage.getItem(this.activeSectionStorageKey);
    return isHumanResourcesSection(storedSection) ? storedSection : 'dashboard';
  }

  readonly payrollRuns: PayrollRun[] = [
    { period: 'يونيو 2026', runId: 'run-2026-06', grossPay: 859342, deductions: 70932, processedDate: '٢٠٢٦/٦/٢٥' },
    { period: 'مايو 2026', runId: 'run-2026-05', grossPay: 860628, deductions: 70932, processedDate: '٢٠٢٦/٥/٢٥' },
    { period: 'أبريل 2026', runId: 'run-2026-04', grossPay: 859986, deductions: 70932, processedDate: '٢٠٢٦/٤/٢٥' },
    { period: 'مارس 2026', runId: 'run-2026-03', grossPay: 859342, deductions: 70932, processedDate: '٢٠٢٦/٣/٢٥' },
    { period: 'فبراير 2026', runId: 'run-2026-02', grossPay: 860628, deductions: 70932, processedDate: '٢٠٢٦/٢/٢٥' },
    { period: 'يناير 2026', runId: 'run-2026-01', grossPay: 859986, deductions: 70932, processedDate: '٢٠٢٦/١/٢٥' },
    { period: 'ديسمبر 2025', runId: 'run-2025-12', grossPay: 859342, deductions: 70932, processedDate: '٢٠٢٥/١٢/٢٥' },
    { period: 'نوفمبر 2025', runId: 'run-2025-11', grossPay: 860628, deductions: 70932, processedDate: '٢٠٢٥/١١/٢٥' },
    { period: 'أكتوبر 2025', runId: 'run-2025-10', grossPay: 859986, deductions: 70932, processedDate: '٢٠٢٥/١٠/٢٥' },
    { period: 'سبتمبر 2025', runId: 'run-2025-09', grossPay: 859342, deductions: 70932, processedDate: '٢٠٢٥/٩/٢٥' },
    { period: 'أغسطس 2025', runId: 'run-2025-08', grossPay: 860628, deductions: 70932, processedDate: '٢٠٢٥/٨/٢٥' },
    { period: 'يوليو 2025', runId: 'run-2025-07', grossPay: 859986, deductions: 70932, processedDate: '٢٠٢٥/٧/٢٥' }
  ];

  private readonly juneWpsExportRecords: WpsExportRecord[] = [
    { employeeId: 'EMP-2026-001', name: 'سليمان بن عبدالمجيد الراجحي', nationalId: '1010029302', iban: 'SA0380000000123456789001', bankCode: 'RJHI', basic: 65000, housing: 16250, otherEarnings: 168000, deductions: 5450, netPay: 243800 },
    { employeeId: 'EMP-2026-002', name: 'م. فهد بن خالد العتيبي', nationalId: '1010029302', iban: 'SA4410000009876543210002', bankCode: 'RJHI', basic: 24000, housing: 6000, otherEarnings: 9250, deductions: 6000, netPay: 33250 },
    { employeeId: 'EMP-2026-003', name: 'نورة الشهري', nationalId: '1010029302', iban: 'SA9880000000112233445503', bankCode: 'RJHI', basic: 22000, housing: 5500, otherEarnings: 21359, deductions: 3025, netPay: 45834 },
    { employeeId: 'EMP-2026-004', name: 'يارا القحطاني', nationalId: '1010029302', iban: 'SA7720000000998877665504', bankCode: 'RIBL', basic: 19500, housing: 4875, otherEarnings: 5085, deductions: 5577, netPay: 23883 },
    { employeeId: 'EMP-2026-005', name: 'م. محمود عفيفي', nationalId: '1010029302', iban: 'SA1280000000334455667705', bankCode: 'RJHI', basic: 11000, housing: 2750, otherEarnings: 3719, deductions: 0, netPay: 17469 },
    { employeeId: 'EMP-2026-006', name: 'عبدالمجيد الشهري', nationalId: '1010029302', iban: 'SA3320000000556677889906', bankCode: 'RIBL', basic: 14000, housing: 3500, otherEarnings: 11375, deductions: 3525, netPay: 25350 },
    { employeeId: 'EMP-2026-007', name: 'راجش كومار', nationalId: '1010029302', iban: 'SA5530000000129988776607', bankCode: 'RJHI', basic: 9500, housing: 2375, otherEarnings: 7688, deductions: 2000, netPay: 17563 },
    { employeeId: 'EMP-2026-008', name: 'محمد عثمان خان', nationalId: '1010029302', iban: 'SA6640000000778899001108', bankCode: 'RJHI', basic: 8500, housing: 2125, otherEarnings: 3160, deductions: 0, netPay: 13785 },
    { employeeId: 'EMP-2026-009', name: 'ماريا سانتوس', nationalId: '1010029302', iban: 'SA7780000000223344556609', bankCode: 'RJHI', basic: 7500, housing: 1875, otherEarnings: 4886, deductions: 2629, netPay: 11632 },
    { employeeId: 'EMP-2026-010', name: 'م. طارق عثمان', nationalId: '1010029303', iban: 'SA1180000000554433221110', bankCode: 'RJHI', basic: 12500, housing: 3125, otherEarnings: 3758, deductions: 0, netPay: 19383 },
    { employeeId: 'EMP-2026-011', name: 'سارة الغامدي', nationalId: '1010029303', iban: 'SA8810000000990011223311', bankCode: 'RJHI', basic: 11000, housing: 2750, otherEarnings: 1844, deductions: 1513, netPay: 14081 },
    { employeeId: 'EMP-2026-012', name: 'م. خالد بن ناصر الدوسري', nationalId: '1010029303', iban: 'SA2280000000667788990012', bankCode: 'RJHI', basic: 15500, housing: 3875, otherEarnings: 11695, deductions: 4131, netPay: 26939 },
    { employeeId: 'EMP-2026-013', name: 'م. ريم المطيري', nationalId: '1010029303', iban: 'SA3310000000889900112213', bankCode: 'RIBL', basic: 16000, housing: 4000, otherEarnings: 2500, deductions: 2200, netPay: 20300 },
    { employeeId: 'EMP-2026-014', name: 'م. سامح مرسي', nationalId: '1010029303', iban: 'SA4410000000776655443314', bankCode: 'RJHI', basic: 14500, housing: 3625, otherEarnings: 11859, deductions: 2500, netPay: 27484 },
    { employeeId: 'EMP-2026-015', name: 'المحامي بدر العنزي', nationalId: '1010029303', iban: 'SA1180000000998877665515', bankCode: 'RJHI', basic: 21000, housing: 5250, otherEarnings: 3984, deductions: 3138, netPay: 27096 },
    { employeeId: 'EMP-2026-016', name: 'تركي الحارثي', nationalId: '1010029303', iban: 'SA0380000000112233445516', bankCode: 'RJHI', basic: 13000, housing: 3250, otherEarnings: 6047, deductions: 3224, netPay: 19073 },
    { employeeId: 'EMP-2026-017', name: 'طارق شاه', nationalId: '1010029303', iban: 'SA4480000000332211009917', bankCode: 'RJHI', basic: 7000, housing: 1750, otherEarnings: 5714, deductions: 4003, netPay: 10461 },
    { employeeId: 'EMP-2026-018', name: 'أمل الزهراني', nationalId: '1010029303', iban: 'SA1180000000776655443318', bankCode: 'RJHI', basic: 18000, housing: 4500, otherEarnings: 29625, deductions: 2475, netPay: 49650 },
    { employeeId: 'EMP-2026-024', name: 'ياسر الحربي', nationalId: '1010029303', iban: 'SA2280000000445566778824', bankCode: 'RJHI', basic: 15000, housing: 3750, otherEarnings: 11906, deductions: 4563, netPay: 26093 },
    { employeeId: 'EMP-2026-025', name: 'هند السبيعي', nationalId: '1010029304', iban: 'SA3380000000112233445525', bankCode: 'RJHI', basic: 10000, housing: 2500, otherEarnings: 1656, deductions: 1375, netPay: 12781 },
    { employeeId: 'EMP-2026-026', name: 'م. طارق المنصور', nationalId: '1010029304', iban: 'SA4410000000112233445526', bankCode: 'RIBL', basic: 17500, housing: 4375, otherEarnings: 17051, deductions: 4906, netPay: 34020 },
    { employeeId: 'EMP-2026-027', name: 'أحمد السيد النجار', nationalId: '1010029304', iban: 'SA5580000000223344556627', bankCode: 'RJHI', basic: 6500, housing: 1625, otherEarnings: 2417, deductions: 2085, netPay: 8457 },
    { employeeId: 'EMP-2026-028', name: 'فيكرام سينغ', nationalId: '1010029304', iban: 'SA6630000000334455667728', bankCode: 'RJHI', basic: 8000, housing: 2000, otherEarnings: 6850, deductions: 1000, netPay: 15850 },
    { employeeId: 'EMP-2026-029', name: 'هدى العتيبي', nationalId: '1010029304', iban: 'SA7780000000445566778829', bankCode: 'RJHI', basic: 10500, housing: 2625, otherEarnings: 1992, deductions: 1444, netPay: 13673 },
    { employeeId: 'EMP-2026-030', name: 'م. فيصل الشهري', nationalId: '1010029304', iban: 'SA8810000000556677889930', bankCode: 'RJHI', basic: 16500, housing: 4125, otherEarnings: 14047, deductions: 4169, netPay: 30503 }
  ];

  private readonly junePayrollRegisterDepartments = [
    'الموارد البشرية والشؤون الإدارية', 'إدارة المشاريع والعمليات', 'الموارد البشرية والشؤون الإدارية',
    'المالية والحسابات', 'الهندسة والتطوير', 'المشتريات وسلسلة الإمداد', 'المالية والحسابات',
    'التشغيل والصيانة', 'الموارد البشرية والشؤون الإدارية', 'الهندسة والتطوير',
    'الموارد البشرية والشؤون الإدارية', 'الهندسة والتطوير', 'الهندسة والتطوير',
    'الهندسة والتطوير', 'الموارد البشرية والشؤون الإدارية', 'التشغيل والصيانة',
    'التشغيل والصيانة', 'المبيعات وتطوير الأعمال', 'الموارد البشرية والشؤون الإدارية',
    'الموارد البشرية والشؤون الإدارية', 'الهندسة والتطوير', 'المشتريات وسلسلة الإمداد',
    'الهندسة والتطوير', 'المشتريات وسلسلة الإمداد', 'الهندسة والتطوير'
  ];

  private readonly junePayrollRegisterTransport = [
    5000, 2500, 2000, 1800, 1200, 1500, 1000, 1000, 800, 1200,
    1000, 1500, 1500, 1200, 2000, 2000, 800, 1500, 1500, 1000,
    1500, 800, 1000, 1000, 1500
  ];

  private readonly junePayrollRegisterGosi = [
    4950, 3300, 3025, 2681, 0, 1925, 0, 0, 0, 0,
    1513, 2131, 2200, 0, 2888, 1788, 0, 2475, 2063, 1375,
    2406, 0, 0, 1444, 2269
  ];

  private readonly junePayrollRegisterOvertime = [
    150000, 2250, 15859, 2285, 1719, 8875, 6188, 1660, 3586, 1758,
    344, 9195, 0, 9859, 984, 3047, 4414, 26125, 9406, 156,
    14051, 1117, 5250, 492, 11547
  ];

  private readonly profileOverrides: Record<string, Partial<EmployeeProfile>> = {
    'EMP-2026-001': {
      arabicName: 'سليمان بن عبدالمجيد الراجحي',
      englishName: 'Sulaiman Abdulmajeed Al-Rajhi',
      gender: 'Male',
      dateOfBirth: '1978-05-14',
      maritalStatus: 'Married',
      nationalId: '1029384756',
      passportNumber: 'K9876543',
      passportExpiry: '—',
      workEmail: '—',
      mobilePhone: '—',
      nationalAddress: '—',
      emergencyContactName: '—',
      emergencyContactPhone: '—',
      emergencyContactRelationship: '—',
      hireDate: '2018-01-01',
      probationEndDate: '2018-04-01',
      bankName: '—',
      iban: 'SA0380000000123456789001',
      gosiNumber: '—',
      medicalProvider: 'Bupa Arabia',
      medicalPolicyNumber: 'POL-9920182',
      medicalCoverageClass: 'Class A (VIP)',
      medicalExpiry: '2027-01-01',
      qualification: 'Bachelor Degree',
      specialization: 'Civil Engineering',
      graduationInstitute: 'KFUPM',
      graduationYear: '2019',
      professionalLicense: 'SCE-8839201',
      licenseExpiry: '2027-05-15'
    },
    'EMP-2026-012': { hireDate: '2022-01-15' }
  };
  private returnToEmployeeProfileAfterEdit = false;

  private readonly profileEdits: Record<string, Partial<EmployeeProfile>> = {};
  private readonly terminationRecordsByEmployee: Record<string, EmployeeTerminationRecord> = {};
  private readonly profileDocumentsByEmployee: Record<string, EmployeeDocument[]> = {
    'EMP-2026-001': [
      { type: 'Employment Contract', fileName: 'عقد_التوظيف_التنفيذي.pdf', uploadedAt: '2018-01-01' },
      { type: 'National ID', fileName: 'الهوية_الوطنية_الراجحي.jpg', uploadedAt: '2023-01-15' },
      { type: 'Passport', fileName: 'جواز_السفر.pdf', uploadedAt: '2024-05-10' }
    ]
  };
  private readonly profileAuditByEmployee: Record<string, EmployeeProfileAuditEntry[]> = {
    'EMP-2026-001': [
      { action: 'Employee profile created and verified', performedBy: 'HR Administrator', timestamp: '2026-01-05 09:30' }
    ]
  };

  readonly alertEmailLog: AlertEmailLog[] = [
    {
      subject: 'تقرير تنبيهات الموظفين الأسبوعي الشامل - شركة إعمار السعودية',
      recipient: 'hr-alerts@eemar-sa.com',
      type: 'Weekly Summary',
      sentDate: '2026-08-17 07:00',
      summary: { critical: 38, warning: 18, informational: 11 }
    },
    {
      subject: 'تنبيه عاجل جداً: انتهاء إقامة الموظف (محمود عفيفي)',
      recipient: 'n.shehri@eemar-sa.com',
      type: 'Critical Alert',
      sentDate: '2026-08-16 08:30',
      criticalAlert: {
        employeeName: 'محمود إبراهيم عفيفي',
        employeeNumber: 'EMP-2026-005',
        residenceNumber: '2491029384',
        documentType: 'إقامة مقيم',
        expiryDate: '2026-08-19',
        daysLeft: 2
      }
    }
  ];

  readonly alertTypeOptions = [
    { label: 'Iqama Expiry', value: 'Iqama Expiry' },
    { label: 'Passport Expiry', value: 'Passport Expiry' },
    { label: 'Work License Expiry', value: 'Work License Expiry' },
    { label: 'Contract Expiry', value: 'Contract Expiry' },
    { label: 'Medical Insurance', value: 'Medical Insurance Expiry' },
    { label: 'Driving License', value: 'Driving License Expiry' },
    { label: 'Professional Certs', value: 'Professional Cert Expiry' },
    { label: 'Probation End', value: 'Probation End' },
    { label: 'National ID Expiry', value: 'National ID Expiry' }
  ];
  readonly alertDocumentTypes = this.alertTypeOptions.map((option) => option.value);
  readonly alertStatusOptions = ['Pending', 'Acknowledged', 'Resolved'];
  readonly alertCustomMessages = ['إقامة الموظف تنتهي قريباً', 'جواز السفر يحتاج إلى تجديد', 'رخصة القيادة تنتهي قريباً', 'انتهاء فترة التجربة للموظف'];
  readonly alertedExpiryDates = ['2017-05-01', '2018-04-01', '2018-08-01', '2019-04-01', '2019-09-01', '2020-06-01', '2020-06-01', '2020-07-01', '2021-06-15', '2021-11-01'];
  readonly calendarAlertDays = [18, 19, 20, 21, 25, 28, 30];

  private readonly payrollArabicNames = [
    'سليمان بن عبدالمجيد الراجحي', 'م. فهد بن خالد العتيبي', 'نورة الشهري', 'يارا القحطاني',
    'م. محمود عفيفي', 'عبدالمجيد الشهري', 'راجش كومار', 'محمد عثمان خان', 'ماريا سانتوس',
    'م. طارق عثمان', 'سارة الغامدي', 'م. خالد بن ناصر الدوسري', 'م. ريم المطيري', 'م. سامح مرسي',
    'المحامي بدر العنزي', 'تركي الحارثي', 'طارق شاه', 'أمل الزهراني', 'علي حسن',
    'فاروق شاهين', 'منى الدوسري', 'راميش باتيل', 'خالد المصري', 'ياسر الحربي', 'هند السبيعي'
  ];

  private readonly payrollBaseSalaries = [
    65000, 24000, 22000, 19500, 11000, 14000, 9500, 8500, 7500, 12500,
    11000, 15500, 16000, 14000, 21000, 12000, 7000, 18000, 8000, 8500,
    7000, 6500, 8000, 23000, 20000
  ];

  private readonly payrollAllowances = [
    34250, 13000, 11000, 7675, 4750, 6000, 3875, 3635, 3175, 6025,
    4350, 3875, 6500, 5125, 7850, 4250, 3300, 8000, 4000, 4500,
    4000, 3350, 3600, 6250, 13840
  ];

  private readonly payrollOvertimeAmounts = [
    150000, 2250, 15859, 2285, 1719, 8875, 6188, 1660, 3586, 1758,
    344, 9195, 0, 9859, 984, 3047, 4414, 26125, 9406, 156,
    14051, 1117, 5250, 9406, 11547
  ];

  private readonly payrollRunCostAllocationData = [
    { name: 'الإدارة العامة المركزية', employeeCount: 12, employerCost: 600302 },
    { name: 'أبراج العمر السكنية الفاخرة', employeeCount: 3, employerCost: 74717 },
    { name: 'توسعة محطة التحلية بالخبر', employeeCount: 2, employerCost: 52051 },
    { name: 'مجمع مكاتب الوسيل الإدارية', employeeCount: 3, employerCost: 100071 },
    { name: 'مستشفى شرق جدة التخصصي', employeeCount: 2, employerCost: 44821 },
    { name: 'طريق الوسيل السريع الساحلي', employeeCount: 3, employerCost: 46324 }
  ];

  readonly analyticsMonths = ['7/2025', '8/2025', '9/2025', '10/2025', '11/2025', '12/2025', '1/2026', '2/2026', '3/2026', '4/2026', '5/2026', '6/2026'];
  readonly payrollRunOptions = [...this.analyticsMonths].reverse();

  readonly departmentCostBars: AnalyticsBar[] = [
    { label: 'الموارد البشرية والشؤون الإدارية', value: 420000, color: '#102c50' },
    { label: 'المالية والحسابات', value: 42000, color: '#0e8175' },
    { label: 'الهندسة والتطوير', value: 50000, color: '#c9a641' },
    { label: 'المشتريات وسلسلة الإمداد', value: 225000, color: '#2563eb' },
    { label: 'التشغيل والصيانة', value: 55000, color: '#ed7800' },
    { label: 'المبيعات وتطوير الأعمال', value: 50000, color: '#7c3aed' },
    { label: 'إدارة المشاريع والعمليات', value: 50000, color: '#102c50' }
  ];

  readonly projectCostBars: AnalyticsBar[] = this.payrollRunCostAllocationData.map(({ name, employerCost }) => ({
    label: name,
    value: employerCost,
    color: '#108879'
  }));

  readonly roleSalaryBars: AnalyticsBar[] = [
    { label: 'الرئيس التنفيذي', value: 85000, color: '#102c50' },
    { label: 'مدير مشروع الموقع', value: 33000, color: '#102c50' },
    { label: 'مديرة الموارد البشرية', value: 30000, color: '#102c50' },
    { label: 'مراقب مالي أول', value: 27000, color: '#102c50' },
    { label: 'أخصائي مشتريات وتوريد', value: 19000, color: '#102c50' },
    { label: 'مهندس موقع مدني', value: 15000, color: '#102c50' },
    { label: 'محاسب مشروع أول', value: 17000, color: '#102c50' },
    { label: 'مسؤول السلامة والصحة المهنية', value: 21000, color: '#102c50' },
    { label: 'سكرتيرة تنفيذية للإدارة العليا', value: 13000, color: '#102c50' },
    { label: 'مهندس جودة وتدقيق خرسانة', value: 16000, color: '#102c50' },
    { label: 'مستشار قانوني وعقود المقاولات', value: 29000, color: '#102c50' },
    { label: 'مديرة المبيعات وتطوير العقود', value: 25000, color: '#102c50' }
  ];

  readonly payrollTrendPoints: PayrollTrendPoint[] = this.createPayrollTrendPoints();

  get selectedPayrollTrendPoint(): PayrollTrendPoint | null {
    return this.selectedAnalyticsMonthIndex === null
      ? null
      : this.payrollTrendPoints[this.selectedAnalyticsMonthIndex] ?? null;
  }

  getPayrollTrendPolyline(series: AnalyticsTrendSeries): string {
    return this.payrollTrendPoints.map((point) => {
      const y = series === 'employerCost'
        ? point.employerY
        : series === 'grossPay' ? point.grossY : point.netY;
      return `${point.x},${y}`;
    }).join(' ');
  }

  showPayrollTrendTooltip(index: number): void {
    this.selectedAnalyticsMonthIndex = index;
  }

  clearPayrollTrendTooltip(): void {
    this.selectedAnalyticsMonthIndex = null;
  }

  showAnalyticsBarTooltip(chart: AnalyticsBarChart, bar: AnalyticsBar, index: number): void {
    this.hoveredAnalyticsBar = { chart, bar, index };
  }

  clearAnalyticsBarTooltip(chart: AnalyticsBarChart): void {
    if (this.hoveredAnalyticsBar?.chart === chart) {
      this.hoveredAnalyticsBar = null;
    }
  }

  analyticsTooltipLeft(index: number, count: number): number {
    const position = count <= 1 ? 50 : index / (count - 1) * 100;
    return Math.max(16, Math.min(84, position));
  }

  analyticsSalaryTooltipTop(index: number): number {
    return Math.min(index * 18, 180);
  }

  private createPayrollTrendPoints(): PayrollTrendPoint[] {
    const chronologicalRuns = [...this.payrollRuns].reverse();
    return this.analyticsMonths.map((month, index) => {
      const run = chronologicalRuns[index];
      const grossPay = run?.grossPay ?? 0;
      const netPay = Math.max(0, grossPay - (run?.deductions ?? 0));
      const employerCost = grossPay + 58944;
      return {
        month,
        employerCost,
        grossPay,
        netPay,
        x: index * 600 / Math.max(1, this.analyticsMonths.length - 1),
        employerY: this.payrollTrendY(employerCost),
        grossY: this.payrollTrendY(grossPay),
        netY: this.payrollTrendY(netPay)
      };
    });
  }

  private payrollTrendY(value: number): number {
    return 235 - value / 1000000 * 212;
  }

  readonly reportTypes = [
    { value: 'monthly', label: 'Monthly Payroll Summary' },
    { value: 'yearly', label: 'Yearly Payroll Summary' },
    { value: 'employee-cost', label: 'Employee Cost Report' },
    { value: 'deductions', label: 'Deductions Report' },
    { value: 'gosi', label: 'GOSI Contributions Report' },
    { value: 'eos-accrual', label: 'End of Service Accrual Report' }
  ];

  readonly departments: Department[] = [
    { name: 'الموارد البشرية والشؤون الإدارية', count: 7 },
    { name: 'إدارة المشاريع والعمليات', count: 1 },
    { name: 'المالية والحسابات', count: 2 },
    { name: 'الهندسة والتطوير', count: 5 }
  ];

  readonly expiringContracts: ExpiringContract[] = [
    { number: 'EMP-2026-007', name: 'Rajesh Kumar Sharma', jobTitle: 'محاسب مشروع أول', contractEnd: '2026-09-15' },
    { number: 'EMP-2026-015', name: 'Adv. Bader Turki Al-Anazi', jobTitle: 'مستشار قانوني وعقود المقاولات', contractEnd: '2026-09-01' },
    { number: 'EMP-2026-024', name: 'Yasser Fahad Al-Harbi', jobTitle: 'أخصائي شبكات وأنظمة أمن المعلومات', contractEnd: '2026-08-25' }
  ];

  readonly employees: Employee[] = [
    { number: 'EMP-2026-001', name: 'Sulaiman Abdulmajeed Al-Rajhi', nationality: 'Saudi Arabia', phone: '1029384756', jobTitle: 'الرئيس التنفيذي', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'مجلس الإدارة', status: 'Active', attachments: 3, contractType: 'Indefinite' },
    { number: 'EMP-2026-002', name: 'Eng. Fahad Khalid Al-Otaibi', nationality: 'Saudi Arabia', phone: '1048293012', jobTitle: 'مدير مشروع الموقع', department: 'إدارة المشاريع والعمليات', project: 'أبراج العمر السكنية الفاخرة', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-003', name: 'Noura Abdulaziz Al-Shehri', nationality: 'Saudi Arabia', phone: '1092837465', jobTitle: 'مديرة الموارد البشرية', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-004', name: 'Yara Mohammad Al-Qahtani', nationality: 'Saudi Arabia', phone: '1073829102', jobTitle: 'مراقب مالي أول', department: 'المالية والحسابات', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-005', name: 'Eng. Mahmoud Ibrahim Afifi', nationality: 'Egypt', phone: '2981029384', jobTitle: 'مهندس موقع مدني', department: 'الهندسة والتطوير', project: 'توسعة محطة التحلية بالخبر', manager: 'م. فهد بن خالد العتيبي', status: 'Probation', attachments: 3, contractType: 'Fixed-term' },
    { number: 'EMP-2026-006', name: 'Abdulmajeed Saad Al-Shehri', nationality: 'Saudi Arabia', phone: '1064738291', jobTitle: 'أخصائي مشتريات وتوريد', department: 'المشتريات وسلسلة الإمداد', project: 'مجمع مكاتب الوسيل الإدارية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-007', name: 'Rajesh Kumar Sharma', nationality: 'India', phone: '2381920394', jobTitle: 'محاسب مشروع أول', department: 'المالية والحسابات', project: 'مستشفى شرق جدة التخصصي', manager: 'بارا القحطاني', status: 'Active', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-008', name: 'Muhammad Usman Khan', nationality: 'Pakistan', phone: '2591029381', jobTitle: 'مسؤول السلامة والصحة المهنية HSE', department: 'التشغيل والصيانة', project: 'طريق الوسيل السريع الساحلي', manager: 'م. فهد بن خالد العتيبي', status: 'Probation', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-009', name: 'Maria Cristina Santos', nationality: 'Philippines', phone: '2681029381', jobTitle: 'سكرتيرة تنفيذية للإدارة العليا', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-010', name: 'Eng. Tariq Ahmed Othman', nationality: 'Sudan', phone: '2771029382', jobTitle: 'مهندس جودة وتدقيق خرسانة QA/QC', department: 'الهندسة والتطوير', project: 'أبراج العمر السكنية الفاخرة', manager: 'م. فهد بن خالد العتيبي', status: 'Active', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-011', name: 'Sarah Saleh Al-Ghamdi', nationality: 'Saudi Arabia', phone: '1088776655', jobTitle: 'أخصائية عمليات الموارد البشرية والتوظيف', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'نورة الشهري', status: 'Probation', attachments: 2, contractType: 'Fixed-term' },
    { number: 'EMP-2026-012', name: 'Eng. Khalid Nasser Al-Dossary', nationality: 'Saudi Arabia', phone: '1055443322', jobTitle: 'مهندس كهربائي موقع', department: 'الهندسة والتطوير', project: 'توسعة محطة التحلية بالخبر', manager: 'م. فهد بن خالد العتيبي', status: 'On Leave', attachments: 1, contractType: 'Indefinite' },
    { number: 'EMP-2026-013', name: 'Eng. Reem Abdulaziz Al-Mutairi', nationality: 'Saudi Arabia', phone: '1033221100', jobTitle: 'مهندسة معماري وتصميم BIM', department: 'الهندسة والتطوير', project: 'الإدارة العامة المركزية', manager: 'م. فهد بن خالد العتيبي', status: 'On Leave', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-014', name: 'Eng. Sameh Abdelhamid Morsi', nationality: 'Egypt', phone: '2881029381', jobTitle: 'حاسب كميات ومستخلصات أول', department: 'الهندسة والتطوير', project: 'مجمع مكاتب الوسيل الإدارية', manager: 'م. فهد بن خالد العتيبي', status: 'On Leave', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-015', name: 'Adv. Bader Turki Al-Anazi', nationality: 'Saudi Arabia', phone: '1022114455', jobTitle: 'مستشار قانوني وعقود المقاولات', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-016', name: 'Turki Aaidh Al-Harthi', nationality: 'Saudi Arabia', phone: '1011998877', jobTitle: 'مشرف معدات وحركة آلات ثقيلة', department: 'التشغيل والصيانة', project: 'مستشفى شرق جدة التخصصي', manager: 'م. فهد بن خالد العتيبي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-017', name: 'Tariq Ahmed Shah', nationality: 'Pakistan', phone: '2471029381', jobTitle: 'مراقب عام أعمال مدنية وخرسانات', department: 'التشغيل والصيانة', project: 'طريق الوسيل السريع الساحلي', manager: 'م. فهد بن خالد العتيبي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-018', name: 'Amal Fahad Al-Zahrani', nationality: 'Saudi Arabia', phone: '1099887766', jobTitle: 'مديرة المبيعات تطوير عقود المناقصات', department: 'المبيعات وتطوير الأعمال', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-019', name: 'Ali El-Sayed Hassan', nationality: 'Egypt', phone: '2331029381', jobTitle: 'مهندس حاسب آلي وسفريات سابق', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'نورة الشهري', status: 'Terminated', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-020', name: 'Farooq Ahmed Shaheen', nationality: 'Jordan', phone: '2291029381', jobTitle: 'حاسب كميات سابق', department: 'الهندسة والتطوير', project: 'أبراج العمر السكنية الفاخرة', manager: 'م. فهد بن خالد العتيبي', status: 'Terminated', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-021', name: 'Mona Saad Al-Dossary', nationality: 'Saudi Arabia', phone: '1077665544', jobTitle: 'أخصائية استقبال سابقة', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'نورة الشهري', status: 'Terminated', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-022', name: 'Ramesh Kumar Patel', nationality: 'India', phone: '2119029381', jobTitle: 'فني كهرباء موقع سابق', department: 'التشغيل والصيانة', project: 'توسعة محطة التحلية بالخبر', manager: 'م. فهد بن خالد العتيبي', status: 'Terminated', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-023', name: 'Khaled Mohammed Al-Masry', nationality: 'Egypt', phone: '2281029381', jobTitle: 'سائق معدات خرسانة سابق', department: 'التشغيل والصيانة', project: 'مستشفى شرق جدة التخصصي', manager: 'تركي الحارثي', status: 'Terminated', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-024', name: 'Yasser Fahad Al-Harbi', nationality: 'Saudi Arabia', phone: '1044556677', jobTitle: 'أخصائي شبكات وأنظمة أمن المعلومات', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'سليمان بن عبدالمجيد الراجحي', status: 'Active', attachments: 1, contractType: 'Fixed-term' },
    { number: 'EMP-2026-025', name: 'Hind Nasser Al-Subaie', nationality: 'Saudi Arabia', phone: '1066554433', jobTitle: 'منسقة عقود وضمانات', department: 'الموارد البشرية والشؤون الإدارية', project: 'الإدارة العامة المركزية', manager: 'المحامي بدر العنزي', status: 'Probation', attachments: 1, contractType: 'Fixed-term' }
  ];

  get expiryAlerts(): ExpiryAlert[] {
    const criticalAlerts = Array.from({ length: 41 }, (_, index) => {
      const employee = this.employees[[21, 0, 16, 18, 22, 13, 19, 6, 1, 15][index] ?? (index % this.employees.length)];
      const severity: AlertSeverity = 'Critical';
      const calendarDay = this.calendarAlertDays[(index - 10) % this.calendarAlertDays.length];
      const date = index < 10
        ? this.alertedExpiryDates[index]
        : index < 17
          ? `2026-08-${String(calendarDay).padStart(2, '0')}`
          : `2026-${String(9 + Math.floor((index - 17) / 22)).padStart(2, '0')}-${String(((index * 7) % 27) + 1).padStart(2, '0')}`;
      const daysLeft = index < 41 ? index - 3500 : index < 59 ? (index - 40) * 2 : (index - 58) * 8;

      return {
        id: `EXP-${String(index + 1).padStart(3, '0')}`,
        employee,
        type: index < 10 ? 'Probation End' : this.alertDocumentTypes[(index - 10) % this.alertDocumentTypes.length],
        expiryDate: date,
        triggeredAt: ALERT_TRIGGERED_AT,
        daysLeft,
        severity,
        status: this.expiryAlertStatuses[`EXP-${String(index + 1).padStart(3, '0')}`] ?? 'Pending',
        message: index < 10
          ? `تنتهي فترة تجربة الموظف (${employee.name}) خلال فترة قريبة`
          : this.alertCustomMessages[index % this.alertCustomMessages.length]
      };
    });

    const buildSeededAlerts = (seeds: ExpiryAlertSeed[], firstId: number): ExpiryAlert[] =>
      seeds.map((seed, index) => {
        const employee = this.employees.find((item) => item.number === seed.employeeNumber);
        if (!employee) {
          throw new Error(`Unknown employee in expiry alert data: ${seed.employeeNumber}`);
        }

        const id = `EXP-${String(firstId + index).padStart(3, '0')}`;
        return {
          id,
          employee: { ...employee, name: seed.employeeName },
          type: seed.type,
          expiryDate: seed.expiryDate,
          triggeredAt: ALERT_TRIGGERED_AT,
          daysLeft: seed.daysLeft,
          severity: seed.severity,
          status: this.expiryAlertStatuses[id] ?? seed.status,
          message: `تنتهي ${ALERT_TYPE_ARABIC_DESCRIPTIONS[seed.type]} خلال ${seed.daysLeft} يوماً.`
        };
      });

    return [
      ...criticalAlerts,
      ...buildSeededAlerts(WARNING_EXPIRY_ALERTS, 42),
      ...buildSeededAlerts(INFORMATIONAL_EXPIRY_ALERTS, 60)
    ];
  }

  get filteredExpiryAlerts(): ExpiryAlert[] {
    const query = this.alertSearchTerm.trim().toLocaleLowerCase();
    return this.expiryAlerts
      .filter((alert) => !query || [
        alert.employee.name, alert.employee.number, alert.type, alert.message
      ].some((value) => value.toLocaleLowerCase().includes(query)))
      .filter((alert) => !this.alertTypeFilter || alert.type === this.alertTypeFilter)
      .filter((alert) => !this.alertSeverityFilter || alert.severity === this.alertSeverityFilter)
      .filter((alert) => this.alertStatusFilter === 'all'
        || (this.alertStatusFilter === 'active' ? alert.status !== 'Resolved' : alert.status === this.alertStatusFilter))
      .sort((left, right) => (left.expiryDate.localeCompare(right.expiryDate) * (this.alertSortAscending ? 1 : -1)));
  }

  get visibleExpiryAlerts(): ExpiryAlert[] {
    const start = (this.alertPage - 1) * this.alertPageSize;
    return this.filteredExpiryAlerts.slice(start, start + this.alertPageSize);
  }

  get alertPageCount(): number {
    return Math.max(1, Math.ceil(this.filteredExpiryAlerts.length / this.alertPageSize));
  }

  get firstVisibleAlert(): number {
    return this.filteredExpiryAlerts.length ? (this.alertPage - 1) * this.alertPageSize + 1 : 0;
  }

  get lastVisibleAlert(): number {
    return Math.min(this.alertPage * this.alertPageSize, this.filteredExpiryAlerts.length);
  }

  get activeAlertCount(): number {
    return this.expiryAlerts.filter((alert) => alert.status !== 'Resolved').length;
  }

  get criticalAlertCount(): number {
    return this.expiryAlerts.filter((alert) => alert.status !== 'Resolved' && alert.severity === 'Critical').length;
  }

  get warningAlertCount(): number {
    return this.expiryAlerts.filter((alert) => alert.status !== 'Resolved' && alert.severity === 'Warning').length;
  }

  get informationalAlertCount(): number {
    return this.expiryAlerts.filter((alert) => alert.status !== 'Resolved' && alert.severity === 'Informational').length;
  }

  get calendarMonthLabel(): string {
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(this.calendarYear, this.calendarMonth, 1)));
  }

  get calendarDays(): Array<AlertCalendarDay | null> {
    const firstWeekday = new Date(Date.UTC(this.calendarYear, this.calendarMonth, 1)).getUTCDay();
    const dayCount = new Date(Date.UTC(this.calendarYear, this.calendarMonth + 1, 0)).getUTCDate();
    return [
      ...Array<null>(firstWeekday).fill(null),
      ...Array.from({ length: dayCount }, (_, index) => {
        const day = index + 1;
        const date = `${this.calendarYear}-${String(this.calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return { date, day, alerts: this.expiryAlerts.filter((alert) => alert.expiryDate === date) };
      })
    ];
  }

  get selectedCalendarAlerts(): ExpiryAlert[] {
    return this.expiryAlerts.filter((alert) => alert.expiryDate === this.selectedCalendarDate);
  }

  get sentEmailCount(): number {
    return this.alertEmailLog.length;
  }

  get weeklySummaryCount(): number {
    return this.alertEmailLog.filter((email) => email.type === 'Weekly Summary').length;
  }

  get criticalDispatchCount(): number {
    return this.alertEmailLog.filter((email) => email.type === 'Critical Alert').length;
  }

  get onboardingCompletionRate(): number {
    return this.onboardingTasks.length
      ? Math.round(this.onboardingTasks.filter((task) => task.completed).length / this.onboardingTasks.length * 100)
      : 0;
  }

  get recruitmentDepartmentOptions(): string[] {
    return [
      'إدارة المشاريع والعمليات',
      'المالية والحسابات',
      'الموارد البشرية والشؤون الإدارية',
      'المشتريات وسلسلة الإمداد',
      'التشغيل والصيانة',
      'الهندسة والتطوير'
    ];
  }

  get recruitmentRequisitionStatusOptions(): RequisitionStatus[] {
    return [
      'Draft',
      'Submitted',
      'Approved',
      'Published',
      'Closed',
      'Rejected'
    ];
  }

  get recruitmentProjectOptions(): string[] {
    return [
      'General Corporate Role',
      'PRJ-2026-01: Riyadh Tower',
      'PRJ-2026-02: Dammam Residential',
      'PRJ-2026-03: Qiddiya Highway'
    ];
  }

  get pendingRecruitmentRequisitions(): JobRequisition[] {
    return this.recruitmentRequisitions.filter((requisition) => requisition.status === 'Submitted');
  }

  get filteredRequisitions(): JobRequisition[] {
    const query = this.recruitmentSearchTerm.trim().toLocaleLowerCase();
    return this.recruitmentRequisitions.filter((requisition) =>
      (!query || `${requisition.id} ${requisition.title} ${requisition.department} ${requisition.requestedBy}`.toLocaleLowerCase().includes(query))
      && (!this.recruitmentDepartmentFilter || requisition.department === this.recruitmentDepartmentFilter)
      && (!this.recruitmentRequisitionStatusFilter || requisition.status === this.recruitmentRequisitionStatusFilter)
      && (!this.recruitmentPriorityFilter || requisition.priority === this.recruitmentPriorityFilter)
    );
  }

  get filteredCandidates(): RecruitmentCandidate[] {
    const query = this.recruitmentSearchTerm.trim().toLocaleLowerCase();
    return this.recruitmentCandidates.filter((candidate) =>
      (!query || `${candidate.name} ${candidate.nationality} ${candidate.phone} ${candidate.currentJob} ${candidate.currentCompany}`.toLocaleLowerCase().includes(query))
      && (!this.candidateRequisitionFilter || candidate.requisitionId === this.candidateRequisitionFilter)
      && (!this.candidateStatusFilter || candidate.status === this.candidateStatusFilter)
      && (!this.candidateRatingFilter
        || (this.candidateRatingFilter === '0' ? candidate.rating === 0 : candidate.rating >= Number(this.candidateRatingFilter)))
    );
  }

  requisitionTitle(requisitionId: string): string {
    return this.recruitmentRequisitions.find((requisition) => requisition.id === requisitionId)?.title ?? 'Job requisition';
  }

  requisitionProjectLabel(project?: string): string {
    return project?.split(':')[0] || '—';
  }

  candidatesForRequisition(requisitionId: string): RecruitmentCandidate[] {
    return this.recruitmentCandidates.filter((candidate) => candidate.requisitionId === requisitionId);
  }

  requisitionSalary(requisitionId: string): number {
    return this.recruitmentRequisitions.find((requisition) => requisition.id === requisitionId)?.salary ?? 0;
  }

  stageIndex(status: CandidateStatus): number {
    return ['Applied', 'Screened', 'Interviewed', 'Offered', 'Hired'].indexOf(status);
  }

  get filteredRecruitmentOnboardingTasks(): RecruitmentOnboardingTask[] {
    return this.recruitmentOnboardingTasks.filter((task) =>
      (!this.onboardingEmployeeFilter || task.employeeName === this.onboardingEmployeeFilter)
      && (!this.onboardingCategoryFilter || task.category === this.onboardingCategoryFilter)
    );
  }

  get recruitmentTaskCompletionCount(): number {
    return this.recruitmentOnboardingTasks.filter((task) => task.status === 'Completed').length;
  }

  get recruitmentTaskCompletionRate(): number {
    return Math.round(this.recruitmentTaskCompletionCount / this.recruitmentOnboardingTasks.length * 100);
  }

  get recruitmentOnboardingEmployeeOptions(): string[] {
    return Array.from(new Set(this.recruitmentOnboardingTasks
      .map((task) => task.employeeName)
      .filter((employeeName) => !!employeeName)));
  }

  get allEmployeeNameOptions(): string[] {
    return Array.from(new Set(this.payrollRecords
      .map((employee) => employee.arabicName)
      .filter((employeeName) => !!employeeName)));
  }

  get openRequisitionCount(): number {
    return this.recruitmentRequisitions.filter((requisition) => requisition.status !== 'Closed').length;
  }

  get pendingRequisitionCount(): number {
    return this.recruitmentRequisitions.filter((requisition) => requisition.status === 'Submitted').length;
  }

  get highPriorityVacancyCount(): number {
    return this.recruitmentRequisitions
      .filter((requisition) => requisition.priority === 'High' && requisition.status !== 'Closed')
      .length;
  }

  get candidatesInInterviewCount(): number {
    return this.recruitmentCandidates.filter((candidate) => candidate.status === 'Screened' || candidate.status === 'Interviewed').length;
  }

  get offeredCandidateCount(): number {
    return this.recruitmentCandidates.filter((candidate) => candidate.status === 'Offered').length;
  }

  get hiredCandidateCount(): number {
    return this.recruitmentCandidates.filter((candidate) => candidate.status === 'Hired').length;
  }

  get totalRecruitmentPositions(): number {
    return this.recruitmentRequisitions.reduce((total, requisition) => total + requisition.positions, 0);
  }

  get unfilledRecruitmentPositions(): number {
    return this.recruitmentRequisitions.reduce((total, requisition) => total + requisition.positions - requisition.filled, 0);
  }

  get recruitmentFunnel(): Array<{ stage: string; count: number; percent: number; color: string }> {
    return [
      { stage: 'Applied', count: 33, percent: 100, color: '#334155' },
      { stage: 'Screened', count: 26, percent: 81, color: '#f59e0b' },
      { stage: 'Interviewed', count: 16, percent: 50, color: '#a855f7' },
      { stage: 'Offered', count: 6, percent: 19, color: '#2563eb' },
      { stage: 'Hired', count: 3, percent: 9, color: '#10b981' }
    ];
  }

  get totalVacancies(): number {
    return this.recruitmentDepartments.reduce((total, department) => total + department.total, 0);
  }

  get filledVacancies(): number {
    return this.recruitmentDepartments.reduce((total, department) => total + department.filled, 0);
  }

  private createRecruitmentCandidates(): RecruitmentCandidate[] {
    const examples = [
      { name: 'مهند عبدالكريم الدوسري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 112 3344', email: 'm.aldossary@gmail.com', cvFileName: 'CV_مهند_عبدالكريم_الدوسري.pdf', panelNotes: 'خبرة متميزة في إدارة الموقع وتنفيذ ومتابعة الخرسانات. ممتاز باللغة الإنجليزية.', requisitionId: 'REQ-2026-001', currentJob: 'مهندس مدني', currentCompany: 'شركة المنار للمقاولات', experience: 8, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'م. حسام الدين شريف', nationality: 'مصر (Egypt)', phone: '+966 55 998 7766', email: 'hossam.sherif@eng-construct.com', cvFileName: 'CV_م.حسام_الدين_شريف_.pdf', panelNotes: 'مرشح استثنائي. أظهر معرفة دقيقة بالكود السعودي ومخططات السلامة والملائمة الهيكلية.', requisitionId: 'REQ-2026-001', currentJob: 'Senior Site Engineer', currentCompany: 'مجموعة أوراسكوم للمقاولات', experience: 9, status: 'Offered' as CandidateStatus, rating: 5 },
      { name: 'ياسر خالد المطيري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 54 321 0987', email: 'yasser.almutairi@outlook.com', cvFileName: 'CV_ياسر_خالد_المطيري.pdf', cvDate: '2026-08-04', panelNotes: 'تم الفرز الأولي بنجاح. المرشح مؤهل لتحديد موعد المقابلة الفنية.', requisitionId: 'REQ-2026-001', currentJob: 'مهندس موقع', currentCompany: 'شركة المباني الذكية', experience: 6, status: 'Screened' as CandidateStatus, rating: 3 },
      { name: 'أحمد محمود عبدالله', nationality: 'الأردن (Jordan)', phone: '+966 56 777 8899', email: 'ahmed.abdullah@yahoo.com', cvFileName: 'CV_أحمد_محمود_عبدالله.pdf', cvDate: '2026-08-05', panelNotes: '', requisitionId: 'REQ-2026-001', currentJob: 'مهندس إنشاءات', currentCompany: 'الشركة العربية للإنشاءات', experience: 7, status: 'Applied' as CandidateStatus, rating: 0 },
      { name: 'عمر القحطاني', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 444 2211', email: 'omar.qht@hotmail.com', cvFileName: 'CV_عمر_القحطاني.pdf', cvDate: '2026-08-06', panelNotes: 'خبرة في الفحوصات والاختبارات وجودة مواد التشيد. خبرة محدودة في مواقع الأبراج.', requisitionId: 'REQ-2026-001', currentJob: 'مهندس جودة وجيوتقنية', currentCompany: 'مختبرات الرياض الهندسية', experience: 5, status: 'Rejected' as CandidateStatus, rating: 2 },
      { name: 'ندى بنت عبدالعزيز الماجد', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 123 9988', requisitionId: 'REQ-2026-002', currentJob: 'محاسبة تكاليف', currentCompany: 'شركة السيد محسن ومقاولون', experience: 5, status: 'Offered' as CandidateStatus, rating: 5 },
      { name: 'محمد صابر عبدالرحيم', nationality: 'مصر (Egypt)', phone: '+966 53 445 6677', requisitionId: 'REQ-2026-002', currentJob: 'Senior Cost Accountant', currentCompany: 'شركة بن لادن', experience: 6, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'طارق بن زياد الحربي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 56 332 1100', requisitionId: 'REQ-2026-005', currentJob: 'مهندس سلامة بيئية', currentCompany: 'شركة أرامكو السعودية', experience: 6, status: 'Offered' as CandidateStatus, rating: 5 },
      { name: 'م. إبراهيم بن صالح الغامدي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 555 9900', requisitionId: 'REQ-2026-008', currentJob: 'مدير مشروع مباني', currentCompany: 'مجموعة البنائي للمقاولات', experience: 14, status: 'Hired' as CandidateStatus, rating: 5 },
      { name: 'عبدالله بن سعد الشهري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 443 2211', requisitionId: 'REQ-2026-009', currentJob: 'أخصائي علاقات حكومية', currentCompany: 'شركة المدار', experience: 6, status: 'Hired' as CandidateStatus, rating: 5 },
      { name: 'خالد بن ناصر العلي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 111 2233', requisitionId: 'REQ-2026-004', currentJob: 'مدير عقود ومشتريات', currentCompany: 'شركة الاتصالات السعودية STC', experience: 11, status: 'Screened' as CandidateStatus, rating: 4 },
      { name: 'جمال بن شعبان الرويلي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 53 777 6655', requisitionId: 'REQ-2026-006', currentJob: 'مساح أراضي عام', currentCompany: 'مؤسسة الرمال الساحلية', experience: 5, status: 'Applied' as CandidateStatus, rating: 3 },
      { name: 'فيصل بن بدر العتيبي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 222 3344', requisitionId: 'REQ-2026-007', currentJob: 'Full-Stack Cloud Developer', currentCompany: 'شركة حلول التقنية', experience: 4, status: 'Interviewed' as CandidateStatus, rating: 5 },
      { name: 'وسيم خليل سلامة', nationality: 'لبنان (Lebanon)', phone: '+966 54 111 8899', requisitionId: 'REQ-2026-010', currentJob: 'MEP Project Engineer', currentCompany: 'شركة الخرافي الدولية', experience: 8, status: 'Applied' as CandidateStatus, rating: 4 },
      { name: 'طارق بن عثمان الخالدي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 444 1122', requisitionId: 'REQ-2026-007', currentJob: 'Backend Developer', currentCompany: 'شركة تقنية الأعمال', experience: 3, status: 'Applied' as CandidateStatus, rating: 0 },
      { name: 'م. أسامة فاروق السيد', nationality: 'مصر (Egypt)', phone: '+966 53 111 0099', requisitionId: 'REQ-2026-008', currentJob: 'Project Manager', currentCompany: 'شركة طابا للمقاولات', experience: 15, status: 'Rejected' as CandidateStatus, rating: 3 },
      { name: 'صالح بن علي الغامدي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 666 5544', requisitionId: 'REQ-2026-009', currentJob: 'معقب علاقات حكومية', currentCompany: 'مجموعة الجبري', experience: 7, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'أحمد بن عادل الفيفي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 54 888 2211', requisitionId: 'REQ-2026-010', currentJob: 'مهندس كهرباء مباني', currentCompany: 'الشركة السعودية للكهرباء SEC', experience: 5, status: 'Screened' as CandidateStatus, rating: 4 },
      { name: 'ناهد بنت هشام بخاري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 56 333 9988', requisitionId: 'REQ-2026-003', currentJob: 'مستشارة توظيف', currentCompany: 'Korn Ferry', experience: 6, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'محمد بن يوسف الشثري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 222 8877', requisitionId: 'REQ-2026-001', currentJob: 'مهندس مدني موقع', currentCompany: 'شركة بن لادن للمقاولات', experience: 7, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'هند بنت إبراهيم السعد', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 999 1100', requisitionId: 'REQ-2026-002', currentJob: 'محاسبة', currentCompany: 'مخبز ومصنع الوزن', experience: 3, status: 'Screened' as CandidateStatus, rating: 3 },
      { name: 'علاء الدين منصور القاسم', nationality: 'الأردن (Jordan)', phone: '+966 53 444 3322', requisitionId: 'REQ-2026-004', currentJob: 'Contracts Manager', currentCompany: 'شركة الخازن', experience: 12, status: 'Applied' as CandidateStatus, rating: 0 },
      { name: 'بدر بن تركي العنزي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 54 222 9032', requisitionId: 'REQ-2026-003', currentJob: 'أخصائي موارد بشرية', currentCompany: 'شركة إعمار السعودية', experience: 8, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'فهد بن خالد الشمري', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 412 8800', requisitionId: 'REQ-2026-005', currentJob: 'HSE Supervisor', currentCompany: 'شركة الإنشاءات الحديثة', experience: 9, status: 'Screened' as CandidateStatus, rating: 4 },
      { name: 'رامي ناصر', nationality: 'مصر (Egypt)', phone: '+966 50 123 9400', requisitionId: 'REQ-2026-006', currentJob: 'Land Surveyor', currentCompany: 'شركة المساحة المتقدمة', experience: 6, status: 'Applied' as CandidateStatus, rating: 3 },
      { name: 'سارة بنت صالح الغامدي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 123 4500', requisitionId: 'REQ-2026-003', currentJob: 'أخصائية توظيف', currentCompany: 'شركة الموارد المتحدة', experience: 5, status: 'Hired' as CandidateStatus, rating: 5 },
      { name: 'خالد المصري', nationality: 'مصر (Egypt)', phone: '+966 53 556 2090', requisitionId: 'REQ-2026-010', currentJob: 'Mechanical Engineer', currentCompany: 'شركة المدار', experience: 8, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'ماجد بن علي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 54 932 1098', requisitionId: 'REQ-2026-001', currentJob: 'Civil Engineer', currentCompany: 'شركة أركان', experience: 4, status: 'Screened' as CandidateStatus, rating: 3 },
      { name: 'يوسف العتيبي', nationality: 'السعودية (Saudi Arabia)', phone: '+966 55 612 7744', requisitionId: 'REQ-2026-007', currentJob: 'Cloud Engineer', currentCompany: 'تقنية المستقبل', experience: 5, status: 'Interviewed' as CandidateStatus, rating: 5 },
      { name: 'حسن عبدالسلام', nationality: 'السودان (Sudan)', phone: '+966 56 391 4560', requisitionId: 'REQ-2026-005', currentJob: 'Safety Engineer', currentCompany: 'شركة البناء الحديث', experience: 7, status: 'Applied' as CandidateStatus, rating: 2 },
      { name: 'مريم بنت فهد', nationality: 'السعودية (Saudi Arabia)', phone: '+966 50 763 4471', requisitionId: 'REQ-2026-002', currentJob: 'Financial Analyst', currentCompany: 'شركة الخليج المالية', experience: 6, status: 'Interviewed' as CandidateStatus, rating: 4 },
      { name: 'عادل منصور', nationality: 'الأردن (Jordan)', phone: '+966 54 881 9912', requisitionId: 'REQ-2026-004', currentJob: 'Procurement Lead', currentCompany: 'شركة التوريد الوطنية', experience: 10, status: 'Screened' as CandidateStatus, rating: 4 },
      { name: 'سعود بن بدر السديري', nationality: 'السعودية (Saudi Arabia)', phone: '', requisitionId: 'REQ-2026-001', currentJob: 'مهندس مدني موقع', currentCompany: 'شركة الراشد للمقاولات', experience: 4, status: 'Screened' as CandidateStatus, rating: 4 }
    ];
    return examples.map((candidate, index) => ({
      ...candidate,
      id: `CAN-2026-${String(index + 1).padStart(3, '0')}`,
      appliedDate: `2026-08-${String(index < 7 ? index + 2 : index + 1).padStart(2, '0')}`
    }));
  }

  get filteredEmployees(): Employee[] {
    const query = this.searchTerm.trim().toLocaleLowerCase();
    return this.employees.filter((employee) => {
      const matchesSearch = !query || [
        employee.number,
        employee.name,
        employee.nationality,
        employee.phone,
        employee.jobTitle
      ].some((value) => value.toLocaleLowerCase().includes(query));

      return matchesSearch
        && (!this.departmentFilter || employee.department === this.departmentFilter)
        && (!this.projectFilter || employee.project === this.projectFilter)
        && (!this.statusFilter || employee.status === this.statusFilter)
        && (!this.nationalityFilter
          || (this.nationalityFilter === 'saudi' && employee.nationality === 'Saudi Arabia')
          || (this.nationalityFilter === 'expatriate' && employee.nationality !== 'Saudi Arabia'))
        && (!this.contractTypeFilter || employee.contractType === this.contractTypeFilter);
    });
  }

  get visibleEmployees(): Employee[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredEmployees.slice(start, start + this.pageSize);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredEmployees.length / this.pageSize));
  }

  get firstVisibleEmployee(): number {
    return this.filteredEmployees.length ? (this.currentPage - 1) * this.pageSize + 1 : 0;
  }

  get lastVisibleEmployee(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredEmployees.length);
  }

  get departmentOptions(): { value: string; label: string }[] {
    return [
      { value: 'الهندسة والتطوير', label: 'Engineering & Development' },
      { value: 'إدارة المشاريع والعمليات', label: 'Projects & Operations' },
      { value: 'المالية والحسابات', label: 'Finance & Accounting' },
      { value: 'الموارد البشرية والشؤون الإدارية', label: 'Human Resources' },
      { value: 'المشتريات وسلسلة الإمداد', label: 'Procurement & Supply Chain' },
      { value: 'التشغيل والصيانة', label: 'Operations & Maintenance' },
      { value: 'المبيعات وتطوير الأعمال', label: 'Sales & Business Development' }
    ];
  }

  get projectOptions(): { value: string; label: string }[] {
    return [
      { value: 'الإدارة العامة المركزية', label: 'Central HQ' },
      { value: 'أبراج العمر السكنية الفاخرة', label: 'أبراج العمر السكنية الفاخرة (PRJ-101)' },
      { value: 'توسعة محطة التحلية بالخبر', label: 'توسعة محطة التحلية بالخبر (PRJ-102)' },
      { value: 'مجمع مكاتب الوسيل الإدارية', label: 'مجمع مكاتب الوسيل الإدارية (PRJ-103)' },
      { value: 'مستشفى شرق جدة التخصصي', label: 'مستشفى شرق جدة التخصصي (PRJ-104)' },
      { value: 'طريق الوسيل السريع الساحلي', label: 'طريق الوسيل السريع الساحلي (PRJ-105)' }
    ];
  }

  get nationalityOptions(): string[] {
    return [...new Set(this.employees.map((employee) => employee.nationality))];
  }

  get payrollRecords(): PayrollRecord[] {
    return this.employees.map((employee, index) => {
      const baseSalary = this.payrollBaseSalaries[index];
      const allowances = this.payrollAllowances[index];
      const gosiData = this.payrollMasterGosiByEmployee[employee.number];
      const gosiNumber = gosiData
        ? (gosiData.enabled && gosiData.number.trim() ? gosiData.number : null)
        : employee.nationality === 'Saudi Arabia' ? employee.phone : null;
      const recurringDeductions = this.payrollMasterDeductionItemsByEmployee[employee.number]
        ? this.payrollMasterDeductionItemsByEmployee[employee.number].reduce((total, item) => total + item.amount, 0)
        : index === 0 ? 500 : [1, 7, 13].includes(index) ? 300 : [4, 12, 20].includes(index) ? 150 : 0;
      const loanDeductions = this.payrollMasterLoansByEmployee[employee.number]
        ?.reduce((total, loan) => total + loan.monthlyInstallment, 0) ?? 0;
      const fixedDeductions = recurringDeductions + loanDeductions;
      return {
        ...employee,
        arabicName: this.payrollArabicNames[index],
        baseSalary,
        allowances,
        fixedDeductions,
        gosiMonthly: gosiData
          ? gosiData.enabled
            ? Math.round(gosiData.subjectSalary * (employee.nationality === 'Saudi Arabia' ? 0.11 : 0.02))
            : 0
          : gosiNumber ? Math.round(baseSalary * 0.1) : 0,
        gosiNumber
      };
    });
  }

  get payrollRunEntries(): PayrollRunEntry[] {
    const run = this.selectedPayrollRun;
    if (!run) {
      return [];
    }

    const records = this.payrollRecords;
    const overtimeTotal = Math.max(
      0,
      run.grossPay - records.reduce((total, record) => total + record.baseSalary + record.allowances, 0)
    );
    const overtimeAmounts = this.allocatePayrollAmount(
      overtimeTotal,
      records.map((_, index) => this.payrollOvertimeAmounts[index] ?? 0)
    );
    const gosiAmounts = this.allocatePayrollAmount(38433, records.map((record) => record.baseSalary));
    const deductionAmounts = this.allocatePayrollAmount(run.deductions, records.map((record) => record.baseSalary));

    return records.map((employee, index) => {
      const gross = employee.baseSalary + employee.allowances + overtimeAmounts[index];
      const gosi = gosiAmounts[index];
      const deductions = deductionAmounts[index];
      return {
        employee,
        baseSalary: employee.baseSalary,
        allowances: employee.allowances,
        overtime: overtimeAmounts[index],
        gross,
        gosi,
        loansAndDeductions: deductions - gosi,
        netPay: gross - deductions
      };
    });
  }

  get filteredPayrollRunEntries(): PayrollRunEntry[] {
    const query = this.payrollRunSearchTerm.trim().toLocaleLowerCase();
    return this.payrollRunEntries.filter(({ employee }) =>
      !query || `${employee.arabicName} ${employee.number}`.toLocaleLowerCase().includes(query)
    );
  }

  get payrollRunEmployerCost(): number {
    return this.selectedPayrollRun ? this.selectedPayrollRun.grossPay + 58944 : 0;
  }

  get payrollJournalEntries(): PayrollJournalEntry[] {
    const run = this.selectedPayrollRun;
    if (!run) {
      return [];
    }

    const employerGosi = 38433;
    const eosAccrual = 20511;
    const otherDeductions = 1350;
    const netPay = run.grossPay - run.deductions;
    const loansPayable = run.deductions - employerGosi - otherDeductions;

    return [
      { code: '510101', accountName: 'مصروف أجور ورواتب الموظفين (Salaries & Wages Expense)', description: `استحقاق رواتب وأجور شهر ${run.period}`, debit: run.grossPay, credit: 0 },
      { code: '510105', accountName: 'مساهمة الشركة في التأمينات الاجتماعية (GOSI Employer Expense)', description: `حصة الشركة في التأمينات الاجتماعية لشهر ${run.period}`, debit: employerGosi, credit: 0 },
      { code: '510109', accountName: 'مخصص مكافأة نهاية الخدمة (EOS Provision Expense)', description: 'تكوين مخصص نهاية الخدمة الشهري المجمع', debit: eosAccrual, credit: 0 },
      { code: '210201', accountName: 'حساب رواتب الموظفين المستحقة / البنك (Net Payroll Payable / Bank)', description: 'صافي الرواتب المحولة لحسابات الموظفين البنكية WPS', debit: 0, credit: netPay },
      { code: '210205', accountName: 'دائنوا المؤسسة العامة للتأمينات الاجتماعية (GOSI Payable)', description: 'إجمالي مستحقات سداد التأمينات الاجتماعية', debit: 0, credit: employerGosi * 2 },
      { code: '120301', accountName: 'حساب سلف وقروض الموظفين (Employee Loans Receivable)', description: 'تحصيل أقساط القروض والسلف المستقطعة من رواتب الشهر', debit: 0, credit: loansPayable },
      { code: '210209', accountName: 'حساب الاستقطاعات والخصومات الأخرى الدائنة (Other Payroll Payable)', description: 'الخصومات الثابتة والتكافلية المستقطعة لصالح الجهات', debit: 0, credit: otherDeductions },
      { code: '220101', accountName: 'مخصص رصيد التزام نهاية الخدمة المتراكم (EOS Accrued Liability)', description: 'إضافة المخصص الشهري لرصيد التزام نهاية الخدمة', debit: 0, credit: eosAccrual }
    ];
  }

  get payrollRunDebitTotal(): number {
    return this.payrollJournalEntries.reduce((total, entry) => total + entry.debit, 0);
  }

  get payrollRunCreditTotal(): number {
    return this.payrollJournalEntries.reduce((total, entry) => total + entry.credit, 0);
  }

  get payrollRunCostAllocations(): PayrollCostAllocation[] {
    const total = this.payrollRunEmployerCost;
    const amounts = this.allocatePayrollAmount(total, this.payrollRunCostAllocationData.map((allocation) => allocation.employerCost));
    return this.payrollRunCostAllocationData.map((allocation, index) => ({
      name: allocation.name,
      employeeCount: allocation.employeeCount,
      employerCost: amounts[index],
      share: total ? (amounts[index] / total) * 100 : 0
    }));
  }

  get wpsExportRecords(): WpsExportRecord[] {
    return this.juneWpsExportRecords;
  }

  get payrollRegisterRows(): PayrollRegisterRow[] {
    return this.juneWpsExportRecords.map((record, index) => {
      const gosi = this.junePayrollRegisterGosi[index];
      return {
        ...record,
        rowNumber: index + 1,
        department: this.junePayrollRegisterDepartments[index],
        transport: this.junePayrollRegisterTransport[index],
        overtime: this.junePayrollRegisterOvertime[index],
        gosi,
        loanDeductions: record.deductions - gosi,
        gross: record.basic + record.housing + record.otherEarnings
      };
    });
  }

  get payrollRegisterTotals(): {
    basic: number;
    housing: number;
    transport: number;
    overtime: number;
    gross: number;
    gosi: number;
    deductions: number;
    netPay: number;
    ibanCount: number;
  } {
    return this.payrollRegisterRows.reduce((totals, row) => ({
      basic: totals.basic + row.basic,
      housing: totals.housing + row.housing,
      transport: totals.transport + row.transport,
      overtime: totals.overtime + row.overtime,
      gross: totals.gross + row.gross,
      gosi: totals.gosi + row.gosi,
      deductions: totals.deductions + row.loanDeductions,
      netPay: totals.netPay + row.netPay,
      ibanCount: totals.ibanCount + (row.iban ? 1 : 0)
    }), { basic: 0, housing: 0, transport: 0, overtime: 0, gross: 0, gosi: 0, deductions: 0, netPay: 0, ibanCount: 0 });
  }

  get payrollWizardRunId(): string {
    return `run-${this.payrollWizardYear}-${this.payrollWizardMonth.padStart(2, '0')}`;
  }

  get payrollWizardPeriod(): string {
    const month = this.payrollWizardMonths.find((option) => option.value === this.payrollWizardMonth)?.label ?? '';
    return `${month.slice(month.indexOf(') ') + 2)} ${this.payrollWizardYear}`.trim();
  }

  get payrollWizardPeriodWindow(): string {
    return `From ${this.payrollWizardYear}-${this.payrollWizardMonth}-01 to end of month.`;
  }

  get payrollWizardHasDuplicateRun(): boolean {
    return this.payrollRuns.some((run) =>
      run.runId === this.payrollWizardRunId && (run.status ?? 'Posted') === 'Posted'
    );
  }

  get payrollWizardHasSavedDraft(): boolean {
    return this.payrollProcessingDrafts.some((draft) => draft.runId === this.payrollWizardRunId);
  }

  get payrollWizardActiveEmployeeCount(): number {
    return this.payrollWizardEntries.length;
  }

  get payrollWizardGosiRegisteredCount(): number {
    return this.payrollWizardEntries.filter((entry) => entry.gosi > 0).length;
  }

  get payrollWizardValidatedIbanCount(): number {
    return this.payrollRegisterRows.filter((row) => row.iban.length > 0).length;
  }

  get payrollWizardGrossTotal(): number {
    return this.payrollWizardEntries.reduce((total, entry) => total + entry.gross, 0);
  }

  get payrollWizardDeductionsTotal(): number {
    return this.payrollWizardEntries.reduce((total, entry) => total + entry.deductions, 0);
  }

  get payrollWizardNetTotal(): number {
    return this.payrollWizardEntries.reduce((total, entry) => total + entry.netPay, 0);
  }

  get payrollWizardCanProceed(): boolean {
    if (this.payrollWizardStep === 2) {
      return !this.payrollWizardHasDuplicateRun
        && this.payrollWizardActiveEmployeeCount > 0
        && this.payrollWizardValidatedIbanCount === this.payrollWizardEntries.length;
    }

    if (this.payrollWizardStep === 3) {
      return !this.payrollWizardValidationMessage && this.payrollWizardEntries.every((entry) =>
        Number.isFinite(entry.overtime) && entry.overtime >= 0
        && Number.isFinite(entry.bonus) && entry.bonus >= 0
      );
    }

    return true;
  }

  get payrollWizardJournalEntries(): PayrollJournalEntry[] {
    const gross = this.payrollWizardGrossTotal;
    const netPay = this.payrollWizardNetTotal;
    const gosi = this.payrollWizardEntries.reduce((total, entry) => total + entry.gosi, 0);
    const totalDeductions = this.payrollWizardDeductionsTotal;
    const employerGosi = 38433;
    const eosAccrual = 20511;
    const otherDeductions = 1350;
    const loansPayable = totalDeductions - gosi - otherDeductions;
    const period = this.payrollWizardPeriod;

    return [
      { code: '510101', accountName: 'مصروف أجور ورواتب الموظفين (Salaries & Wages Expense)', description: `استحقاق رواتب وأجور شهر ${period}`, debit: gross, credit: 0 },
      { code: '510105', accountName: 'مساهمة الشركة في التأمينات الاجتماعية (GOSI Employer Expense)', description: `حصة الشركة في التأمينات الاجتماعية لشهر ${period}`, debit: employerGosi, credit: 0 },
      { code: '510109', accountName: 'مخصص مكافأة نهاية الخدمة (EOS Provision Expense)', description: 'تكوين مخصص نهاية الخدمة الشهري المجمع', debit: eosAccrual, credit: 0 },
      { code: '210201', accountName: 'حساب رواتب الموظفين المستحقة / البنك (Net Payroll Payable / Bank)', description: 'صافي الرواتب المحولة لحسابات الموظفين البنكية WPS', debit: 0, credit: netPay },
      { code: '210205', accountName: 'دائنوا المؤسسة العامة للتأمينات الاجتماعية (GOSI Payable)', description: 'إجمالي مستحقات سداد التأمينات الاجتماعية', debit: 0, credit: employerGosi * 2 },
      { code: '120301', accountName: 'حساب سلف وقروض الموظفين (Employee Loans Receivable)', description: 'تحصيل أقساط القروض والسلف المستقطعة من رواتب الشهر', debit: 0, credit: loansPayable },
      { code: '210209', accountName: 'حساب الاستقطاعات والخصومات الأخرى الدائنة (Other Payroll Payable)', description: 'الخصومات الثابتة والتكافلية المستقطعة لصالح الجهات', debit: 0, credit: otherDeductions },
      { code: '220101', accountName: 'مخصص رصيد التزام نهاية الخدمة المتراكم (EOS Accrued Liability)', description: 'إضافة المخصص الشهري لرصيد التزام نهاية الخدمة', debit: 0, credit: eosAccrual }
    ];
  }

  get payrollWizardJournalDebitTotal(): number {
    return this.payrollWizardJournalEntries.reduce((total, entry) => total + entry.debit, 0);
  }

  get payrollWizardJournalCreditTotal(): number {
    return this.payrollWizardJournalEntries.reduce((total, entry) => total + entry.credit, 0);
  }

  get junePayrollPayslipEmployees(): WpsExportRecord[] {
    return this.juneWpsExportRecords;
  }

  get wpsExportNetTotal(): number {
    return this.wpsExportRecords.reduce((total, record) => total + record.netPay, 0);
  }

  get wpsExportRawFile(): string {
    const header = `HDR,7001928301,RIBL,202606,${this.wpsExportRecords.length},${this.wpsExportNetTotal},SAR,2026-06-30`;
    const employeeLines = this.wpsExportRecords.map((record) =>
      [
        'EDR',
        record.employeeId,
        record.nationalId,
        record.iban,
        record.bankCode,
        record.basic,
        record.housing,
        record.otherEarnings,
        record.deductions,
        record.netPay,
        'SALARY'
      ].join(',')
    );
    return [header, ...employeeLines].join('\r\n');
  }

  private readonly gosiSalaryByEmployee = [
    45000, 30000, 27500, 24375, 13750, 17500, 11875, 10625, 9375, 15625,
    13750, 19375, 20000, 18125, 26250, 16250, 8750, 22500, 18750, 12500,
    21875, 8125, 10000, 13125, 20625
  ];

  get payslipDeliveries(): PayslipDelivery[] {
    const [month, year] = this.mailerRunPeriod.split('/');
    const sentDate = `${year}-${month.padStart(2, '0')}-25`;
    return PAYSLIP_MAILER_RECIPIENTS.map((recipient, index) => ({
      ...recipient,
      subject: this.getPayslipEmailSubject(this.mailerRunPeriod),
      sentTimestamp: `${sentDate} 09:${String(14 + index).padStart(2, '0')}:22`,
      status: 'Delivered' as const
    }));
  }

  readonly payrollAuditEvents: PayrollAuditEvent[] = [
    { timestamp: '٢٥/٦/٢٠٢٦، ١١:٣٠:٠٠ ص', user: 'noura.alshehri', displayUser: 'نورة الشهري', role: 'مديرة الموارد البشرية', action: 'GL Post', details: 'ترحيل مسير رواتب شهر 06/2026 آلياً إلى دفتر الأستاذ العام (Qayd No: JV-2026-06)', valueShift: '-' },
    { timestamp: '٢٥/٦/٢٠٢٦، ١١:٣٠:٢٥ ص', user: 'noura.alshehri', displayUser: 'نورة الشهري', role: 'مديرة الموارد البشرية', action: 'Run Processed', details: 'اعتماد وتأكيد معالجة مسير رواتب شهر 06/2026 الإجمالي 6 موظفين', valueShift: '-' },
    { timestamp: '٢٢/٦/٢٠٢٦، ١٠:١٥:٠٠ م', user: 'fahad.alotaibi', displayUser: 'أحمد العتيبي', role: 'مدير العمليات التنفيذية', action: 'Salary Edit', details: 'تعديل الراتب الأساسي بناءً على تقييم الأداء السنوي والموافقات الرسمية', target: 'م. خالد عبدالرحمن', valueShift: '18,000 ر.س → 20,000 ر.س', previousValue: '18,000 ر.س', currentValue: '20,000 ر.س' },
    { timestamp: '٢٠/٦/٢٠٢٦، ١٠:٠٠:٠٠ ص', user: 'noura.alshehri', displayUser: 'سارة المنصور', role: 'مسؤولة الأجور', action: 'Allowance Edit', details: 'تعديل بدل السكن وفق سياسة الترقيات الجديدة', target: 'سارة المنصور', valueShift: '2,500 ر.س → 3,000 ر.س', previousValue: '2,500 ر.س', currentValue: '3,000 ر.س' },
    { timestamp: '٢٢/٥/٢٠٢٦، ١٢:٠٠:٠٠ م', user: 'system', displayUser: 'نورة الشهري', role: 'مديرة الموارد البشرية', action: 'Payslips Sent', details: 'إرسال إشعارات كشوف الرواتب لشهر 05/2026 بريدياً لكافة الموظفين', valueShift: '-' },
    { timestamp: '٢٢/٥/٢٠٢٦، ١٢:١٥:٠٠ م', user: 'sulaiman.alrajhi', displayUser: 'نورة الشهري', role: 'مديرة الموارد البشرية', action: 'GL Post', details: 'ترحيل مسير رواتب شهر 05/2026 آلياً إلى القيود المحاسبية', valueShift: '-' }
  ];

  private readonly baseCostCenters: CostCenter[] = [
    { code: 'DEPT-HQ', name: 'الإدارة العامة المركزية', headcount: 12, directGrossPay: 561138, employerCost: 600302 },
    { code: 'PRJ-101', name: 'أبراج العمر السكنية الفاخرة', headcount: 3, directGrossPay: 69175, employerCost: 74717 },
    { code: 'PRJ-102', name: 'توسعة محطة التحلية بالخبر', headcount: 2, directGrossPay: 48539, employerCost: 52051 },
    { code: 'PRJ-103', name: 'مجمع مكاتب الوسيل الإدارية', headcount: 3, directGrossPay: 93531, employerCost: 100071 },
    { code: 'PRJ-104', name: 'مستشفى شرق جدة التخصصي', headcount: 2, directGrossPay: 41860, employerCost: 44821 },
    { code: 'PRJ-105', name: 'طريق الوسيل السريع الساحلي', headcount: 3, directGrossPay: 45099, employerCost: 46324 }
  ];
  readonly costCenterRunOptions: CostCenterRunOption[] = [
    { period: '6/2026', employerCost: 918286 },
    { period: '5/2026', employerCost: 919572 },
    { period: '4/2026', employerCost: 918930 },
    { period: '3/2026', employerCost: 918286 },
    { period: '2/2026', employerCost: 919572 },
    { period: '1/2026', employerCost: 918930 },
    { period: '12/2025', employerCost: 918286 },
    { period: '11/2025', employerCost: 919572 },
    { period: '10/2025', employerCost: 918930 },
    { period: '9/2025', employerCost: 918286 },
    { period: '8/2025', employerCost: 919572 },
    { period: '7/2025', employerCost: 918930 }
  ];
  costCenters: CostCenter[] = this.buildCostCenterAllocations(918286);

  get gosiContributions(): GosiContribution[] {
    const salaryMultiplier = this.gosiRunSalaryMultiplier;
    const contributions = this.payrollRecords.map((employee, index) => {
      const contributorySalary = Math.min(45000, Math.round(this.gosiSalaryByEmployee[index] * salaryMultiplier));
      const isSaudi = employee.nationality === 'Saudi Arabia';
      return {
        employee: {
          ...employee,
          gosiNumber: GOSI_PAYMENT_REGISTRATION_NUMBERS[employee.number] ?? employee.gosiNumber
        },
        contributorySalary,
        employeeShare: isSaudi ? Math.round(contributorySalary * 0.11) : 0,
        employerShare: Math.round(contributorySalary * (isSaudi ? 0.11 : 0.02))
      };
    });
    return contributions;
  }

  get totalGosiContributorySalary(): number {
    return this.gosiContributions.reduce((total, row) => total + row.contributorySalary, 0);
  }

  get totalGosiEmployeeShare(): number {
    return this.gosiContributions.reduce((total, row) => total + row.employeeShare, 0);
  }

  get totalGosiEmployerShare(): number {
    return this.gosiContributions.reduce((total, row) => total + row.employerShare, 0);
  }

  get totalGosiPayment(): number {
    return this.totalGosiEmployeeShare + this.totalGosiEmployerShare;
  }

  getGosiNationalityLabel(nationality: string): string {
    return GOSI_NATIONALITY_LABELS[nationality] ?? nationality;
  }

  get gosiPaymentPeriodCode(): string {
    const [month, year] = this.gosiRunPeriod.split('/');
    if (!month || !year) {
      throw new Error(`Invalid GOSI payroll period: ${this.gosiRunPeriod}`);
    }
    return `${year}${month.padStart(2, '0')}`;
  }

  get gosiPaymentFileRaw(): string {
    const contributions = this.gosiContributions;
    const total = contributions.reduce((sum, row) => sum + row.employeeShare + row.employerShare, 0);
    const header = [
      'HEADER',
      'ARKAN_ARABIA_CONTRACTING',
      'GOSI_EST_88492019',
      `PERIOD_${this.gosiPaymentPeriodCode}`,
      `RECORDS_${contributions.length}`,
      `TOTAL_${total}`
    ].join(',');
    const rows = contributions.map((row, index) => {
      const employeeReference = this.getGosiPaymentEmployeeReference(row.employee.number);
      const employeeName = `"${row.employee.arabicName.replace(/"/g, '""')}"`;
      return [
        index + 1,
        row.employee.gosiNumber ?? 'Hazard Only',
        employeeReference,
        employeeName,
        row.contributorySalary,
        row.employeeShare,
        row.employerShare,
        row.employeeShare + row.employerShare
      ].join(',');
    });
    return [header, ...rows].join('\r\n');
  }

  private get gosiRunSalaryMultiplier(): number {
    const run = this.payrollRuns.find((item) => item.runId === `run-${this.gosiPaymentPeriodCode.slice(0, 4)}-${this.gosiPaymentPeriodCode.slice(4)}`);
    const baselineRun = this.payrollRuns.find((item) => item.runId === 'run-2025-12');
    if (!run || !baselineRun) {
      throw new Error(`Payroll run data is unavailable for GOSI period ${this.gosiRunPeriod}`);
    }
    return run.grossPay / baselineRun.grossPay;
  }

  private getGosiPaymentEmployeeReference(employeeNumber: string): string {
    const match = employeeNumber.match(/^EMP-(\d{4})-(\d{3})$/);
    if (!match) {
      throw new Error(`Invalid employee number for GOSI payment file: ${employeeNumber}`);
    }
    return `109${match[1]}${match[2]}`;
  }

  get filteredAuditEvents(): PayrollAuditEvent[] {
    const query = this.auditSearchTerm.trim().toLocaleLowerCase();
    return this.payrollAuditEvents.filter((event) =>
      (!query || `${event.user} ${event.displayUser} ${event.details} ${event.target ?? ''} ${event.valueShift}`.toLocaleLowerCase().includes(query))
      && (!this.auditActionFilter || event.action === this.auditActionFilter)
      && (!this.auditUserFilter || event.user === this.auditUserFilter)
    );
  }

  get auditUsers(): string[] {
    return ['sulaiman.alrajhi', 'noura.alshehri', 'fahad.alotaibi', 'system'];
  }

  get totalEmployerCost(): number {
    return this.costCenters.reduce((total, center) => total + center.employerCost, 0);
  }

  get maximumCostCenterCost(): number {
    return Math.max(...this.costCenters.map((center) => center.employerCost));
  }

  get averageCostPerEmployee(): number {
    const employeeCount = this.costCenters.reduce((total, center) => total + center.headcount, 0);
    return Math.round(this.totalEmployerCost / employeeCount);
  }

  private buildCostCenterAllocations(totalEmployerCost: number): CostCenter[] {
    const baseEmployerTotal = this.baseCostCenters.reduce((total, center) => total + center.employerCost, 0);
    const baseGrossTotal = this.baseCostCenters.reduce((total, center) => total + center.directGrossPay, 0);
    const scale = totalEmployerCost / baseEmployerTotal;
    const scaledGrossTotal = Math.round(baseGrossTotal * scale);
    let allocatedEmployerCost = 0;
    let allocatedGrossPay = 0;

    return this.baseCostCenters.map((center, index) => {
      const isLast = index === this.baseCostCenters.length - 1;
      const employerCost = isLast
        ? totalEmployerCost - allocatedEmployerCost
        : Math.round(center.employerCost * scale);
      const directGrossPay = isLast
        ? scaledGrossTotal - allocatedGrossPay
        : Math.round(center.directGrossPay * scale);
      allocatedEmployerCost += employerCost;
      allocatedGrossPay += directGrossPay;
      return { ...center, employerCost, directGrossPay };
    });
  }

  get profileEmployee(): Employee {
    return this.employees.find((employee) => employee.number === this.selectedProfileEmployeeNumber) ?? this.employees[0];
  }

  get terminationEmployee(): Employee | null {
    return this.employees.find((employee) => employee.number === this.terminationEmployeeNumber) ?? null;
  }

  get terminationServiceDuration(): number | null {
    const employee = this.terminationEmployee;
    if (!employee || !this.terminationDate) {
      return null;
    }

    const hireDate = this.getPayrollEosStartDate(employee.number);
    if (!hireDate) {
      return null;
    }

    const start = Date.parse(`${hireDate}T00:00:00Z`);
    const end = Date.parse(`${this.terminationDate}T00:00:00Z`);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      return null;
    }

    return Math.round(((end - start) / (365.25 * 24 * 60 * 60 * 1000)) * 100) / 100;
  }

  get terminationDateBeforeHire(): boolean {
    const employee = this.terminationEmployee;
    if (!employee || !this.terminationDate) {
      return false;
    }

    const hireDate = this.getPayrollEosStartDate(employee.number);
    if (!hireDate) {
      return false;
    }

    const start = Date.parse(`${hireDate}T00:00:00Z`);
    const end = Date.parse(`${this.terminationDate}T00:00:00Z`);
    return Number.isFinite(start) && Number.isFinite(end) && end < start;
  }

  get terminationBaseWage(): number {
    const employee = this.terminationEmployee;
    const record = employee
      ? this.payrollRecords.find((entry) => entry.number === employee.number)
      : undefined;
    return record ? record.baseSalary + this.getPayrollHousingAllowance(record) : 0;
  }

  get terminationEndOfServiceBenefit(): number | null {
    const years = this.terminationServiceDuration;
    if (years === null) {
      return null;
    }

    const yearlySalaryUnits = Math.min(years, 5) * 0.5 + Math.max(0, years - 5);
    let entitlement = 1;
    if (this.terminationReason === 'Resignation') {
      entitlement = years < 2 ? 0 : years < 5 ? 1 / 3 : years < 10 ? 2 / 3 : 1;
    }

    return Math.round(this.terminationBaseWage * yearlySalaryUnits * entitlement);
  }

  get directoryAttachmentEmployee(): Employee | null {
    return this.employees.find((employee) => employee.number === this.directoryAttachmentEmployeeNumber) ?? null;
  }

  get directoryAttachmentDocuments(): EmployeeDocument[] {
    const employeeNumber = this.directoryAttachmentEmployeeNumber;
    return employeeNumber ? this.profileDocumentsByEmployee[employeeNumber] ?? [] : [];
  }

  get unlistedDirectoryAttachmentCount(): number {
    return Math.max(0, (this.directoryAttachmentEmployee?.attachments ?? 0) - this.directoryAttachmentDocuments.length);
  }

  get newEmployeeGrossSalary(): number {
    const form = this.newEmployeeForm;
    return form.baseSalary + form.housingAllowance + form.transportAllowance
      + form.educationAllowance + form.otherAllowances;
  }

  get activeEmployeeCount(): number {
    return this.employees.filter((employee) => employee.status === 'Active').length;
  }

  get probationEmployeeCount(): number {
    return this.employees.filter((employee) => employee.status === 'Probation').length;
  }

  get terminatedEmployeeCount(): number {
    return this.employees.filter((employee) => employee.status === 'Terminated').length;
  }

  resetToFirstPage(): void {
    this.activeSection = 'dashboard';
    this.activePayrollTab = 'runs';
    this.payrollRunListActionMessage = '';
    this.selectedPayrollPreviewRun = null;
    this.isPayrollReadinessModalOpen = false;
    this.isPayrollAttendanceModalOpen = false;
    this.isPayrollBonusesModalOpen = false;
    this.isPayrollUnpaidLeaveModalOpen = false;
    this.isPayrollMasterEditorOpen = false;
    this.payrollHistoryEmployee = null;
    this.payrollBreakdownEmployee = null;
    this.payrollMasterEditorDraft = null;
    this.closePayrollProcessingWizard();
    this.selectedPayrollRun = null;
    this.isWpsExportModalOpen = false;
    this.isPayrollRegisterModalOpen = false;
    this.closePayrollEmployeePayslip();
    this.wpsExportCopyMessage = '';
    this.payrollRunSearchTerm = '';
    this.payrollRunActionMessage = '';
    this.activeAnalyticsView = 'dashboard';
    this.activeSelfServiceTab = 'home';
    this.activeAlertsView = 'dashboard';
    this.activeRecruitmentTab = 'dashboard';
    this.activeProfileTab = 'personal';
    this.currentPage = 1;
    this.payrollPage = 1;
    this.isNewEmployeeModalOpen = false;
    this.recruitmentModal = null;
    this.profileTerminationDialogOpen = false;
    this.terminationEmployeeNumber = null;
    this.selectedAlert = null;
    this.employeeActionMessage = '';
  }

  openNewEmployeeForm(): void {
    this.newEmployeeForm = this.createNewEmployeeForm();
    this.editingEmployeeNumber = null;
    this.activeNewEmployeeTab = 'personal';
    this.newEmployeeFormMessage = '';
    this.employeeActionMessage = '';
    this.isNewEmployeeModalOpen = true;
  }

  openEmployeeFormForEdit(employee: Employee, returnToProfile = false): void {
    this.editingEmployeeNumber = employee.number;
    this.selectedProfileEmployeeNumber = employee.number;
    this.returnToEmployeeProfileAfterEdit = returnToProfile;
    const profile = this.employeeProfile;
    const [arabicFirstName = '', ...arabicLastName] =
      (profile.arabicName === '—' ? '' : profile.arabicName).trim().split(/\s+/);
    const [englishFirstName = '', ...englishLastName] = profile.englishName.trim().split(/\s+/);
    const employeeIndex = this.employees.findIndex((entry) => entry.number === employee.number);
    const profileValue = (value: string): string => value === '—' ? '' : value;
    const savedNationalId =
      this.profileEdits[employee.number]?.nationalId ?? this.profileOverrides[employee.number]?.nationalId ?? '';

    this.newEmployeeForm = {
      ...this.createNewEmployeeForm(),
      arabicFirstName,
      arabicLastName: arabicLastName.join(' '),
      englishFirstName,
      englishLastName: englishLastName.join(' '),
      gender: profile.gender === 'Male' || profile.gender === 'Female' ? profile.gender : '',
      dateOfBirth: profileValue(profile.dateOfBirth),
      nationality: employee.nationality,
      nationalId: profileValue(savedNationalId),
      idExpiryDate: profileValue(profile.nationalIdExpiry),
      passportNumber: profileValue(profile.passportNumber),
      workEmail: profileValue(profile.workEmail),
      mobileNumber: profileValue(profile.mobilePhone) || employee.phone,
      emergencyContact: profileValue(profile.emergencyContactName),
      jobTitle: employee.jobTitle,
      department: employee.department,
      directManager: employee.manager,
      project: employee.project,
      status: employee.status,
      contractType: employee.contractType === 'Indefinite' ? 'Permanent' : employee.contractType,
      contractStartDate: profileValue(profile.hireDate),
      probationMonths: employee.status === 'Probation' ? 3 : 0,
      baseSalary: this.payrollBaseSalaries[employeeIndex] ?? 0,
      housingAllowance: this.payrollAllowances[employeeIndex] ?? 0,
      transportAllowance: 0,
      educationAllowance: 0,
      otherAllowances: 0,
      bankName: profileValue(profile.bankName),
      iban: profileValue(profile.iban),
      insuranceProvider: profileValue(profile.medicalProvider),
      policyNumber: profileValue(profile.medicalPolicyNumber),
      coverageCategory: profileValue(profile.medicalCoverageClass)
    };
    this.activeNewEmployeeTab = 'personal';
    this.newEmployeeFormMessage = '';
    this.employeeActionMessage = '';
    this.isNewEmployeeModalOpen = true;
  }

  closeNewEmployeeForm(): void {
    this.isNewEmployeeModalOpen = false;
    this.editingEmployeeNumber = null;
    this.returnToEmployeeProfileAfterEdit = false;
    this.newEmployeeFormMessage = '';
  }

  showNewEmployeeTab(tab: NewEmployeeTab): void {
    this.activeNewEmployeeTab = tab;
    this.newEmployeeFormMessage = '';
  }

  saveNewEmployee(): void {
    const form = this.newEmployeeForm;
    const requiredPersonalFields = [
      form.arabicFirstName,
      form.arabicLastName,
      form.englishFirstName,
      form.englishLastName
    ];
    if ((!this.editingEmployeeNumber && [form.workEmail, form.mobileNumber].some((value) => !value.trim()))
      || requiredPersonalFields.some((value) => !value.trim())) {
      this.activeNewEmployeeTab = 'personal';
      this.newEmployeeFormMessage = this.editingEmployeeNumber
        ? 'Complete the employee name fields.'
        : 'Complete all required name, email, and mobile fields.';
      return;
    }

    if (form.workEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.workEmail.trim())) {
      this.activeNewEmployeeTab = 'personal';
      this.newEmployeeFormMessage = 'Enter a valid work email address.';
      return;
    }

    if (!form.jobTitle.trim()) {
      this.activeNewEmployeeTab = 'employment';
      this.newEmployeeFormMessage = 'Enter the employee job title.';
      return;
    }

    if ([form.baseSalary, form.housingAllowance, form.transportAllowance, form.educationAllowance, form.otherAllowances]
      .some((amount) => !Number.isFinite(amount) || amount < 0)) {
      this.activeNewEmployeeTab = 'salary';
      this.newEmployeeFormMessage = 'Salary and allowances must be valid non-negative amounts.';
      return;
    }

    if (form.nationalId.trim() && this.employees.some((employee) =>
      employee.number !== this.editingEmployeeNumber && employee.phone === form.nationalId.trim())) {
      this.activeNewEmployeeTab = 'personal';
      this.newEmployeeFormMessage = 'An employee with this National ID / Iqama number already exists.';
      return;
    }

    const employeeNumber = this.editingEmployeeNumber ?? this.nextEmployeeNumber();
    const employeeIndex = this.employees.findIndex((employee) => employee.number === employeeNumber);
    if (this.editingEmployeeNumber && employeeIndex === -1) {
      this.newEmployeeFormMessage = 'The employee record could not be found.';
      return;
    }

    const arabicName = `${form.arabicFirstName.trim()} ${form.arabicLastName.trim()}`;
    const englishName = `${form.englishFirstName.trim()} ${form.englishLastName.trim()}`;
    const probationEndDate = new Date(form.contractStartDate || new Date().toISOString().slice(0, 10));
    probationEndDate.setMonth(probationEndDate.getMonth() + form.probationMonths);
    const employee: Employee = {
      number: employeeNumber,
      name: englishName,
      nationality: form.nationality,
      phone: this.editingEmployeeNumber
        ? form.mobileNumber.trim() || form.nationalId.trim()
        : form.nationalId.trim() || form.mobileNumber.trim(),
      jobTitle: form.jobTitle.trim(),
      department: form.department,
      project: form.project,
      manager: form.directManager || 'Executive HQ',
      status: this.editingEmployeeNumber
        ? form.status
        : form.probationMonths > 0 ? 'Probation' : 'Active',
      attachments: this.editingEmployeeNumber ? this.employees[employeeIndex].attachments : 0,
      contractType: form.contractType === 'Permanent' ? 'Indefinite' : form.contractType
    };

    const profileChanges: Partial<EmployeeProfile> = {
      arabicName,
      englishName,
      gender: form.gender || '—',
      dateOfBirth: form.dateOfBirth || '—',
      nationalId: form.nationalId.trim() || '—',
      nationalIdExpiry: form.idExpiryDate || '—',
      passportNumber: form.passportNumber.trim() || '—',
      workEmail: form.workEmail.trim(),
      mobilePhone: form.mobileNumber.trim(),
      emergencyContactName: form.emergencyContact.trim() || '—',
      hireDate: form.contractStartDate || '—',
      bankName: form.bankName.trim() || '—',
      iban: form.iban.trim() || '—',
      medicalProvider: form.insuranceProvider || '—',
      medicalPolicyNumber: form.policyNumber.trim() || '—',
      medicalCoverageClass: form.coverageCategory || '—',
      ...(this.editingEmployeeNumber && !form.contractStartDate
        ? {}
        : { probationEndDate: probationEndDate.toISOString().slice(0, 10) })
    };

    const totalAllowances =
      form.housingAllowance + form.transportAllowance + form.educationAllowance + form.otherAllowances;
    if (this.editingEmployeeNumber) {
      this.employees[employeeIndex] = employee;
      this.payrollArabicNames[employeeIndex] = arabicName;
      this.payrollBaseSalaries[employeeIndex] = form.baseSalary;
      this.payrollAllowances[employeeIndex] = totalAllowances;
      this.gosiSalaryByEmployee[employeeIndex] = form.baseSalary + form.housingAllowance;
      this.profileEdits[employeeNumber] = {
        ...this.profileEdits[employeeNumber],
        ...profileChanges
      };
      this.currentPage = Math.min(this.currentPage, this.pageCount);
      this.employeeActionMessage = `${englishName} was updated in the employee directory.`;
      if (this.returnToEmployeeProfileAfterEdit) {
        this.activeSection = 'employee-profile';
      }
      this.closeNewEmployeeForm();
      return;
    }

    this.employees.push(employee);
    this.payrollArabicNames.push(arabicName);
    this.payrollBaseSalaries.push(form.baseSalary);
    this.payrollAllowances.push(totalAllowances);
    this.gosiSalaryByEmployee.push(form.baseSalary + form.housingAllowance);
    this.profileOverrides[employeeNumber] = profileChanges;
    this.profileDocumentsByEmployee[employeeNumber] = [];
    this.profileAuditByEmployee[employeeNumber] = [
      { action: 'Employee profile created', performedBy: 'HR Administrator', timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') }
    ];

    this.searchTerm = '';
    this.departmentFilter = '';
    this.projectFilter = '';
    this.statusFilter = '';
    this.nationalityFilter = '';
    this.contractTypeFilter = '';
    this.currentPage = Math.ceil(this.employees.length / this.pageSize);
    this.activeSection = 'directory';
    this.employeeActionMessage = `${englishName} was added to the employee directory.`;
    this.closeNewEmployeeForm();
  }

  private createNewEmployeeForm(): NewEmployeeForm {
    return {
      arabicFirstName: '',
      arabicLastName: '',
      englishFirstName: '',
      englishLastName: '',
      gender: 'Male',
      dateOfBirth: '1990-01-01',
      nationality: 'Saudi Arabia',
      nationalId: '',
      idExpiryDate: '2030-01-01',
      passportNumber: '',
      workEmail: '',
      mobileNumber: '',
      emergencyContact: '',
      jobTitle: '',
      department: 'الهندسة والتطوير',
      directManager: 'Executive HQ',
      project: 'الإدارة العامة المركزية',
      status: 'Active',
      contractType: 'Permanent',
      contractStartDate: '2026-08-17',
      probationMonths: 3,
      baseSalary: 10000,
      housingAllowance: 2500,
      transportAllowance: 1000,
      educationAllowance: 0,
      otherAllowances: 500,
      bankName: 'مصرف الراجحي',
      iban: '',
      insuranceProvider: 'Tawuniya',
      policyNumber: 'POL-2026-001',
      coverageCategory: 'Enhanced Class A+'
    };
  }

  private nextEmployeeNumber(): string {
    const nextNumber = this.employees.reduce((maximum, employee) => {
      const sequence = Number(employee.number.split('-').pop());
      return Number.isFinite(sequence) ? Math.max(maximum, sequence) : maximum;
    }, 0) + 1;
    return `EMP-${new Date().getFullYear()}-${String(nextNumber).padStart(3, '0')}`;
  }

  get employeeProfile(): EmployeeProfile {
    const employee = this.profileEmployee;
    const fallback: EmployeeProfile = {
      arabicName: this.payrollRecords.find((record) => record.number === employee.number)?.arabicName ?? employee.name,
      englishName: employee.name,
      gender: '—',
      dateOfBirth: '—',
      maritalStatus: '—',
      nationalId: employee.phone,
      nationalIdExpiry: '—',
      passportNumber: '—',
      passportExpiry: '—',
      workEmail: '—',
      mobilePhone: '—',
      nationalAddress: '—',
      emergencyContactName: '—',
      emergencyContactPhone: '—',
      emergencyContactRelationship: '—',
      hireDate: '—',
      probationEndDate: '—',
      bankName: '—',
      iban: '—',
      gosiNumber: this.payrollRecords.find((record) => record.number === employee.number)?.gosiNumber ?? '—',
      medicalProvider: '—',
      medicalPolicyNumber: '—',
      medicalCoverageClass: '—',
      medicalExpiry: '—',
      qualification: '—',
      specialization: '—',
      graduationInstitute: '—',
      graduationYear: '—',
      professionalLicense: '—',
      licenseExpiry: '—'
    };
    return {
      ...fallback,
      ...this.profileOverrides[employee.number],
      ...this.profileEdits[employee.number]
    };
  }

  get employeeProfileDocuments(): EmployeeDocument[] {
    return this.profileDocumentsByEmployee[this.profileEmployee.number] ?? [];
  }

  get employeeProfileAudit(): EmployeeProfileAuditEntry[] {
    return this.profileAuditByEmployee[this.profileEmployee.number] ?? [];
  }

  get profileInitials(): string {
    return this.profileEmployee.name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
  }

  get profileTotalSalary(): number {
    const record = this.payrollRecords.find((item) => item.number === this.profileEmployee.number);
    return (record?.baseSalary ?? 0) + (record?.allowances ?? 0);
  }

  get profileBaseSalary(): number {
    return this.payrollRecords.find((record) => record.number === this.profileEmployee.number)?.baseSalary ?? 0;
  }

  get profileHousingAllowance(): number {
    const record = this.payrollRecords.find((entry) => entry.number === this.profileEmployee.number);
    return record ? this.getPayrollHousingAllowance(record) : 0;
  }

  get profileTransportAllowance(): number {
    if (this.profileEmployee.number === 'EMP-2026-001') return 5000;
    const record = this.payrollRecords.find((item) => item.number === this.profileEmployee.number);
    return Math.max(0, (record?.allowances ?? 0) - this.profileHousingAllowance);
  }

  private allocatePayrollAmount(total: number, weights: number[]): number[] {
    if (!weights.length) {
      return [];
    }

    const positiveWeights = weights.map((weight) => Math.max(0, weight));
    const weightTotal = positiveWeights.reduce((sum, weight) => sum + weight, 0);
    const allocationWeights = weightTotal ? positiveWeights : weights.map(() => 1);
    const allocationTotal = allocationWeights.reduce((sum, weight) => sum + weight, 0);
    let remaining = total;

    return allocationWeights.map((weight, index) => {
      if (index === allocationWeights.length - 1) {
        return remaining;
      }
      const amount = Math.floor(total * weight / allocationTotal);
      remaining -= amount;
      return amount;
    });
  }

  get selfServiceEmployee(): PayrollRecord {
    return this.payrollRecords.find((record) => record.number === this.selectedSelfServiceEmployee) ?? this.payrollRecords[0];
  }

  get selfServicePayslips(): Payslip[] {
    const record = this.selfServiceEmployee;
    const basic = record.number === 'EMP-2026-001' ? 65000 : record.baseSalary;
    const allowances = record.allowances;
    const deductions = record.number === 'EMP-2026-001' ? 5450 : Math.round(basic * 0.084);
    const monthLabels = [
      [6, 2026], [5, 2026], [4, 2026], [3, 2026], [2, 2026], [1, 2026],
      [12, 2025], [11, 2025], [10, 2025], [9, 2025], [8, 2025], [7, 2025]
    ];
    return monthLabels.map(([month, year]) => ({
      period: `Month ${month} / ${year}`,
      payDate: `${year}-${String(month).padStart(2, '0')}-27`,
      basic,
      allowances,
      deductions,
      netSalary: record.number === 'EMP-2026-001' ? 243800 : basic + allowances - deductions
    }));
  }

  get latestSelfServicePayslip(): Payslip {
    return this.selfServicePayslips[0];
  }

  get selfServiceDisplayName(): string {
    return this.selfServiceEmployee.arabicName;
  }

  get selfServiceFullName(): string {
    return this.selfServiceEmployee.number === 'EMP-2026-001'
      ? 'سليمان بن عبدالمجيد الراجحي'
      : this.selfServiceEmployee.arabicName;
  }

  get selfServiceGosiNumber(): string {
    return this.selfServiceEmployee.gosiNumber ?? 'غير مسجل';
  }

  get selfServiceGosiSalary(): number {
    return this.selfServiceEmployee.number === 'EMP-2026-001' ? 45000 : this.selfServiceEmployee.baseSalary;
  }

  get selfServiceGosiMonthly(): number {
    return this.selfServiceEmployee.number === 'EMP-2026-001'
      ? 4950
      : this.selfServiceEmployee.gosiMonthly;
  }

  get selfServicePayslipYtd(): number {
    return this.selfServiceEmployee.number === 'EMP-2026-001'
      ? 1462800
      : this.latestSelfServicePayslip.netSalary * 6;
  }

  get selfServiceEarningsYtd(): number {
    return this.selfServiceEmployee.number === 'EMP-2026-001'
      ? 1495500
      : (this.latestSelfServicePayslip.basic + this.latestSelfServicePayslip.allowances) * 6;
  }

  get selfServiceDeductionsYtd(): number {
    return this.latestSelfServicePayslip.deductions * 6;
  }

  get annualStatementIssuedDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  get annualStatementBasicSalary(): number {
    return this.annualStatementEmployee
      ? this.getAnnualStatementMonthlyBasic(this.annualStatementEmployee) * 6
      : 0;
  }

  get annualStatementHousingAllowance(): number {
    return this.annualStatementEmployee
      ? this.getPayrollHousingAllowance(this.annualStatementEmployee) * 6
      : 0;
  }

  get annualStatementTransportAllowance(): number {
    return this.annualStatementEmployee
      ? this.getPayrollTransportAllowance(this.annualStatementEmployee) * 6
      : 0;
  }

  get annualStatementOtherAllowances(): number {
    if (!this.annualStatementEmployee) return 0;
    return Math.max(
      0,
      this.annualStatementEmployee.allowances
        - this.getPayrollHousingAllowance(this.annualStatementEmployee)
        - this.getPayrollTransportAllowance(this.annualStatementEmployee)
    ) * 6;
  }

  get annualStatementGrossEarnings(): number {
    if (!this.annualStatementEmployee) return 0;
    if (this.annualStatementEmployee.number === 'EMP-2026-001') return 1495500;
    return (this.getAnnualStatementMonthlyBasic(this.annualStatementEmployee)
      + this.annualStatementEmployee.allowances) * 6;
  }

  get annualStatementOvertimeAndBonuses(): number {
    return Math.max(
      0,
      this.annualStatementGrossEarnings
        - this.annualStatementBasicSalary
        - this.annualStatementHousingAllowance
        - this.annualStatementTransportAllowance
        - this.annualStatementOtherAllowances
    );
  }

  get annualStatementGosiEmployeeShare(): number {
    if (!this.annualStatementEmployee) return 0;
    const monthlyGosi = this.annualStatementEmployee.number === 'EMP-2026-001'
      ? 4950
      : this.annualStatementEmployee.gosiMonthly;
    return monthlyGosi * 6;
  }

  get annualStatementLoanInstallments(): number {
    if (!this.annualStatementEmployee) return 0;
    return (this.payrollMasterLoansByEmployee[this.annualStatementEmployee.number] ?? [])
      .reduce((total, loan) => total + loan.monthlyInstallment, 0) * 6;
  }

  get annualStatementAbsencePenalties(): number {
    if (!this.annualStatementEmployee) return 0;
    return this.payrollUnpaidLeaves
      .filter((leave) => leave.employeeId === this.annualStatementEmployee?.number)
      .reduce((total, leave) => total + leave.deduction, 0);
  }

  get annualStatementFixedDeductions(): number {
    if (!this.annualStatementEmployee) return 0;
    const monthlyDeductions = this.annualStatementEmployee.number === 'EMP-2026-001'
      ? 5450
      : Math.round(this.getAnnualStatementMonthlyBasic(this.annualStatementEmployee) * 0.084);
    return Math.max(
      0,
      monthlyDeductions * 6
        - this.annualStatementGosiEmployeeShare
        - this.annualStatementLoanInstallments
        - this.annualStatementAbsencePenalties
    );
  }

  get annualStatementTotalDeductions(): number {
    return this.annualStatementGosiEmployeeShare
      + this.annualStatementLoanInstallments
      + this.annualStatementAbsencePenalties
      + this.annualStatementFixedDeductions;
  }

  get annualStatementNetSalary(): number {
    return this.annualStatementGrossEarnings - this.annualStatementTotalDeductions;
  }

  get annualStatementEosAccrual(): number {
    if (!this.annualStatementEmployee) return 0;
    if (this.annualStatementEmployee.number === 'EMP-2026-001') return 20328;
    return Math.round((
      this.getAnnualStatementMonthlyBasic(this.annualStatementEmployee)
      + this.getPayrollHousingAllowance(this.annualStatementEmployee)
    ) / 4);
  }

  get filteredPayrollRecords(): PayrollRecord[] {
    const query = this.payrollSearchTerm.trim().toLocaleLowerCase();
    return this.payrollRecords.filter((record) => {
      const matchesSearch = !query || [
        record.number,
        record.name,
        record.arabicName,
        record.jobTitle,
        record.phone,
        record.gosiNumber ?? ''
      ].some((value) => value.toLocaleLowerCase().includes(query));
      const matchesGosi = !this.payrollGosiFilter
        || (this.payrollGosiFilter === 'registered' && record.gosiNumber !== null)
        || (this.payrollGosiFilter === 'hazard' && record.gosiNumber === null);
      const matchesNationality = !this.payrollNationalityFilter
        || (this.payrollNationalityFilter === 'saudi' && record.nationality === 'Saudi Arabia')
        || (this.payrollNationalityFilter === 'expat' && record.nationality !== 'Saudi Arabia');

      return matchesSearch
        && (!this.payrollDepartmentFilter || record.department === this.payrollDepartmentFilter)
        && matchesNationality
        && matchesGosi;
    });
  }

  get visiblePayrollRecords(): PayrollRecord[] {
    const start = (this.payrollPage - 1) * this.payrollPageSize;
    return this.filteredPayrollRecords.slice(start, start + this.payrollPageSize);
  }

  get payrollPageCount(): number {
    return Math.max(1, Math.ceil(this.filteredPayrollRecords.length / this.payrollPageSize));
  }

  get firstPayrollRecord(): number {
    return this.filteredPayrollRecords.length ? (this.payrollPage - 1) * this.payrollPageSize + 1 : 0;
  }

  get lastPayrollRecord(): number {
    return Math.min(this.payrollPage * this.payrollPageSize, this.filteredPayrollRecords.length);
  }

  get totalBaseSalaries(): number {
    return this.payrollRecords.reduce((total, record) => total + record.baseSalary, 0);
  }

  get totalAllowances(): number {
    return this.payrollRecords.reduce((total, record) => total + record.allowances, 0);
  }

  get totalFixedDeductions(): number {
    return this.payrollRecords.reduce((total, record) => total + record.fixedDeductions, 0);
  }

  get totalNetSalary(): number {
    return this.payrollRecords.reduce((total, record) => total + record.baseSalary + record.allowances - record.fixedDeductions, 0);
  }

  get payrollDepartmentOptions(): string[] {
    return [...new Set(this.payrollRecords.map((record) => record.department))];
  }

  get reportTitle(): string {
    const typeLabel = this.reportTypes.find((type) => type.value === this.reportType)?.label ?? 'Payroll Report';
    if (this.reportType === 'monthly') {
      return `Monthly Payroll Report - ${this.reportMonth}/${this.reportYear}`;
    }
    if (this.reportType === 'yearly') {
      return `Yearly Payroll Report - ${this.reportYear}`;
    }
    return `${typeLabel} - ${this.reportMonth}/${this.reportYear}`;
  }

  get payrollReportRows(): PayrollReportRow[] {
    return this.payrollRecords
      .filter((record) => !this.reportDepartment || record.department === this.reportDepartment)
      .filter((record) => !this.reportEmployee || record.number === this.reportEmployee)
      .map((record, index) => {
        const housing = Math.round(record.baseSalary * 0.25);
        const transport = Math.round(record.baseSalary * (index % 3 === 0 ? 0.08 : 0.1));
        const overtime = this.payrollOvertimeAmounts[index] ?? 0;
        const gross = record.baseSalary + housing + transport + overtime;
        const employeeGosi = record.gosiNumber ? Math.round(record.baseSalary * 0.0762) : 0;
        const totalDeductions = employeeGosi + record.fixedDeductions;
        return {
          ...record,
          housing,
          transport,
          overtime,
          gross,
          employeeGosi,
          totalDeductions,
          netPay: gross - totalDeductions,
          employerGosi: employeeGosi,
          eosAccrual: Math.round(record.baseSalary / 30)
        };
      });
  }

  get reportTotalGross(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.gross, 0);
  }

  get reportTotalBase(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.baseSalary, 0);
  }

  get reportTotalHousing(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.housing, 0);
  }

  get reportTotalTransport(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.transport, 0);
  }

  get reportTotalOvertime(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.overtime, 0);
  }

  get reportTotalDeductions(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.totalDeductions, 0);
  }

  get reportTotalNet(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.netPay, 0);
  }

  get reportTotalGosi(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.employeeGosi, 0);
  }

  get reportTotalEos(): number {
    return this.payrollReportRows.reduce((total, row) => total + row.eosAccrual, 0);
  }

  private createPayrollProcessingEntries(): PayrollProcessingEntry[] {
    const bonuses: Record<string, number> = {
      'EMP-2026-001': 150000,
      'EMP-2026-003': 15000,
      'EMP-2026-006': 8000,
      'EMP-2026-007': 5000
    };

    return this.payrollRegisterRows.map((row) => {
      const employee = this.payrollRecords.find((record) => record.number === row.employeeId);
      const bonus = bonuses[row.employeeId] ?? 0;
      const overtime = row.overtime - bonus;
      const allowances = row.housing + row.otherEarnings - row.overtime;
      const gross = row.basic + allowances + overtime + bonus;

      return {
        employeeId: row.employeeId,
        name: row.name,
        jobTitle: employee?.jobTitle ?? '—',
        department: row.department,
        basic: row.basic,
        allowances,
        overtime,
        bonus,
        gross,
        gosi: row.gosi,
        deductions: row.deductions,
        netPay: gross - row.deductions
      };
    });
  }

  openPayrollProcessingWizard(): void {
    this.payrollWizardYear = '2026';
    this.payrollWizardMonth = '7';
    const savedDraft = this.payrollProcessingDrafts.find((draft) => draft.runId === this.payrollWizardRunId);
    this.payrollWizardEntries = savedDraft
      ? savedDraft.entries.map((entry) => ({ ...entry }))
      : this.createPayrollProcessingEntries();
    this.payrollWizardNotes = savedDraft?.notes ?? '';
    this.payrollWizardStep = 1;
    this.payrollWizardEditingEmployeeId = null;
    this.payrollWizardMessage = '';
    this.payrollWizardValidationMessage = '';
    this.payrollWizardResult = null;
    this.isPayrollProcessingWizardOpen = true;
  }

  openPayrollReadinessModal(): void {
    this.isPayrollReadinessModalOpen = true;
  }

  confirmPayrollReadiness(): void {
    this.isPayrollReadinessModalOpen = false;
    this.openPayrollProcessingWizard();
  }

  private getPayrollEosStartDate(employeeNumber: string): string | null {
    const contractStartDate = this.profileDocumentsByEmployee[employeeNumber]
      ?.find((document) => document.type === 'Employment Contract')?.uploadedAt;
    const candidates = [
      this.payrollMasterEosStartDates[employeeNumber],
      this.profileEdits[employeeNumber]?.hireDate,
      this.profileOverrides[employeeNumber]?.hireDate,
      contractStartDate
    ];
    return candidates.find((date): date is string =>
      date !== undefined && date !== '' && this.isValidPayrollStartDate(date)
    ) ?? null;
  }

  private getAnnualStatementMonthlyBasic(record: PayrollRecord): number {
    return record.number === 'EMP-2026-001' ? 65000 : record.baseSalary;
  }

  private getPayrollHousingAllowance(record: PayrollRecord): number {
    return this.payrollMasterHousingByEmployee[record.number] ?? Math.round(record.baseSalary * 0.25);
  }

  private getPayrollTransportAllowance(record: PayrollRecord): number {
    const employeeIndex = this.employees.findIndex((employee) => employee.number === record.number);
    return this.payrollMasterTransportByEmployee[record.number]
      ?? this.junePayrollRegisterTransport[employeeIndex]
      ?? Math.round(record.baseSalary * 0.1);
  }

  private isValidPayrollStartDate(date: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return false;
    }

    const timestamp = Date.parse(`${date}T00:00:00Z`);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
  }

  openPayrollMasterEditor(record: PayrollRecord): void {
    const housing = this.getPayrollHousingAllowance(record);
    const transport = this.getPayrollTransportAllowance(record);
    const otherAllowanceTotal = Math.max(0, record.allowances - housing - transport);
    const firstOtherAllowance = Math.min(8000, otherAllowanceTotal);
    const remainingOtherAllowance = otherAllowanceTotal - firstOtherAllowance;
    this.payrollMasterEditorDraft = {
      employeeId: record.number,
      baseSalary: record.baseSalary,
      housingAllowance: housing,
      transportAllowance: transport,
      otherAllowances: this.payrollMasterAllowanceItemsByEmployee[record.number]?.map((item) => ({ ...item })) ?? [
        ...(firstOtherAllowance > 0 ? [{ id: 1, title: 'بدل تعليم الأبناء', amount: firstOtherAllowance, effectiveDate: '2022-01-01' }] : []),
        ...(remainingOtherAllowance > 0 ? [{ id: 2, title: 'بدل اتصالات وتنقل تنفيذي', amount: remainingOtherAllowance, effectiveDate: '2022-01-01' }] : [])
      ],
      fixedDeductions: this.payrollMasterDeductionItemsByEmployee[record.number]?.map((item) => ({ ...item })) ?? (
        record.fixedDeductions > 0
          ? [{ id: 1, title: 'صندوق التكافل الجماعي', amount: record.fixedDeductions, effectiveDate: '2022-01-01' }]
          : []
      ),
      loans: this.payrollMasterLoansByEmployee[record.number]?.map((loan) => ({ ...loan })) ?? [],
      gosi: this.payrollMasterGosiByEmployee[record.number]
        ? { ...this.payrollMasterGosiByEmployee[record.number] }
        : {
          enabled: true,
          number: record.gosiNumber ?? '',
          subjectSalary: Math.min(record.baseSalary + housing, 45000)
        },
      eosStartDate: this.getPayrollEosStartDate(record.number) ?? ''
    };
    this.payrollMasterEditorTab = 'compensation';
    this.payrollMasterEditorMessage = '';
    this.payrollMasterAllowanceTitle = '';
    this.payrollMasterAllowanceAmount = 0;
    this.payrollMasterDeductionTitle = '';
    this.payrollMasterDeductionAmount = 0;
    this.payrollMasterLoanType = 'Loan';
    this.payrollMasterLoanPrincipal = 10000;
    this.payrollMasterLoanInstallment = 1000;
    this.payrollMasterLoanPurpose = '';
    this.isPayrollMasterEditorOpen = true;
  }

  openPayrollSalaryHistory(record: PayrollRecord): void {
    this.payrollHistoryEmployee = record;
  }

  closePayrollSalaryHistory(): void {
    this.payrollHistoryEmployee = null;
  }

  get payrollHistoryEntries(): PayrollSalaryHistoryEntry[] {
    return this.payrollHistoryEmployee
      ? this.payrollSalaryHistoryByEmployee[this.payrollHistoryEmployee.number] ?? []
      : [];
  }

  openPayrollBenefitBreakdown(record: PayrollRecord): void {
    this.payrollBreakdownEmployee = record;
  }

  closePayrollBenefitBreakdown(): void {
    this.payrollBreakdownEmployee = null;
  }

  get payrollBenefitCalculation(): {
    startDate: string;
    serviceYears: number;
    monthlySalary: number;
    firstTierYears: number;
    firstTierBenefit: number;
    subsequentYears: number;
    subsequentTierBenefit: number;
    totalBenefit: number;
  } | null {
    const employee = this.payrollBreakdownEmployee;
    if (!employee) {
      return null;
    }

    const startDate = this.getPayrollEosStartDate(employee.number);
    if (!startDate) {
      return null;
    }

    const startTimestamp = Date.parse(`${startDate}T00:00:00Z`);
    const today = new Date();
    const todayTimestamp = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    if (!Number.isFinite(startTimestamp) || startTimestamp > todayTimestamp) {
      return null;
    }

    const serviceYears = Math.round(((todayTimestamp - startTimestamp) / 86400000 / 365.25) * 100) / 100;
    const monthlySalary = employee.baseSalary + employee.allowances;
    const firstTierYears = Math.min(serviceYears, 5);
    const subsequentYears = Math.max(0, serviceYears - 5);
    const firstTierBenefit = Math.round(monthlySalary * 0.5 * firstTierYears);
    const subsequentTierBenefit = Math.round(monthlySalary * subsequentYears);

    return {
      startDate,
      serviceYears,
      monthlySalary,
      firstTierYears,
      firstTierBenefit,
      subsequentYears,
      subsequentTierBenefit,
      totalBenefit: firstTierBenefit + subsequentTierBenefit
    };
  }

  closePayrollMasterEditor(): void {
    this.isPayrollMasterEditorOpen = false;
    this.payrollMasterEditorDraft = null;
    this.payrollMasterEditorMessage = '';
  }

  get payrollMasterEditorEmployee(): PayrollRecord | null {
    return this.payrollMasterEditorDraft
      ? this.getPayrollEmployee(this.payrollMasterEditorDraft.employeeId) ?? null
      : null;
  }

  get payrollMasterEditorGrossSalary(): number {
    const draft = this.payrollMasterEditorDraft;
    return draft
      ? draft.baseSalary + draft.housingAllowance + draft.transportAllowance
        + draft.otherAllowances.reduce((total, item) => total + item.amount, 0)
      : 0;
  }

  get payrollMasterEditorTotalDeductions(): number {
    return this.payrollMasterEditorDraft?.fixedDeductions.reduce((total, item) => total + item.amount, 0) ?? 0;
  }

  get payrollMasterGosiSubjectSalary(): number {
    const draft = this.payrollMasterEditorDraft;
    return draft ? Math.min(draft.baseSalary + draft.housingAllowance, 45000) : 0;
  }

  get payrollMasterEmployeeGosiShare(): number {
    const draft = this.payrollMasterEditorDraft;
    return draft?.gosi.enabled && this.payrollMasterEditorEmployee?.nationality === 'Saudi Arabia'
      ? Math.round(this.payrollMasterGosiSubjectSalary * 0.11)
      : 0;
  }

  get payrollMasterEmployerGosiShare(): number {
    const draft = this.payrollMasterEditorDraft;
    if (!draft?.gosi.enabled) return 0;
    return Math.round(this.payrollMasterGosiSubjectSalary * (this.payrollMasterEditorEmployee?.nationality === 'Saudi Arabia' ? 0.11 : 0.02));
  }

  get payrollMasterEosServiceYears(): number {
    const startDate = this.payrollMasterEditorDraft?.eosStartDate;
    if (!startDate) return 0;
    const start = Date.parse(`${startDate}T00:00:00`);
    if (!Number.isFinite(start) || start > Date.now()) return 0;
    return Math.round(((Date.now() - start) / (365.25 * 24 * 60 * 60 * 1000)) * 100) / 100;
  }

  get payrollMasterEosBenefit(): number {
    const firstFiveYears = Math.min(this.payrollMasterEosServiceYears, 5) * 0.5;
    const followingYears = Math.max(0, this.payrollMasterEosServiceYears - 5);
    return Math.round(this.payrollMasterEditorGrossSalary * (firstFiveYears + followingYears));
  }

  setPayrollMasterEditorTab(tab: PayrollMasterEditorTab): void {
    this.payrollMasterEditorTab = tab;
    this.payrollMasterEditorMessage = '';
  }

  setPayrollMasterHousingTo25Percent(): void {
    if (this.payrollMasterEditorDraft) {
      this.payrollMasterEditorDraft.housingAllowance = Math.round(this.payrollMasterEditorDraft.baseSalary * 0.25);
    }
  }

  addPayrollMasterAllowance(): void {
    const draft = this.payrollMasterEditorDraft;
    const title = this.payrollMasterAllowanceTitle.trim();
    if (!draft || !title || !Number.isFinite(this.payrollMasterAllowanceAmount) || this.payrollMasterAllowanceAmount <= 0) {
      this.payrollMasterEditorMessage = 'Enter an allowance title and a valid amount greater than zero.';
      return;
    }
    draft.otherAllowances.push({
      id: Math.max(0, ...draft.otherAllowances.map((item) => item.id)) + 1,
      title,
      amount: this.payrollMasterAllowanceAmount,
      effectiveDate: this.getLocalDateInputValue()
    });
    this.payrollMasterAllowanceTitle = '';
    this.payrollMasterAllowanceAmount = 0;
    this.payrollMasterEditorMessage = '';
  }

  removePayrollMasterLineItem(category: 'allowance' | 'deduction', itemId: number): void {
    const draft = this.payrollMasterEditorDraft;
    if (!draft) return;
    if (category === 'allowance') {
      draft.otherAllowances = draft.otherAllowances.filter((item) => item.id !== itemId);
    } else {
      draft.fixedDeductions = draft.fixedDeductions.filter((item) => item.id !== itemId);
    }
  }

  addPayrollMasterDeduction(): void {
    const draft = this.payrollMasterEditorDraft;
    const title = this.payrollMasterDeductionTitle.trim();
    if (!draft || !title || !Number.isFinite(this.payrollMasterDeductionAmount) || this.payrollMasterDeductionAmount <= 0) {
      this.payrollMasterEditorMessage = 'Enter a deduction title and a valid amount greater than zero.';
      return;
    }
    draft.fixedDeductions.push({
      id: Math.max(0, ...draft.fixedDeductions.map((item) => item.id)) + 1,
      title,
      amount: this.payrollMasterDeductionAmount,
      effectiveDate: this.getLocalDateInputValue()
    });
    this.payrollMasterDeductionTitle = '';
    this.payrollMasterDeductionAmount = 0;
    this.payrollMasterEditorMessage = '';
  }

  addPayrollMasterLoan(): void {
    const draft = this.payrollMasterEditorDraft;
    if (!draft || !Number.isFinite(this.payrollMasterLoanPrincipal) || this.payrollMasterLoanPrincipal <= 0
      || !Number.isFinite(this.payrollMasterLoanInstallment) || this.payrollMasterLoanInstallment <= 0) {
      this.payrollMasterEditorMessage = 'Enter valid principal and monthly installment amounts.';
      return;
    }
    draft.loans.push({
      type: this.payrollMasterLoanType,
      principal: this.payrollMasterLoanPrincipal,
      monthlyInstallment: this.payrollMasterLoanInstallment,
      purpose: this.payrollMasterLoanPurpose.trim()
    });
    this.payrollMasterLoanPurpose = '';
    this.payrollMasterEditorMessage = '';
  }

  savePayrollMasterEditor(): void {
    const draft = this.payrollMasterEditorDraft;
    if (!draft) return;
    const amounts = [
      draft.baseSalary,
      draft.housingAllowance,
      draft.transportAllowance,
      ...draft.otherAllowances.map((item) => item.amount),
      ...draft.fixedDeductions.map((item) => item.amount)
    ];
    if (amounts.some((amount) => !Number.isFinite(amount) || amount < 0)) {
      this.payrollMasterEditorMessage = 'Enter valid non-negative salary and deduction amounts.';
      return;
    }

    const employeeIndex = this.employees.findIndex((employee) => employee.number === draft.employeeId);
    if (employeeIndex < 0) {
      this.payrollMasterEditorMessage = 'The selected employee could not be found.';
      return;
    }
    this.payrollBaseSalaries[employeeIndex] = draft.baseSalary;
    this.payrollAllowances[employeeIndex] = draft.housingAllowance + draft.transportAllowance
      + draft.otherAllowances.reduce((total, item) => total + item.amount, 0);
    this.gosiSalaryByEmployee[employeeIndex] = draft.baseSalary + draft.housingAllowance;
    this.payrollMasterHousingByEmployee[draft.employeeId] = draft.housingAllowance;
    this.payrollMasterTransportByEmployee[draft.employeeId] = draft.transportAllowance;
    this.payrollMasterAllowanceItemsByEmployee[draft.employeeId] = draft.otherAllowances.map((item) => ({ ...item }));
    this.payrollMasterDeductionItemsByEmployee[draft.employeeId] = draft.fixedDeductions.map((item) => ({ ...item }));
    this.payrollMasterLoansByEmployee[draft.employeeId] = draft.loans.map((loan) => ({ ...loan }));
    this.payrollMasterGosiByEmployee[draft.employeeId] = {
      ...draft.gosi,
      subjectSalary: this.payrollMasterGosiSubjectSalary
    };
    this.payrollMasterEosStartDates[draft.employeeId] = draft.eosStartDate;
    this.profileEdits[draft.employeeId] = { ...this.profileEdits[draft.employeeId], hireDate: draft.eosStartDate };
    this.payrollMasterActionMessage = `Payroll master data saved for ${this.payrollMasterEditorEmployee?.arabicName ?? draft.employeeId}.`;
    this.closePayrollMasterEditor();
  }

  openPayrollAttendanceModal(): void {
    this.attendanceEmployeeId = 'EMP-2026-001';
    this.attendanceOvertimeHours = 0;
    this.attendanceAbsenceDays = 0;
    this.attendanceLateDays = 0;
    this.attendanceValidationMessage = '';
    this.isPayrollAttendanceModalOpen = true;
  }

  closePayrollAttendanceModal(): void {
    this.isPayrollAttendanceModalOpen = false;
  }

  get attendanceOvertimePay(): number {
    const employee = this.getPayrollEmployee(this.attendanceEmployeeId);
    return employee ? (employee.baseSalary / 240) * 1.5 * this.attendanceOvertimeHours : 0;
  }

  get attendanceAbsenceDeduction(): number {
    const employee = this.getPayrollEmployee(this.attendanceEmployeeId);
    return employee ? (employee.baseSalary / 30) * this.attendanceAbsenceDays : 0;
  }

  get attendanceLateDeduction(): number {
    const employee = this.getPayrollEmployee(this.attendanceEmployeeId);
    return employee ? (employee.baseSalary / 30) * 0.1 * this.attendanceLateDays : 0;
  }

  get attendanceNetAdjustment(): number {
    return this.attendanceOvertimePay - this.attendanceAbsenceDeduction - this.attendanceLateDeduction;
  }

  savePayrollAttendance(): void {
    const values = [this.attendanceOvertimeHours, this.attendanceAbsenceDays, this.attendanceLateDays];
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      this.attendanceValidationMessage = 'Enter valid non-negative attendance values.';
      return;
    }

    const adjustment: PayrollAttendanceAdjustment = {
      employeeId: this.attendanceEmployeeId,
      overtimeHours: this.attendanceOvertimeHours,
      absenceDays: this.attendanceAbsenceDays,
      lateDays: this.attendanceLateDays,
      netAdjustment: this.attendanceNetAdjustment
    };
    const existingIndex = this.payrollAttendanceAdjustments.findIndex((entry) => entry.employeeId === adjustment.employeeId);
    if (existingIndex >= 0) this.payrollAttendanceAdjustments[existingIndex] = adjustment;
    else this.payrollAttendanceAdjustments.push(adjustment);

    this.payrollMasterActionMessage = `Attendance adjustments saved for ${this.getPayrollEmployee(adjustment.employeeId)?.arabicName ?? adjustment.employeeId}.`;
    this.closePayrollAttendanceModal();
  }

  openPayrollBonusesModal(): void {
    this.bonusEmployeeId = 'EMP-2026-001';
    this.bonusType = 'Performance';
    this.bonusTitle = '';
    this.bonusAmount = 5000;
    this.bonusValidationMessage = '';
    this.isPayrollBonusesModalOpen = true;
  }

  closePayrollBonusesModal(): void {
    this.isPayrollBonusesModalOpen = false;
  }

  addPayrollBonus(): void {
    const title = this.bonusTitle.trim();
    if (!title || !Number.isFinite(this.bonusAmount) || this.bonusAmount <= 0) {
      this.bonusValidationMessage = 'Enter a bonus title and a valid amount greater than zero.';
      return;
    }

    const bonus: PayrollBonusRecord = {
      id: this.payrollBonuses.reduce((maximum, item) => Math.max(maximum, item.id), 0) + 1,
      employeeId: this.bonusEmployeeId,
      title,
      type: this.bonusType,
      amount: this.bonusAmount,
      date: this.formatPayrollDate(this.getLocalDateInputValue()),
      status: 'Pending'
    };
    this.payrollBonuses.unshift(bonus);
    this.payrollMasterActionMessage = `Bonus recorded for ${this.getPayrollEmployee(bonus.employeeId)?.arabicName ?? bonus.employeeId}.`;
    this.bonusTitle = '';
    this.bonusValidationMessage = '';
  }

  openPayrollUnpaidLeaveModal(): void {
    this.unpaidLeaveEmployeeId = 'EMP-2026-001';
    this.unpaidLeaveStartDate = this.getLocalDateInputValue();
    this.unpaidLeaveEndDate = this.unpaidLeaveStartDate;
    this.unpaidLeaveDays = 1;
    this.unpaidLeaveValidationMessage = '';
    this.isPayrollUnpaidLeaveModalOpen = true;
  }

  closePayrollUnpaidLeaveModal(): void {
    this.isPayrollUnpaidLeaveModalOpen = false;
  }

  get unpaidLeaveDeduction(): number {
    const employee = this.getPayrollEmployee(this.unpaidLeaveEmployeeId);
    return employee ? Math.round((employee.baseSalary / 30) * this.unpaidLeaveDays) : 0;
  }

  updateUnpaidLeaveDate(field: 'startDate' | 'endDate', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (field === 'startDate') this.unpaidLeaveStartDate = value;
    else this.unpaidLeaveEndDate = value;

    const start = Date.parse(`${this.unpaidLeaveStartDate}T00:00:00`);
    const end = Date.parse(`${this.unpaidLeaveEndDate}T00:00:00`);
    if (Number.isFinite(start) && Number.isFinite(end)) {
      this.unpaidLeaveDays = Math.max(0, Math.floor((end - start) / 86_400_000) + 1);
    }
    this.unpaidLeaveValidationMessage = '';
  }

  savePayrollUnpaidLeave(): void {
    if (!this.unpaidLeaveStartDate || !this.unpaidLeaveEndDate || !Number.isInteger(this.unpaidLeaveDays) || this.unpaidLeaveDays < 1) {
      this.unpaidLeaveValidationMessage = 'Enter valid leave dates and a number of days greater than zero.';
      return;
    }
    const start = Date.parse(`${this.unpaidLeaveStartDate}T00:00:00`);
    const end = Date.parse(`${this.unpaidLeaveEndDate}T00:00:00`);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      this.unpaidLeaveValidationMessage = 'The end date must be on or after the start date.';
      return;
    }

    const leave: PayrollUnpaidLeaveRecord = {
      employeeId: this.unpaidLeaveEmployeeId,
      startDate: this.unpaidLeaveStartDate,
      endDate: this.unpaidLeaveEndDate,
      days: this.unpaidLeaveDays,
      deduction: this.unpaidLeaveDeduction,
      status: 'Approved'
    };
    this.payrollUnpaidLeaves.unshift(leave);
    this.payrollMasterActionMessage = `Unpaid leave recorded for ${this.getPayrollEmployee(leave.employeeId)?.arabicName ?? leave.employeeId}.`;
    this.unpaidLeaveValidationMessage = '';
  }

  getPayrollEmployeeName(employeeId: string): string {
    return this.getPayrollEmployee(employeeId)?.arabicName ?? employeeId;
  }

  formatPayrollDate(value: string): string {
    const [year, month, day] = value.split('-');
    return year && month && day ? `${day}-${month}-${year}` : value;
  }

  private getPayrollEmployee(employeeId: string): PayrollRecord | undefined {
    return this.payrollRecords.find((employee) => employee.number === employeeId);
  }

  private getLocalDateInputValue(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  closePayrollProcessingWizard(): void {
    this.isPayrollProcessingWizardOpen = false;
  }

  setPayrollWizardPeriod(field: 'year' | 'month', value: string): void {
    if (field === 'year') this.payrollWizardYear = value;
    else this.payrollWizardMonth = value;
    this.payrollWizardValidationMessage = '';
  }

  setPayrollWizardNotes(event: Event): void {
    this.payrollWizardNotes = (event.target as HTMLInputElement).value;
  }

  goToNextPayrollWizardStep(): void {
    if (!this.payrollWizardCanProceed || this.payrollWizardStep >= 5) return;
    this.payrollWizardValidationMessage = '';
    this.payrollWizardMessage = '';
    this.payrollWizardStep += 1;
  }

  goToPreviousPayrollWizardStep(): void {
    if (this.payrollWizardStep <= 1) return;
    this.payrollWizardStep -= 1;
    this.payrollWizardValidationMessage = '';
  }

  togglePayrollWizardEmployeeEdit(employeeId: string): void {
    this.payrollWizardEditingEmployeeId =
      this.payrollWizardEditingEmployeeId === employeeId ? null : employeeId;
  }

  updatePayrollWizardAmount(
    employeeId: string,
    field: 'overtime' | 'bonus',
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const amount = input.valueAsNumber;
    if (!Number.isFinite(amount) || amount < 0) {
      this.payrollWizardValidationMessage = 'Enter a valid non-negative amount for overtime and bonuses.';
      return;
    }

    const entry = this.payrollWizardEntries.find((row) => row.employeeId === employeeId);
    if (!entry) {
      this.payrollWizardValidationMessage = `Payroll entry not found for ${employeeId}.`;
      return;
    }

    entry[field] = amount;
    entry.gross = entry.basic + entry.allowances + entry.overtime + entry.bonus;
    entry.netPay = entry.gross - entry.deductions;
    this.payrollWizardValidationMessage = '';
  }

  savePayrollProcessingDraft(): void {
    if (this.payrollWizardHasDuplicateRun) {
      this.payrollWizardMessage = `Payroll for ${this.payrollWizardPeriod} has already been posted to the general ledger.`;
      return;
    }

    const draft: PayrollProcessingDraft = {
      runId: this.payrollWizardRunId,
      notes: this.payrollWizardNotes,
      entries: this.payrollWizardEntries.map((entry) => ({ ...entry }))
    };
    const existingIndex = this.payrollProcessingDrafts.findIndex((entry) => entry.runId === draft.runId);
    if (existingIndex >= 0) this.payrollProcessingDrafts[existingIndex] = draft;
    else this.payrollProcessingDrafts.push(draft);

    this.upsertPayrollRun(this.createPayrollWizardRun('Completed'));
    this.payrollWizardResult = 'Draft';
    this.payrollWizardMessage = `Payroll for ${this.payrollWizardPeriod} was completed and saved. The general ledger was not posted.`;
    this.closePayrollProcessingWizard();
  }

  approveAndPostPayroll(): void {
    if (this.payrollWizardHasDuplicateRun) {
      this.payrollWizardMessage = `A payroll run already exists for ${this.payrollWizardPeriod}.`;
      return;
    }

    this.upsertPayrollRun(this.createPayrollWizardRun('Posted'));
    this.payrollProcessingDrafts = this.payrollProcessingDrafts.filter((draft) => draft.runId !== this.payrollWizardRunId);
    this.payrollWizardResult = 'Posted';
    this.payrollWizardMessage = `Payroll for ${this.payrollWizardPeriod} was approved and posted to the general ledger.`;
  }

  private createPayrollWizardRun(status: 'Completed' | 'Posted'): PayrollRun {
    return {
      period: this.payrollWizardPeriod,
      runId: this.payrollWizardRunId,
      grossPay: this.payrollWizardGrossTotal,
      deductions: this.payrollWizardDeductionsTotal,
      processedDate: `${this.payrollWizardYear}/${this.payrollWizardMonth.padStart(2, '0')}/25`,
      status,
      glStatus: status === 'Posted' ? 'Sent to GL' : 'Draft GL'
    };
  }

  private upsertPayrollRun(run: PayrollRun): void {
    const existingIndex = this.payrollRuns.findIndex((item) => item.runId === run.runId);
    if (existingIndex >= 0) this.payrollRuns.splice(existingIndex, 1);
    this.payrollRuns.unshift(run);
  }

  showPayrollTab(tab: PayrollTab): void {
    this.isPayrollReadinessModalOpen = false;
    this.isPayrollAttendanceModalOpen = false;
    this.isPayrollBonusesModalOpen = false;
    this.isPayrollUnpaidLeaveModalOpen = false;
    this.closePayrollMasterEditor();
    this.closePayrollProcessingWizard();
    this.closePayrollEmployeePayslip();
    this.payrollPayslipMessage = '';
    this.payrollRunListActionMessage = '';
    this.selectedPayrollPreviewRun = null;
    if (tab !== 'runs') {
      this.selectedPayrollRun = null;
      this.isWpsExportModalOpen = false;
      this.isPayrollRegisterModalOpen = false;
    }
    this.activePayrollTab = tab;
    this.activeSection = tab === 'runs' ? 'payroll-runs'
      : tab === 'master' ? 'payroll-master'
        : tab === 'analytics' ? 'analytics'
          : tab === 'report-generator' ? 'report-generator'
            : tab;
    this.activeAnalyticsView = tab === 'report-generator' ? 'report-generator' : 'dashboard';
    this.payrollPage = 1;
  }

  openPayrollRun(run: PayrollRun): void {
    this.selectedPayrollPreviewRun = null;
    this.payrollRunListActionMessage = '';
    this.closePayrollEmployeePayslip();
    this.payrollPayslipMessage = '';
    this.selectedPayrollRun = run;
    this.payrollRunDetailTab = 'employees';
    this.payrollRunSearchTerm = '';
    this.payrollRunActionMessage = '';
    this.isWpsExportModalOpen = false;
    this.isPayrollRegisterModalOpen = false;
  }

  closePayrollRun(): void {
    this.closePayrollEmployeePayslip();
    this.payrollPayslipMessage = '';
    this.selectedPayrollRun = null;
    this.payrollRunSearchTerm = '';
    this.payrollRunActionMessage = '';
    this.closeWpsExportModal();
    this.closePayrollRegisterModal();
  }

  setPayrollRunSearch(event: Event): void {
    this.payrollRunSearchTerm = (event.target as HTMLInputElement).value;
  }

  exportPayrollRunWps(run: PayrollRun | null = this.selectedPayrollRun): void {
    if (run?.runId !== 'run-2026-06') {
      this.payrollRunActionMessage = 'WPS export data is available for June 2026 only.';
      return;
    }

    this.payrollRunActionMessage = '';
    this.wpsExportCopyMessage = '';
    this.selectedPayrollPreviewRun = run;
    this.isWpsExportModalOpen = true;
  }

  previewPayrollRunWpsFromList(run: PayrollRun): void {
    if (run.runId !== 'run-2026-06') {
      this.payrollRunListActionMessage = 'The WPS export data is available for June 2026 only.';
      return;
    }

    this.payrollRunListActionMessage = '';
    this.exportPayrollRunWps(run);
  }

  previewPayrollRegisterFromList(run: PayrollRun): void {
    if (run.runId !== 'run-2026-06') {
      this.payrollRunListActionMessage = 'The payroll register data is available for June 2026 only.';
      return;
    }

    this.payrollRunListActionMessage = '';
    this.openPayrollRegister(run);
  }

  openPayrollRegister(run: PayrollRun | null = this.selectedPayrollRun): void {
    if (run?.runId !== 'run-2026-06') {
      this.payrollRunActionMessage = 'Payroll register data is available for June 2026 only.';
      return;
    }

    this.payrollRunActionMessage = '';
    this.selectedPayrollPreviewRun = run;
    this.isWpsExportModalOpen = false;
    this.isPayrollRegisterModalOpen = true;
  }

  closePayrollRegisterModal(): void {
    this.isPayrollRegisterModalOpen = false;
    this.selectedPayrollPreviewRun = null;
  }

  printPayrollRegister(): void {
    const removePrintMode = () => document.body.classList.remove('payroll-register-print');
    document.body.classList.add('payroll-register-print');
    window.addEventListener('afterprint', removePrintMode, { once: true });
    window.print();
  }

  closeWpsExportModal(): void {
    this.isWpsExportModalOpen = false;
    this.wpsExportCopyMessage = '';
    this.selectedPayrollPreviewRun = null;
  }

  async copyWpsExportText(): Promise<void> {
    if (!navigator.clipboard?.writeText) {
      this.wpsExportCopyMessage = 'Clipboard access is unavailable. Select and copy the raw file text instead.';
      return;
    }

    try {
      await navigator.clipboard.writeText(this.wpsExportRawFile);
      this.wpsExportCopyMessage = 'Raw WPS file copied to clipboard.';
    } catch (error: unknown) {
      this.wpsExportCopyMessage = error instanceof Error
        ? `Copy failed: ${error.message}`
        : 'Copy failed. Select and copy the raw file text instead.';
    }
  }

  downloadWpsExportCsv(): void {
    const file = new Blob([this.wpsExportRawFile], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'WPS-2026-06.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  setGosiRunPeriod(event: Event): void {
    this.gosiRunPeriod = (event.target as HTMLSelectElement).value;
  }

  setCostCenterRunPeriod(event: Event): void {
    const period = (event.target as HTMLSelectElement).value;
    const run = this.costCenterRunOptions.find((option) => option.period === period);
    if (!run) {
      throw new Error(`Unsupported cost center payroll period: ${period}`);
    }

    this.costCenterRunPeriod = run.period;
    this.costCenters = this.buildCostCenterAllocations(run.employerCost);
  }

  setMailerRunPeriod(event: Event): void {
    this.mailerRunPeriod = (event.target as HTMLSelectElement).value;
    this.emailsDispatched = false;
    this.selectedPayslipEmailPreview = null;
  }

  formatPayrollRunPeriod(period: string): string {
    const [monthValue, year] = period.split('/');
    const monthIndex = Number(monthValue) - 1;
    const monthName = ENGLISH_MONTH_NAMES[monthIndex];
    return monthName && year ? `${monthName} ${year}` : period;
  }

  get payslipEmailPreviewSubject(): string {
    if (!this.selectedPayslipEmailPreview) return '';
    return this.getPayslipEmailSubject(this.mailerRunPeriod);
  }

  private getPayslipEmailSubject(period: string): string {
    const [monthValue, year] = period.split('/');
    const month = this.payrollWizardMonths.find((item) => item.value === monthValue);
    if (!month || !year) return '';
    const arabicMonth = month.label.replace(/^\(\d+\)\s*/, '');
    return `${year} ${arabicMonth} - كشف الراتب الشهري (Monthly Payslip - ${this.formatPayrollRunPeriod(period)})`;
  }

  get payslipEmailPreviewDate(): string {
    if (!this.selectedPayslipEmailPreview) return '';
    const [monthValue, year] = this.mailerRunPeriod.split('/');
    if (!monthValue || !year) return '';
    return `${year}-${monthValue.padStart(2, '0')}-25T11:00:15Z`;
  }

  previewPayslipEmail(delivery: PayslipDelivery): void {
    this.payrollPayslipMessage = '';
    this.selectedPayslipEmailPreview = delivery;
  }

  closePayslipEmailPreview(): void {
    this.selectedPayslipEmailPreview = null;
  }

  dispatchPayslips(): void {
    this.emailsDispatched = true;
  }

  setAuditSearch(event: Event): void {
    this.auditSearchTerm = (event.target as HTMLInputElement).value;
  }

  setAuditFilter(filter: 'action' | 'user', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (filter === 'action') this.auditActionFilter = value;
    else this.auditUserFilter = value;
  }

  exportGosiPaymentFile(): void {
    this.gosiPaymentFileCopyMessage = '';
    this.isGosiPaymentModalOpen = true;
  }

  closeGosiPaymentModal(): void {
    this.isGosiPaymentModalOpen = false;
    this.gosiPaymentFileCopyMessage = '';
  }

  async copyGosiPaymentFileText(): Promise<void> {
    if (!navigator.clipboard?.writeText) {
      this.gosiPaymentFileCopyMessage = 'Clipboard access is unavailable. Select and copy the raw file text instead.';
      return;
    }

    try {
      await navigator.clipboard.writeText(this.gosiPaymentFileRaw);
      this.gosiPaymentFileCopyMessage = 'GOSI payment file copied to clipboard.';
    } catch (error: unknown) {
      this.gosiPaymentFileCopyMessage = error instanceof Error
        ? `Copy failed: ${error.message}`
        : 'Copy failed. Select and copy the raw file text instead.';
    }
  }

  downloadGosiPaymentFile(): void {
    const file = new Blob([this.gosiPaymentFileRaw], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gosi-payment-${this.gosiPaymentPeriodCode.slice(0, 4)}-${this.gosiPaymentPeriodCode.slice(4)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  showAnalyticsView(view: 'dashboard' | 'report-generator'): void {
    this.selectedAnalyticsMonthIndex = null;
    this.hoveredAnalyticsBar = null;
    this.activeAnalyticsView = view;
    this.activePayrollTab = view === 'dashboard' ? 'analytics' : 'report-generator';
    this.activeSection = view === 'dashboard' ? 'analytics' : 'report-generator';
  }

  showSelfServiceTab(tab: 'home' | 'payslips' | 'leave' | 'profile'): void {
    this.activeSection = 'self-service';
    this.activeSelfServiceTab = tab;
  }

  showAlertsView(view: 'dashboard' | 'calendar' | 'email' | 'rules'): void {
    this.activeSection = 'alerts';
    this.activeAlertsView = view;
    this.alertActionMessage = '';
  }

  openEmployeeProfile(employee: Employee, edit = false): void {
    this.selectedProfileEmployeeNumber = employee.number;
    this.activeSection = 'employee-profile';
    this.activeProfileTab = 'personal';
    this.profileEditMode = edit;
    this.profileEditDraft = edit ? { ...this.employeeProfile } : null;
    this.profileMessage = '';
  }

  reviewExpiringContract(employeeNumber: string): void {
    const employee = this.employees.find((record) => record.number === employeeNumber);
    if (!employee) {
      return;
    }

    this.openEmployeeProfile(employee);
    this.showEmployeeProfileTab('employment');
  }

  showEmployeeProfileTab(tab: 'personal' | 'employment' | 'financial' | 'medical' | 'qualifications' | 'documents' | 'audit'): void {
    this.activeProfileTab = tab;
    this.profileMessage = '';
  }

  toggleOnboardingTask(task: OnboardingTask): void {
    task.completed = !task.completed;
  }

  showRecruitmentTab(tab: RecruitmentTab): void {
    this.activeSection = 'recruitment';
    this.activeRecruitmentTab = tab;
    this.recruitmentActionMessage = '';
  }

  openRecruitmentModal(modal: 'requisition' | 'candidate' | 'onboarding-task', requisitionId?: string): void {
    if (modal === 'requisition') {
      this.openNewRequisition();
      return;
    }
    this.recruitmentModal = modal;
    this.recruitmentActionMessage = '';
    if (modal === 'candidate') {
      this.newCandidateDraft = this.createRecruitmentCandidateDraft();
      if (requisitionId && this.recruitmentRequisitions.some((item) => item.id === requisitionId)) {
        this.newCandidateDraft.requisitionId = requisitionId;
        this.requisitionDetails = null;
      }
      this.newCandidateQualificationInput = '';
    }
    if (modal === 'onboarding-task') {
      this.newOnboardingTaskTitle = '';
      this.newOnboardingTaskDescription = '';
      this.newOnboardingTaskEmployee = this.allEmployeeNameOptions[0] ?? '';
      this.newOnboardingTaskCategory = 'Document';
      this.newOnboardingTaskDueDate = '2026-08-20';
      this.newOnboardingTaskAssignedTo = 'HR Manager';
    }
  }

  private createRecruitmentCandidateDraft(): RecruitmentCandidateDraft {
    const selectedRequisition = this.recruitmentRequisitions.find((item) => item.id === this.candidateRequisitionFilter);
    return {
      requisitionId: selectedRequisition?.id ?? this.recruitmentRequisitions[0]?.id ?? '',
      name: '',
      email: '',
      phone: '',
      nationality: 'Saudi',
      currentJob: '',
      currentCompany: '',
      experience: 3,
      qualifications: ['Bachelor Degree'],
      status: 'Applied',
      rating: 4,
      cvFileName: '',
      panelNotes: ''
    };
  }

  openNewRequisition(): void {
    this.recruitmentModal = null;
    this.recruitmentActionMessage = '';
    this.isCreatingRequisition = true;
    this.requisitionEditMessage = '';
    this.requisitionEditDraft = {
      id: '',
      title: '',
      department: this.recruitmentDepartmentOptions[0] ?? '',
      project: 'General Corporate Role',
      positions: 1,
      priority: 'Medium',
      experience: 3,
      reason: 'New',
      reasonDescription: '',
      salary: 12000,
      qualifications: ['بكالوريوس هندسة / إدارة أعمال', 'إجادة استخدام برامج الحاسب'],
      skills: ['التواصل الفعال', 'إدارة الوقت'],
      notes: ''
    };
    this.requisitionQualificationInput = '';
    this.requisitionSkillInput = '';
  }

  closeRecruitmentModal(): void {
    this.recruitmentModal = null;
    this.newOnboardingTaskTitle = '';
    this.newOnboardingTaskDescription = '';
    this.newOnboardingTaskEmployee = '';
    this.newOnboardingTaskAssignedTo = 'HR Manager';
    this.newCandidateQualificationInput = '';
  }

  setRecruitmentSearch(event: Event): void {
    this.recruitmentSearchTerm = (event.target as HTMLInputElement).value;
  }

  setRecruitmentFilter(filter: 'department' | 'status' | 'priority' | 'requisition' | 'rating', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (filter === 'department') this.recruitmentDepartmentFilter = value;
    if (filter === 'status') this.recruitmentRequisitionStatusFilter = value;
    if (filter === 'priority') this.recruitmentPriorityFilter = value;
    if (filter === 'requisition') this.candidateRequisitionFilter = value;
    if (filter === 'rating') this.candidateRatingFilter = value;
  }

  setCandidateStatusFilter(event: Event): void {
    this.candidateStatusFilter = (event.target as HTMLSelectElement).value;
  }

  setRecruitmentOnboardingFilter(filter: 'employee' | 'category', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (filter === 'employee') this.onboardingEmployeeFilter = value;
    else this.onboardingCategoryFilter = value;
  }

  setRecruitmentTaskStatus(task: RecruitmentOnboardingTask, event: Event): void {
    task.status = (event.target as HTMLSelectElement).value as RecruitmentTaskStatus;
  }

  setRequisitionStatus(requisition: JobRequisition, status: RequisitionStatus): void {
    requisition.status = status;
    this.recruitmentActionMessage = `${requisition.id} status updated to ${status}.`;
    if (this.requisitionEditDraft?.id === requisition.id) {
      this.closeRequisitionEdit();
    }
  }

  openRequisitionEdit(requisition: JobRequisition): void {
    this.isCreatingRequisition = false;
    this.requisitionEditMessage = '';
    const experienceMatch = requisition.experience.match(/\d+/);
    const department = requisition.id === 'REQ-2026-001'
      ? 'إدارة المشاريع والعمليات'
      : requisition.department || this.recruitmentDepartmentOptions[0];
    const project = requisition.id === 'REQ-2026-001'
      ? 'PRJ-2026-01: Riyadh Tower'
      : requisition.project || 'General Corporate Role';
    this.requisitionEditDraft = {
      id: requisition.id,
      title: requisition.title,
      department,
      project,
      positions: requisition.positions,
      priority: requisition.priority,
      experience: experienceMatch ? Number(experienceMatch[0]) : 0,
      reason: requisition.reason ?? 'Expansion',
      reasonDescription: requisition.reasonDescription ?? '',
      salary: requisition.salary,
      qualifications: [...(requisition.qualifications ?? [])],
      skills: [...(requisition.skills ?? [])],
      notes: requisition.notes ?? ''
    };
    this.requisitionQualificationInput = '';
    this.requisitionSkillInput = '';
  }

  closeRequisitionEdit(): void {
    this.requisitionEditDraft = null;
    this.isCreatingRequisition = false;
    this.requisitionEditMessage = '';
    this.requisitionQualificationInput = '';
    this.requisitionSkillInput = '';
  }

  setRequisitionEditField(field: 'title' | 'department' | 'project' | 'positions' | 'priority' | 'experience' | 'reason' | 'reasonDescription' | 'salary' | 'notes', event: Event): void {
    if (!this.requisitionEditDraft) return;
    const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (field === 'title') this.requisitionEditDraft.title = target.value;
    if (field === 'department') this.requisitionEditDraft.department = target.value;
    if (field === 'project') this.requisitionEditDraft.project = target.value;
    if (field === 'reasonDescription') this.requisitionEditDraft.reasonDescription = target.value;
    if (field === 'notes') this.requisitionEditDraft.notes = target.value;
    if (field === 'priority') this.requisitionEditDraft.priority = target.value as 'High' | 'Medium' | 'Low';
    if (field === 'reason') this.requisitionEditDraft.reason = target.value as RequisitionReason;
    if (field === 'positions') this.requisitionEditDraft.positions = Number(target.value);
    if (field === 'experience') this.requisitionEditDraft.experience = Number(target.value);
    if (field === 'salary') this.requisitionEditDraft.salary = Number(target.value);
  }

  setRequisitionListInput(field: 'qualification' | 'skill', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (field === 'qualification') this.requisitionQualificationInput = value;
    else this.requisitionSkillInput = value;
  }

  addRequisitionQualification(): void {
    const value = this.requisitionQualificationInput.trim();
    if (!this.requisitionEditDraft || !value) return;
    this.requisitionEditDraft.qualifications.push(value);
    this.requisitionQualificationInput = '';
  }

  removeRequisitionQualification(index: number): void {
    this.requisitionEditDraft?.qualifications.splice(index, 1);
  }

  addRequisitionSkill(): void {
    const value = this.requisitionSkillInput.trim();
    if (!this.requisitionEditDraft || !value) return;
    if (!this.requisitionEditDraft.skills.includes(value)) {
      this.requisitionEditDraft.skills.push(value);
    }
    this.requisitionSkillInput = '';
  }

  removeRequisitionSkill(index: number): void {
    this.requisitionEditDraft?.skills.splice(index, 1);
  }

  saveRequisitionEdit(): void {
    if (!this.requisitionEditDraft) return;
    const draft = this.requisitionEditDraft;
    if (this.isCreatingRequisition) {
      if (!draft.title.trim() || !draft.department || !draft.reasonDescription.trim()
        || !Number.isInteger(draft.positions) || draft.positions < 1
        || !Number.isFinite(draft.experience) || draft.experience < 0
        || !Number.isFinite(draft.salary) || draft.salary <= 0
        || draft.qualifications.length === 0) {
        this.requisitionEditMessage = 'Complete all required fields and add at least one qualification.';
        return;
      }

      const requisitionNumber = this.nextRequisitionNumber();
      this.recruitmentRequisitions.unshift({
        id: requisitionNumber,
        title: draft.title.trim(),
        department: draft.department,
        project: draft.project,
        positions: draft.positions,
        priority: draft.priority,
        status: 'Submitted',
        requestedBy: 'HR Administrator',
        salary: draft.salary,
        experience: `${draft.experience}+ yrs exp`,
        requestedDate: new Date().toISOString().slice(0, 10),
        filled: 0,
        reason: draft.reason,
        reasonDescription: draft.reasonDescription.trim(),
        qualifications: [...draft.qualifications],
        skills: [...draft.skills],
        notes: draft.notes.trim()
      });
      this.recruitmentActionMessage = `Requisition ${requisitionNumber} created.`;
      this.closeRequisitionEdit();
      return;
    }

    const requisition = this.recruitmentRequisitions.find((item) => item.id === draft.id);
    if (!requisition) return;
    requisition.title = draft.title.trim();
    requisition.department = draft.department;
    requisition.project = draft.project.trim();
    requisition.positions = draft.positions;
    requisition.priority = draft.priority;
    requisition.experience = `${draft.experience}+ yrs exp`;
    requisition.reason = draft.reason;
    requisition.reasonDescription = draft.reasonDescription.trim();
    requisition.salary = draft.salary;
    requisition.qualifications = [...draft.qualifications];
    requisition.skills = [...draft.skills];
    requisition.notes = draft.notes.trim();
    this.recruitmentActionMessage = `${requisition.id} requisition updated.`;
    this.closeRequisitionEdit();
  }

  setCandidateStatus(candidate: RecruitmentCandidate, status: CandidateStatus): void {
    const previousStatus = candidate.status;
    candidate.status = status;
    if (status === 'Hired' && previousStatus !== 'Hired') {
      const requisition = this.recruitmentRequisitions.find((item) => item.id === candidate.requisitionId);
      if (requisition) requisition.filled = Math.min(requisition.positions, requisition.filled + 1);
    }
    this.recruitmentActionMessage = `${candidate.name}: candidate status updated to ${status}.`;
  }

  hireCandidate(candidate: RecruitmentCandidate): void {
    if (candidate.employeeNumber) {
      this.recruitmentActionMessage = `${candidate.name} is already an employee (${candidate.employeeNumber}).`;
      return;
    }

    const requisition = this.recruitmentRequisitions.find((item) => item.id === candidate.requisitionId);
    const employeeNumber = this.nextEmployeeNumber();
    const salary = candidate.offeredSalary ?? requisition?.salary ?? 0;
    if (!Number.isFinite(salary) || salary < 0) {
      this.recruitmentActionMessage = `A valid offered salary is required to create an employee record for ${candidate.name}.`;
      return;
    }
    const requestedStartDate = candidate.offerStartDate
      ? new Date(`${candidate.offerStartDate}T12:00:00`)
      : new Date();
    const hiredAt = Number.isNaN(requestedStartDate.getTime())
      ? new Date().toISOString().slice(0, 10)
      : requestedStartDate.toISOString().slice(0, 10);
    const probationEndDate = new Date(`${hiredAt}T12:00:00`);
    probationEndDate.setMonth(probationEndDate.getMonth() + 3);
    const nationalityMatch = candidate.nationality.match(/\(([^)]+)\)$/);
    const nationality = nationalityMatch ? nationalityMatch[1] : candidate.nationality;

    const employee: Employee = {
      number: employeeNumber,
      name: candidate.name,
      nationality,
      phone: candidate.phone,
      jobTitle: requisition?.title ?? candidate.currentJob,
      department: requisition?.department ?? '—',
      project: requisition?.project ?? 'الإدارة العامة المركزية',
      manager: requisition?.requestedBy ?? 'Executive HQ',
      status: 'Probation',
      attachments: candidate.cvFileName ? 1 : 0,
      contractType: 'Fixed-term'
    };

    this.employees.push(employee);
    this.payrollArabicNames.push(candidate.name);
    this.payrollBaseSalaries.push(salary);
    this.payrollAllowances.push(0);
    this.gosiSalaryByEmployee.push(salary);
    this.payrollMasterGosiByEmployee[employeeNumber] = {
      enabled: false,
      number: '',
      subjectSalary: salary
    };
    this.profileOverrides[employeeNumber] = {
      arabicName: candidate.name,
      englishName: candidate.name,
      nationalId: '—',
      workEmail: candidate.email || '—',
      mobilePhone: candidate.phone,
      hireDate: hiredAt,
      probationEndDate: probationEndDate.toISOString().slice(0, 10)
    };
    this.profileDocumentsByEmployee[employeeNumber] = candidate.cvFileName
      ? [{ type: 'CV', fileName: candidate.cvFileName, uploadedAt: candidate.cvDate || candidate.appliedDate }]
      : [];
    this.profileAuditByEmployee[employeeNumber] = [
      {
        action: 'Employee profile created from recruitment',
        performedBy: 'HR Administrator',
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ')
      }
    ];
    candidate.employeeNumber = employeeNumber;
    this.setCandidateStatus(candidate, 'Hired');
    this.recruitmentActionMessage = `${candidate.name} was hired and added to the employee directory as ${employeeNumber}.`;
  }

  setCandidateRating(candidate: RecruitmentCandidate, rating: number): void {
    candidate.rating = rating;
  }

  openCandidateRatingEdit(candidate: RecruitmentCandidate): void {
    this.editingCandidateRating = true;
    this.candidateRatingDraft = candidate.rating;
    this.candidateNotesDraft = candidate.panelNotes ?? '';
  }

  setCandidateRatingDraft(rating: number): void {
    this.candidateRatingDraft = rating;
  }

  setCandidateNotesDraft(event: Event): void {
    this.candidateNotesDraft = (event.target as HTMLTextAreaElement).value;
  }

  cancelCandidateRatingEdit(): void {
    this.editingCandidateRating = false;
    this.candidateRatingDraft = 0;
    this.candidateNotesDraft = '';
  }

  saveCandidateRating(candidate: RecruitmentCandidate): void {
    candidate.rating = this.candidateRatingDraft;
    candidate.panelNotes = this.candidateNotesDraft.trim();
    this.editingCandidateRating = false;
  }

  inspectRecruitmentCandidate(candidate: RecruitmentCandidate): void {
    this.selectedRecruitmentCandidate = candidate;
    this.editingCandidateRating = false;
    this.candidateRatingDraft = candidate.rating;
    this.candidateNotesDraft = candidate.panelNotes ?? '';
  }

  closeRecruitmentCandidate(): void {
    this.selectedRecruitmentCandidate = null;
    this.editingCandidateRating = false;
    this.candidateRatingDraft = 0;
    this.candidateNotesDraft = '';
  }

  openInterviewSchedule(candidate: RecruitmentCandidate): void {
    this.interviewScheduleCandidate = candidate;
    this.interviewDateTime = '2026-08-20T10:00';
    this.interviewType = 'In-Person';
    this.interviewLocation = 'Main Conference Room - Floor 3';
    this.videoMeetingLink = 'https://meet.google.com/';
    this.interviewPanelMembers = ['مدير المشروع (م. أحمد كمال)', 'مدير الموارد البشرية (نورة الشهري)'];
    this.interviewPanelInput = '';
    this.interviewNotes = '';
  }

  closeInterviewSchedule(): void {
    this.interviewScheduleCandidate = null;
  }

  setInterviewType(type: 'In-Person' | 'Video Call' | 'Phone Call'): void {
    this.interviewType = type;
  }

  setInterviewPanelInput(event: Event): void {
    this.interviewPanelInput = (event.target as HTMLInputElement).value;
  }

  addInterviewPanelMember(): void {
    const member = this.interviewPanelInput.trim();
    if (!member || this.interviewPanelMembers.includes(member)) return;
    this.interviewPanelMembers.push(member);
    this.interviewPanelInput = '';
  }

  removeInterviewPanelMember(index: number): void {
    this.interviewPanelMembers.splice(index, 1);
  }

  scheduleCandidateInterview(): void {
    if (!this.interviewScheduleCandidate) return;
    const scheduledDate = new Date(this.interviewDateTime);
    if (!this.interviewDateTime || !Number.isFinite(scheduledDate.getTime())) {
      this.recruitmentActionMessage = 'Select a valid interview date and time.';
      return;
    }

    const candidate = this.interviewScheduleCandidate;
    this.recruitmentInterviews.unshift({
      id: `INT-${String(this.recruitmentInterviews.length + 1).padStart(4, '0')}`,
      candidateId: candidate.id,
      requisitionId: candidate.requisitionId,
      scheduledAt: this.interviewDateTime,
      type: this.interviewType,
      location: this.interviewLocation.trim(),
      meetingLink: this.interviewType === 'Video Call' ? this.videoMeetingLink.trim() : '',
      panelMembers: [...this.interviewPanelMembers],
      notes: this.interviewNotes.trim(),
      status: 'Scheduled'
    });
    this.setCandidateStatus(candidate, 'Interviewed');
    this.recruitmentActionMessage = `Interview scheduled for ${candidate.name}.`;
    this.closeInterviewSchedule();
  }

  openJobOffer(candidate: RecruitmentCandidate): void {
    this.offerCandidate = candidate;
    this.offerTab = 'details';
    const requisition = this.recruitmentRequisitions.find((item) => item.id === candidate.requisitionId);
    this.offerSalary = candidate.offeredSalary ?? (candidate.requisitionId === 'REQ-2026-001'
      ? 15000
      : requisition?.salary ?? 15000);
    this.offerStartDate = candidate.offerStartDate ?? '2026-09-01';
  }

  previewOfficialJobOffer(candidate: RecruitmentCandidate): void {
    this.openJobOffer(candidate);
    this.offerTab = 'preview';
  }

  closeJobOffer(): void {
    this.offerCandidate = null;
  }

  setOfferTab(tab: 'details' | 'preview'): void {
    this.offerTab = tab;
  }

  setOfferField(field: 'salary' | 'startDate' | 'expiryDate', event: Event): void {
    const target = event.target as HTMLInputElement;
    if (field === 'salary') this.offerSalary = Number(target.value);
    if (field === 'startDate') this.offerStartDate = target.value;
    if (field === 'expiryDate') this.offerExpiryDate = target.value;
  }

  toggleOfferBenefit(benefit: 'medical' | 'housing' | 'transport' | 'bonus' | 'tickets' | 'vehicle'): void {
    this.offerBenefits[benefit] = !this.offerBenefits[benefit];
  }

  sendJobOffer(): void {
    if (!this.offerCandidate) return;
    this.offerCandidate.offeredSalary = this.offerSalary;
    this.offerCandidate.offerStartDate = this.offerStartDate;
    this.setCandidateStatus(this.offerCandidate, 'Offered');
    this.recruitmentActionMessage = `Official offer sent to ${this.offerCandidate.name}.`;
    this.closeJobOffer();
  }

  printJobOffer(): void {
    window.print();
  }

  private nextRequisitionNumber(): string {
    const nextNumber = this.recruitmentRequisitions.reduce((maximum, requisition) => {
      const sequence = Number(requisition.id.split('-').pop());
      return Number.isFinite(sequence) ? Math.max(maximum, sequence) : maximum;
    }, 0) + 1;
    return `REQ-${new Date().getFullYear()}-${String(nextNumber).padStart(3, '0')}`;
  }

  setNewCandidateField(
    field: 'requisitionId' | 'name' | 'email' | 'phone' | 'nationality' | 'currentJob'
      | 'currentCompany' | 'experience' | 'status' | 'cvFileName' | 'panelNotes',
    event: Event
  ): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (field === 'requisitionId') this.newCandidateDraft.requisitionId = target.value;
    if (field === 'name') this.newCandidateDraft.name = target.value;
    if (field === 'email') this.newCandidateDraft.email = target.value;
    if (field === 'phone') this.newCandidateDraft.phone = target.value;
    if (field === 'nationality') this.newCandidateDraft.nationality = target.value;
    if (field === 'currentJob') this.newCandidateDraft.currentJob = target.value;
    if (field === 'currentCompany') this.newCandidateDraft.currentCompany = target.value;
    if (field === 'experience') this.newCandidateDraft.experience = Number(target.value);
    if (field === 'status') this.newCandidateDraft.status = target.value as InitialCandidateStatus;
    if (field === 'cvFileName') this.newCandidateDraft.cvFileName = target.value;
    if (field === 'panelNotes') this.newCandidateDraft.panelNotes = target.value;
  }

  setNewCandidateRating(rating: number): void {
    this.newCandidateDraft.rating = rating;
  }

  setNewCandidateQualificationInput(event: Event): void {
    this.newCandidateQualificationInput = (event.target as HTMLInputElement).value;
  }

  addNewCandidateQualification(): void {
    const qualification = this.newCandidateQualificationInput.trim();
    if (!qualification || this.newCandidateDraft.qualifications.includes(qualification)) return;
    this.newCandidateDraft.qualifications.push(qualification);
    this.newCandidateQualificationInput = '';
  }

  removeNewCandidateQualification(index: number): void {
    this.newCandidateDraft.qualifications.splice(index, 1);
  }

  addRecruitmentCandidate(): void {
    const draft = this.newCandidateDraft;
    const email = draft.email.trim();
    const requisitionExists = this.recruitmentRequisitions.some((item) => item.id === draft.requisitionId);
    if (!requisitionExists || !draft.name.trim() || !draft.phone.trim() || !email
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || !Number.isFinite(draft.experience) || draft.experience < 0
      || !Number.isInteger(draft.rating) || draft.rating < 1 || draft.rating > 5
      || draft.qualifications.length === 0) {
      this.recruitmentActionMessage = 'Complete the required candidate details, enter a valid email, and add at least one qualification.';
      return;
    }
    const nextNumber = this.recruitmentCandidates.reduce((maximum, candidate) => {
      const sequence = Number(candidate.id.split('-').pop());
      return Number.isFinite(sequence) ? Math.max(maximum, sequence) : maximum;
    }, 0) + 1;
    const name = draft.name.trim();
    this.recruitmentCandidates.unshift({
      id: `CAN-${new Date().getFullYear()}-${String(nextNumber).padStart(3, '0')}`,
      name,
      nationality: draft.nationality.trim() || 'Not specified',
      phone: draft.phone.trim(),
      email,
      cvFileName: draft.cvFileName.trim() || undefined,
      cvDate: draft.cvFileName.trim() ? new Date().toISOString().slice(0, 10) : undefined,
      panelNotes: draft.panelNotes.trim(),
      qualifications: [...draft.qualifications],
      requisitionId: draft.requisitionId,
      currentJob: draft.currentJob.trim() || '—',
      currentCompany: draft.currentCompany.trim() || '—',
      experience: draft.experience,
      appliedDate: new Date().toISOString().slice(0, 10),
      status: draft.status,
      rating: draft.rating
    });
    this.recruitmentActionMessage = `${name} added to candidates.`;
    this.closeRecruitmentModal();
  }

  setNewOnboardingTaskTitle(event: Event): void {
    this.newOnboardingTaskTitle = (event.target as HTMLInputElement).value;
  }

  setNewOnboardingTaskField(field: 'description' | 'employee' | 'category' | 'dueDate' | 'assignedTo', event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (field === 'description') this.newOnboardingTaskDescription = target.value;
    if (field === 'employee') this.newOnboardingTaskEmployee = target.value;
    if (field === 'category') this.newOnboardingTaskCategory = target.value as 'Document' | 'Account' | 'Equipment' | 'Training' | 'Other';
    if (field === 'dueDate') this.newOnboardingTaskDueDate = target.value;
    if (field === 'assignedTo') this.newOnboardingTaskAssignedTo = target.value;
  }

  addRecruitmentOnboardingTask(): void {
    const title = this.newOnboardingTaskTitle.trim();
    if (!title) {
      this.recruitmentActionMessage = 'Enter the onboarding task name.';
      return;
    }
    const employee = this.payrollRecords.find((record) => record.arabicName === this.newOnboardingTaskEmployee);
    this.recruitmentOnboardingTasks.unshift({
      id: `RT-${String(this.recruitmentOnboardingTasks.length + 1).padStart(3, '0')}`,
      title,
      description: this.newOnboardingTaskDescription.trim() || 'New hire onboarding checklist task.',
      employeeName: employee?.arabicName ?? this.newOnboardingTaskEmployee,
      employeeJob: employee?.jobTitle ?? 'Employee',
      category: this.newOnboardingTaskCategory,
      dueDate: this.newOnboardingTaskDueDate,
      assignedTo: this.newOnboardingTaskAssignedTo.trim(),
      status: 'Pending'
    });
    this.recruitmentActionMessage = 'Onboarding task added.';
    this.closeRecruitmentModal();
  }

  setProfileField(field: keyof EmployeeProfile, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.profileEditDraft = { ...this.profileEditDraft, [field]: value };
  }

  saveEmployeeProfile(): void {
    if (this.profileEditDraft) {
      this.profileEdits[this.profileEmployee.number] = {
        ...this.profileEdits[this.profileEmployee.number],
        ...this.profileEditDraft
      };
    }
    this.profileEditMode = false;
    this.profileEditDraft = null;
    this.profileMessage = 'Employee profile changes saved locally.';
    this.addProfileAuditEntry('Employee profile updated');
  }

  cancelEmployeeProfileEdit(): void {
    this.profileEditMode = false;
    this.profileEditDraft = null;
    this.profileMessage = '';
  }

  printEmployeeProfile(): void {
    document.body.classList.add('employee-profile-print');
    window.addEventListener('afterprint', () => document.body.classList.remove('employee-profile-print'), { once: true });
    window.print();
  }

  openProfileTerminationDialog(): void {
    this.openEmployeeTerminationDialog(this.profileEmployee);
  }

  openEmployeeTerminationDialog(employee: Employee): void {
    this.selectedProfileEmployeeNumber = employee.number;
    this.terminationEmployeeNumber = employee.number;
    this.terminationDate = '2026-08-31';
    this.terminationReason = 'Resignation';
    this.terminationNotes = '';
    this.terminationMessage = '';
    this.profileTerminationDialogOpen = true;
  }

  closeProfileTerminationDialog(): void {
    this.profileTerminationDialogOpen = false;
    this.terminationEmployeeNumber = null;
    this.terminationMessage = '';
  }

  confirmEmployeeOffboarding(): void {
    const employee = this.terminationEmployee;
    if (!employee) {
      this.terminationMessage = 'Select an employee before confirming termination.';
      return;
    }
    if (!this.terminationDate) {
      this.terminationMessage = 'Choose a termination date before confirming.';
      return;
    }
    if (this.terminationDateBeforeHire) {
      this.terminationMessage = 'The termination date cannot be before the employee hire date.';
      return;
    }
    if (this.terminationServiceDuration === null) {
      this.terminationMessage = 'Add a valid employee start date in the profile or payroll record before confirming offboarding.';
      return;
    }

    this.terminationRecordsByEmployee[employee.number] = {
      terminationDate: this.terminationDate,
      reason: this.terminationReason,
      notes: this.terminationNotes.trim(),
      serviceYears: this.terminationServiceDuration,
      baseWage: this.terminationBaseWage,
      endOfServiceBenefit: this.terminationEndOfServiceBenefit
    };
    employee.status = 'Terminated';
    this.profileTerminationDialogOpen = false;
    this.profileMessage = `${employee.name} has been marked as terminated in the local demo.`;
    this.employeeActionMessage = `${employee.name} was terminated on ${this.terminationDate}.`;
    this.addProfileAuditEntry('Employee marked for offboarding');
    this.terminationEmployeeNumber = null;
  }

  setProfileDocumentType(event: Event): void {
    this.newProfileDocumentType = (event.target as HTMLSelectElement).value;
  }

  setProfileDocumentName(event: Event): void {
    this.newProfileDocumentName = (event.target as HTMLInputElement).value;
  }

  setProfileDocumentFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.newProfileDocumentFile = input.files?.[0] ?? null;
    if (this.newProfileDocumentFile) {
      this.newProfileDocumentName = this.newProfileDocumentFile.name;
    }
  }

  async addProfileDocument(): Promise<void> {
    const selectedFile = this.newProfileDocumentFile;
    const fileName = (selectedFile?.name ?? this.newProfileDocumentName).trim();
    if (!fileName) {
      this.profileMessage = 'Enter a file name before adding a document.';
      return;
    }

    const employeeNumber = this.profileEmployee.number;
    const documents = this.profileDocumentsByEmployee[employeeNumber] ?? [];
    const existingAuditEntries = this.profileAuditByEmployee[employeeNumber];
    let savedFile: Omit<HumanResourcesEmployeeDocument, 'employeeNumber'> | null = null;
    try {
      if (selectedFile) {
        savedFile = await this.humanResourcesService.saveEmployeeDocument(
          employeeNumber,
          this.newProfileDocumentType,
          selectedFile
        );
      }

      this.profileDocumentsByEmployee[employeeNumber] = [
        ...documents,
        savedFile ?? {
          type: this.newProfileDocumentType,
          fileName,
          uploadedAt: new Date().toISOString().slice(0, 10)
        }
      ];
      this.addProfileAuditEntry(`Document added: ${fileName}`);
      this.humanResourcesService.save(this.createHumanResourcesPersistedData());
      this.localPersistenceError = null;
      this.persistenceError = this.humanResourcesService.backendError;
      this.newProfileDocumentFile = null;
      this.newProfileDocumentName = '';
      this.profileMessage = selectedFile
        ? `${fileName} was uploaded; its HR record is syncing to your account.`
        : `${fileName} was added as a record and is syncing to your account; no file was uploaded.`;
    } catch (error: unknown) {
      this.profileDocumentsByEmployee[employeeNumber] = documents;
      if (existingAuditEntries) {
        this.profileAuditByEmployee[employeeNumber] = existingAuditEntries;
      } else {
        delete this.profileAuditByEmployee[employeeNumber];
      }
      if (savedFile?.storageKey) {
        try {
          await this.humanResourcesService.removeEmployeeDocumentFile(savedFile.storageKey);
        } catch (cleanupError: unknown) {
          if (!(cleanupError instanceof HumanResourcesPersistenceError)) {
            throw cleanupError;
          }
          this.persistenceError = `${error instanceof Error ? error.message : 'The document could not be saved.'} ${cleanupError.message}`;
        }
      }
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      if (!this.persistenceError) {
        this.persistenceError = error.message;
      }
      this.profileMessage = `The document was not added. ${this.persistenceError}`;
    }
  }

  openDirectoryAttachments(employee: Employee): void {
    this.directoryAttachmentEmployeeNumber = employee.number;
    this.directoryAttachmentCategory = 'Employment Contract';
    this.directoryAttachmentFileName = '';
    this.directoryAttachmentFile = null;
    this.directoryAttachmentMessage = '';
    this.isDirectoryAttachmentsModalOpen = true;
  }

  closeDirectoryAttachments(): void {
    this.isDirectoryAttachmentsModalOpen = false;
    this.directoryAttachmentEmployeeNumber = null;
    this.directoryAttachmentMessage = '';
  }

  setDirectoryAttachmentFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.directoryAttachmentFile = input.files?.[0] ?? null;
    if (this.directoryAttachmentFile) {
      this.directoryAttachmentFileName = this.directoryAttachmentFile.name;
    }
  }

  async addDirectoryAttachment(): Promise<void> {
    const employee = this.directoryAttachmentEmployee;
    const selectedFile = this.directoryAttachmentFile;
    const fileName = (selectedFile?.name ?? this.directoryAttachmentFileName).trim();
    if (!employee) {
      this.directoryAttachmentMessage = 'Select an employee before adding a document.';
      return;
    }
    if (!fileName) {
      this.directoryAttachmentMessage = 'Enter a file name or title before adding a document.';
      return;
    }

    const documents = this.profileDocumentsByEmployee[employee.number] ?? [];
    const previousAttachmentCount = employee.attachments;
    let savedFile: Omit<HumanResourcesEmployeeDocument, 'employeeNumber'> | null = null;
    try {
      if (selectedFile) {
        savedFile = await this.humanResourcesService.saveEmployeeDocument(
          employee.number,
          this.directoryAttachmentCategory,
          selectedFile
        );
      }

      this.profileDocumentsByEmployee[employee.number] = [
        ...documents,
        savedFile ?? {
          type: this.directoryAttachmentCategory,
          fileName,
          uploadedAt: new Date().toISOString().slice(0, 10)
        }
      ];
      employee.attachments += 1;
      this.humanResourcesService.save(this.createHumanResourcesPersistedData());
      this.localPersistenceError = null;
      this.persistenceError = this.humanResourcesService.backendError;
      this.directoryAttachmentFile = null;
      this.directoryAttachmentFileName = '';
      this.directoryAttachmentMessage = selectedFile
        ? `${fileName} was uploaded; its HR record is syncing to your account.`
        : `${fileName} was added as a record and is syncing to your account; no file was uploaded.`;
    } catch (error: unknown) {
      this.profileDocumentsByEmployee[employee.number] = documents;
      employee.attachments = previousAttachmentCount;
      if (savedFile?.storageKey) {
        try {
          await this.humanResourcesService.removeEmployeeDocumentFile(savedFile.storageKey);
        } catch (cleanupError: unknown) {
          if (!(cleanupError instanceof HumanResourcesPersistenceError)) {
            throw cleanupError;
          }
          this.persistenceError = `${error instanceof Error ? error.message : 'The document could not be saved.'} ${cleanupError.message}`;
        }
      }
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      if (!this.persistenceError) {
        this.persistenceError = error.message;
      }
      this.directoryAttachmentMessage = `The document was not added. ${this.persistenceError}`;
    }
  }

  getAttachmentCategoryLabel(type: string): string {
    switch (type) {
      case 'Employment Contract':
        return 'contract';
      case 'National ID':
      case 'National ID / Iqama':
      case 'Iqama':
        return 'id';
      case 'Passport':
        return 'passport';
      case 'Degree Certificate':
      case 'Qualification Certificate':
        return 'degree';
      case 'Professional License':
        return 'license';
      case 'Medical Insurance':
        return 'insurance';
      default:
        return 'other';
    }
  }

  async downloadDirectoryAttachment(documentRecord: EmployeeDocument): Promise<void> {
    const employee = this.directoryAttachmentEmployee;
    if (!employee) {
      this.directoryAttachmentMessage = 'Select an employee before downloading a document.';
      return;
    }

    try {
      await this.downloadEmployeeDocument(documentRecord, employee.number);
    } catch (error: unknown) {
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      this.directoryAttachmentMessage = error.message;
    }
  }

  async downloadProfileDocument(
    documentRecord: EmployeeDocument,
    employeeNumber = this.profileEmployee.number
  ): Promise<void> {
    try {
      await this.downloadEmployeeDocument(documentRecord, employeeNumber);
    } catch (error: unknown) {
      if (!(error instanceof HumanResourcesPersistenceError)) {
        throw error;
      }
      this.profileMessage = error.message;
    }
  }

  private async downloadEmployeeDocument(documentRecord: EmployeeDocument, employeeNumber: string): Promise<void> {
    let file: Blob;
    if (documentRecord.storageKey) {
      const savedFile = await this.humanResourcesService.getEmployeeDocumentFile(documentRecord.storageKey);
      if (!savedFile) {
        throw new HumanResourcesPersistenceError(
          `${documentRecord.fileName} is listed in HR records, but its saved file is missing from browser storage.`
        );
      }
      file = savedFile;
    } else {
      file = new Blob(
        [`${documentRecord.type}\r\n${documentRecord.fileName}\r\nEmployee: ${employeeNumber}`],
        { type: 'text/plain;charset=utf-8' }
      );
    }
    const link = document.createElement('a');
    const objectUrl = URL.createObjectURL(file);
    link.href = objectUrl;
    link.download = documentRecord.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }

  private addProfileAuditEntry(action: string): void {
    const entries = this.profileAuditByEmployee[this.profileEmployee.number] ?? [];
    this.profileAuditByEmployee[this.profileEmployee.number] = [
      { action, performedBy: 'HR Administrator', timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') },
      ...entries
    ];
  }

  setAlertSearch(event: Event): void {
    this.alertSearchTerm = (event.target as HTMLInputElement).value;
    this.alertPage = 1;
  }

  setAlertFilter(filter: 'type' | 'severity' | 'status', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (filter === 'type') this.alertTypeFilter = value;
    if (filter === 'severity') this.alertSeverityFilter = value;
    if (filter === 'status') this.alertStatusFilter = value;
    this.alertPage = 1;
  }

  selectAlertSeverity(severity: AlertSeverity): void {
    this.alertSearchTerm = '';
    this.alertTypeFilter = '';
    this.alertSeverityFilter = severity;
    this.alertStatusFilter = 'active';
    this.alertPage = 1;
  }

  showAllActiveAlerts(): void {
    this.alertSearchTerm = '';
    this.alertTypeFilter = '';
    this.alertSeverityFilter = '';
    this.alertStatusFilter = 'active';
    this.alertPage = 1;
  }

  setAlertPageSize(event: Event): void {
    this.alertPageSize = Number((event.target as HTMLSelectElement).value);
    this.alertPage = 1;
  }

  changeAlertPage(page: number): void {
    this.alertPage = Math.min(Math.max(1, page), this.alertPageCount);
  }

  toggleAlertSort(): void {
    this.alertSortAscending = !this.alertSortAscending;
  }

  setAlertStatus(alert: ExpiryAlert, status: ExpiryAlertStatus): void {
    this.expiryAlertStatuses[alert.id] = status;
    this.alertActionMessage = `${alert.employee.name}: alert ${status.toLocaleLowerCase()}.`;
    if (this.selectedAlert?.id === alert.id) {
      this.selectedAlert = status === 'Resolved' ? null : { ...alert, status };
    }
  }

  inspectAlert(alert: ExpiryAlert): void {
    this.selectedAlert = alert;
  }

  setAlertActionNotes(alert: ExpiryAlert, event: Event): void {
    this.alertActionNotes[alert.id] = (event.target as HTMLTextAreaElement).value;
  }

  openAlertEmployeeProfile(alert: ExpiryAlert): void {
    this.selectedAlert = null;
    this.openEmployeeProfile(alert.employee);
  }

  closeAlertDetails(): void {
    this.selectedAlert = null;
  }

  refreshAlerts(): void {
    this.alertPage = 1;
    this.alertLastRefreshedAt = new Date().toLocaleString();
    this.alertActionMessage = `Alerts refreshed locally at ${this.alertLastRefreshedAt}. ${this.activeAlertCount} active demo alerts are available; no backend sync was performed.`;
  }

  sendAlertSummaryEmail(): void {
    const recipient = 'hr-alerts@eemar-sa.com';
    const sentDate = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const isoDate = sentDate.slice(0, 10);
    const time = sentDate.slice(11, 16);
    const displayDate = `${isoDate.slice(8, 10)}-${isoDate.slice(5, 7)}-${isoDate.slice(0, 4)}`;
    this.alertEmailLog.unshift({
      subject: `[تقرير مستمر] - (${time} ${displayDate}) - ملخص تنبيهات الموارد البشرية الأسبوعي`,
      recipient,
      type: 'Weekly Summary',
      sentDate,
      summary: {
        critical: this.criticalAlertCount,
        warning: this.warningAlertCount,
        informational: this.informationalAlertCount
      }
    });
    this.alertActionMessage = `Weekly summary prepared for ${recipient} with ${this.activeAlertCount} active alerts and added to the frontend dispatch log. No email was sent.`;
  }

  previewAlertEmail(email: AlertEmailLog): void {
    this.selectedAlertEmail = email;
  }

  closeAlertEmailPreview(): void {
    this.selectedAlertEmail = null;
  }

  changeCalendarMonth(offset: number): void {
    const nextMonth = new Date(Date.UTC(this.calendarYear, this.calendarMonth + offset, 1));
    this.calendarYear = nextMonth.getUTCFullYear();
    this.calendarMonth = nextMonth.getUTCMonth();
    this.selectedCalendarDate = '';
  }

  selectCalendarDate(date: string): void {
    this.selectedCalendarDate = date;
  }

  setAlertRule(rule: 'expiry' | 'probation', event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (rule === 'expiry') this.alertDaysBeforeExpiry = value;
    else this.probationAlertDays = value;
    this.alertRulesSaved = false;
  }

  setAlertRuleToggle(rule: 'daily' | 'weekly' | 'instant', event: Event): void {
    const value = (event.target as HTMLInputElement).checked;
    if (rule === 'daily') this.dailyExpiredAlerts = value;
    if (rule === 'weekly') this.weeklySummaryEmails = value;
    if (rule === 'instant') this.instantEmailNotifications = value;
    this.alertRulesSaved = false;
  }

  saveAlertRules(): void {
    this.alertRulesSaved = true;
  }

  selectSelfServiceEmployee(event: Event): void {
    this.selectedSelfServiceEmployee = (event.target as HTMLSelectElement).value;
    this.selectedPayslip = null;
    this.isPayslipModalOpen = false;
  }

  openPayslip(payslip: Payslip): void {
    this.selectedPayslip = payslip;
    this.isPayslipModalOpen = true;
  }

  viewSelfServicePayslip(payslip: Payslip): void {
    this.previewEmployeePayslip(this.selfServiceEmployee.number, {
      period: payslip.period,
      payDate: payslip.payDate
    });
  }

  previewEmployeePayslip(
    employeeNumber: string,
    historyPeriod?: Pick<Payslip, 'period' | 'payDate'>
  ): void {
    this.selfServicePayslipPeriod = historyPeriod ?? null;
    this.payrollPayslipMessage = '';
    const employeeRecord = this.payrollRecords.find((record) => record.number === employeeNumber);
    const payrollRecord = this.juneWpsExportRecords.find((record) => record.employeeId === employeeNumber);
    const payrollRow = this.payrollRegisterRows.find((row) => row.employeeId === employeeNumber);
    const isJunePayrollRun = historyPeriod !== undefined
      || (this.selectedPayrollRun
        ? this.selectedPayrollRun.runId === 'run-2026-06'
        : this.activePayrollTab !== 'payslip-mailer' || this.mailerRunPeriod === '6/2026');

    if (!isJunePayrollRun) {
      this.closePayrollEmployeePayslip();
      this.payrollPayslipMessage = 'Employee payslip data is available for June 2026 only.';
      return;
    }

    if (!employeeRecord || !payrollRecord || !payrollRow) {
      this.closePayrollEmployeePayslip();
      this.payrollPayslipMessage = `Payslip data is unavailable for employee ${employeeNumber}.`;
      return;
    }

    const useSelfServiceFigures = historyPeriod !== undefined && employeeRecord.number !== 'EMP-2026-001';
    const basic = useSelfServiceFigures ? employeeRecord.baseSalary : payrollRecord.basic;
    const housing = useSelfServiceFigures
      ? this.getPayrollHousingAllowance(employeeRecord)
      : payrollRecord.housing;
    const transport = useSelfServiceFigures
      ? this.getPayrollTransportAllowance(employeeRecord)
      : payrollRow.transport;
    const deductions = useSelfServiceFigures
      ? Math.round(basic * 0.084)
      : payrollRecord.deductions;
    const gosi = useSelfServiceFigures
      ? Math.min(employeeRecord.gosiMonthly, deductions)
      : payrollRow.gosi;
    const otherAllowances = useSelfServiceFigures
      ? Math.max(0, employeeRecord.allowances - housing - transport)
      : payrollRecord.otherEarnings - payrollRow.transport - payrollRow.overtime;
    const gross = useSelfServiceFigures
      ? basic + employeeRecord.allowances
      : payrollRow.gross;
    this.selectedPayrollEmployeePayslip = {
      employeeId: payrollRecord.employeeId,
      name: payrollRecord.name,
      jobTitle: employeeRecord.jobTitle,
      department: payrollRow.department,
      bankName: payrollRecord.bankCode === 'RJHI' ? 'مصرف الراجحي' : 'بنك الرياض',
      iban: payrollRecord.iban,
      period: historyPeriod ? this.formatSelfServicePayslipPeriod(historyPeriod.period) : 'يونيو 2026',
      payDate: historyPeriod ? this.formatSelfServicePayslipPayDate(historyPeriod.payDate) : '27th',
      basic,
      housing,
      transport,
      otherAllowances,
      bonus: useSelfServiceFigures ? 0 : payrollRow.overtime,
      gross,
      gosi,
      fixedDeductions: useSelfServiceFigures ? deductions - gosi : payrollRow.loanDeductions,
      deductions,
      netPay: useSelfServiceFigures ? gross - deductions : payrollRecord.netPay
    };
    this.isPayrollEmployeePayslipOpen = true;
  }

  private formatSelfServicePayslipPeriod(period: string): string {
    const match = /^Month (\d{1,2}) \/ (\d{4})$/.exec(period);
    if (!match) return period;
    const monthName = this.payrollWizardMonths
      .find((month) => Number(month.value) === Number(match[1]))
      ?.label.replace(/^\(\d+\)\s*/, '');
    return monthName ? `${monthName} ${match[2]}` : period;
  }

  private formatSelfServicePayslipPayDate(payDate: string): string {
    const match = /^\d{4}-\d{2}-(\d{2})$/.exec(payDate);
    if (!match) return payDate;
    const day = Number(match[1]);
    const lastTwoDigits = day % 100;
    const suffix = lastTwoDigits >= 11 && lastTwoDigits <= 13
      ? 'th'
      : day % 10 === 1
        ? 'st'
        : day % 10 === 2
          ? 'nd'
          : day % 10 === 3
            ? 'rd'
            : 'th';
    return `${day}${suffix}`;
  }

  closePayrollEmployeePayslip(): void {
    this.isPayrollEmployeePayslipOpen = false;
    this.selectedPayrollEmployeePayslip = null;
    this.selfServicePayslipPeriod = null;
  }

  selectPayrollEmployeePayslip(event: Event): void {
    this.previewEmployeePayslip(
      (event.target as HTMLSelectElement).value,
      this.selfServicePayslipPeriod ?? undefined
    );
  }

  printPayrollEmployeePayslip(): void {
    const removePrintMode = () => document.body.classList.remove('payroll-payslip-print');
    document.body.classList.add('payroll-payslip-print');
    window.addEventListener('afterprint', removePrintMode, { once: true });
    window.print();
  }

  closePayslip(): void {
    this.isPayslipModalOpen = false;
  }

  openAnnualStatement(record: PayrollRecord = this.selfServiceEmployee): void {
    this.annualStatementEmployee = record;
  }

  closeAnnualStatement(): void {
    document.body.classList.remove('annual-statement-print');
    this.annualStatementEmployee = null;
  }

  printAnnualStatement(): void {
    const removePrintMode = () => document.body.classList.remove('annual-statement-print');
    document.body.classList.add('annual-statement-print');
    window.addEventListener('afterprint', removePrintMode, { once: true });
    window.print();
  }

  setReportParameter(parameter: 'type' | 'year' | 'month' | 'department' | 'employee', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (parameter === 'type') this.reportType = value;
    if (parameter === 'year') this.reportYear = Number(value);
    if (parameter === 'month') this.reportMonth = Number(value);
    if (parameter === 'department') this.reportDepartment = value;
    if (parameter === 'employee') this.reportEmployee = value;
  }

  exportPayrollReport(): void {
    const headers = ['#', 'Employee', 'Department', 'Basic', 'Housing', 'Transport', 'OT/Bonus', 'Gross', 'GOSI Emp', 'Total Ded', 'Net Pay', 'GOSI Co', 'EOS Accrual'];
    const rows = this.payrollReportRows.map((row, index) => [
      index + 1,
      `${row.arabicName} (${row.number})`,
      row.department,
      row.baseSalary,
      row.housing,
      row.transport,
      row.overtime,
      row.gross,
      row.employeeGosi,
      row.totalDeductions,
      row.netPay,
      row.employerGosi,
      row.eosAccrual
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Payroll Report');
    XLSX.writeFile(workbook, `payroll-report-${this.reportYear}-${String(this.reportMonth).padStart(2, '0')}.xlsx`);
  }

  printPayrollReport(): void {
    document.body.classList.add('payroll-report-print');
    window.addEventListener('afterprint', () => document.body.classList.remove('payroll-report-print'), { once: true });
    window.print();
  }

  setPayrollSearch(event: Event): void {
    this.payrollSearchTerm = (event.target as HTMLInputElement).value;
    this.payrollPage = 1;
  }

  setPayrollFilter(filter: 'department' | 'nationality' | 'gosi', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (filter === 'department') this.payrollDepartmentFilter = value;
    if (filter === 'nationality') this.payrollNationalityFilter = value;
    if (filter === 'gosi') this.payrollGosiFilter = value;
    this.payrollPage = 1;
  }

  setPayrollPageSize(event: Event): void {
    this.payrollPageSize = Number((event.target as HTMLSelectElement).value);
    this.payrollPage = 1;
  }

  changePayrollPage(page: number): void {
    this.payrollPage = Math.min(Math.max(1, page), this.payrollPageCount);
  }

  formatRiyals(amount: number): string {
    return `${new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 0 }).format(amount)} ر.س`;
  }

  formatCostCenterRiyals(amount: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount)} SAR`;
  }

  formatReportRiyals(amount: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount)} ر.س`;
  }

  formatPayrollSar(amount: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount)} SAR`;
  }

  exportPayrollCsv(): void {
    const headers = ['Emp No.', 'Employee Name', 'Base Salary', 'Total Allowances', 'Gross Salary', 'Fixed Deductions', 'Net Salary', 'GOSI Info'];
    const rows = this.filteredPayrollRecords.map((record) => [
      record.number,
      record.arabicName,
      record.baseSalary,
      record.allowances,
      record.baseSalary + record.allowances,
      record.fixedDeductions,
      record.baseSalary + record.allowances - record.fixedDeductions,
      record.gosiNumber ?? 'Hazard Only'
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const file = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'employee-payroll-master.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  setSearch(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
    this.currentPage = 1;
  }

  private resetDirectoryFilters(): void {
    this.searchTerm = '';
    this.departmentFilter = '';
    this.projectFilter = '';
    this.statusFilter = '';
    this.nationalityFilter = '';
    this.contractTypeFilter = '';
    this.currentPage = 1;
  }

  setFilter(filter: 'department' | 'project' | 'status' | 'nationality' | 'contractType', value: string): void {
    switch (filter) {
      case 'department':
        this.departmentFilter = value;
        break;
      case 'project':
        this.projectFilter = value;
        break;
      case 'status':
        this.statusFilter = value;
        break;
      case 'nationality':
        this.nationalityFilter = value;
        break;
      case 'contractType':
        this.contractTypeFilter = value;
        break;
    }
    this.currentPage = 1;
  }

  setPageSize(event: Event): void {
    this.pageSize = Number((event.target as HTMLSelectElement).value);
    this.currentPage = 1;
  }

  changePage(page: number): void {
    this.currentPage = Math.min(Math.max(1, page), this.pageCount);
  }

  exportExcel(): void {
    const rows = this.filteredEmployees.map(({ number, name, nationality, phone, jobTitle, department, project, manager, status, contractType }) => ({
      'Emp No.': number,
      'Employee Name': name,
      Nationality: nationality,
      Phone: phone,
      'Job Title': jobTitle,
      Department: department,
      Project: project,
      'Direct Manager': manager,
      Status: status,
      'Contract Type': contractType
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees');
    XLSX.writeFile(workbook, 'employee-directory.xlsx');
  }

  exportPdf(): void {
    window.print();
  }

  printPayrollSummary(): void {
    window.print();
  }

}
