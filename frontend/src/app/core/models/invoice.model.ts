export interface SummaryCard {
  label: string;
  amount: string;
  helperText: string;
  accent: 'neutral' | 'success' | 'danger';
  icon: string;
  helperIcon?: string;
}

export interface BoqLine {
  description: string;
  unit: string;
  price: number;
  previousQuantity: number;
  currentQuantity: number;
}

export interface MonthlyBar {
  month: string;
  cash: number;
  invoices: number;
  subcontractors: number;
}

export interface InvoiceBoqDetail {
  itemNumber: string;
  description: string;
  unit: string;
  price: number;
  previousQuantity: number;
  currentQuantity: number;
  cumulativeQuantity: number;
  currentAmount: number;
}

export interface InvoiceDocument {
  kind?: 'certificate' | 'claim' | 'tax-invoice' | 'journal-entry';
  icon: string;
  title: string;
  reference: string;
}

export interface InvoiceAuditEntry {
  title: string;
  user: string;
  date: string;
}

export interface InvoiceDetailData {
  cumulativeGross: number;
  advanceRecovery: number;
  retention: number;
  penalties?: number;
  vatRate?: number;
  boq: InvoiceBoqDetail[];
  documents: InvoiceDocument[];
  auditTrail: InvoiceAuditEntry[];
}

export type InvoiceType = 'Client Invoice' | 'Subcontractor';

export type InvoiceStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Approved'
  | 'Paid'
  | 'Delayed'
  | 'Rejected';

export interface InvoiceRow {
  id: string;
  version?: number | null;
  reportMonth: string;
  type: InvoiceType;
  projectCode: string;
  project: string;
  client: string;
  period: string;
  submittedDate: string;
  gross: string;
  grossValue: number;
  deductions: string;
  vat?: string;
  netAmount: string;
  netAmountValue: number;
  dueDate: string;
  approvalDate?: string;
  status: InvoiceStatus;
  paymentTermsDays?: number;
  hasWarning?: boolean;
  penalties?: number;
  paidDate?: string;
  agingDays?: number;
  details?: InvoiceDetailData;
  auditTrail?: InvoiceAuditEntry[];
}

export type InvoiceReportTab =
  | 'Status Summary'
  | 'Aging Analysis'
  | 'Client Invoices'
  | 'Subcontractors'
  | 'Cash Flow Forecast';

export interface InvoiceActor {
  displayName: string;
  role: string;
}
