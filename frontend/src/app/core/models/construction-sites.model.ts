export type DatabaseDecimal = number | string;

export interface ConstructionProjectRecord {
  code: string;
  version?: number | null;
  originTenderReference?: string | null;
  name: string;
  nameArabic?: string | null;
  client: string;
  clientArabic?: string | null;
  location: string;
  sector: string;
  status: 'Active' | 'At Risk' | 'Planning';
  budget: DatabaseDecimal;
  actualCost: DatabaseDecimal;
  progress: DatabaseDecimal;
  manager: string;
  managerArabic?: string | null;
  consultant: string;
  duration: string;
  plannedStartDate?: string | null;
  handover: string;
  contractReference: string;
  contractSigningDate: string;
  contractTerms: string;
  retentionPercent: DatabaseDecimal;
  retentionAmount: DatabaseDecimal;
  scopeDescription: string;
  scopeArabicDescription: string;
  reportReference: string;
  reportDate: string;
  reportProject: string;
  reportPreparedBy: string;
  reportTemperature: number;
  reportWindSpeed: number;
  reportWeather: string;
  reportWorkforce: number;
  reportConsultantNote: string;
  reportNextDayPlan: string;
  reportStatus: 'Submitted' | 'Approved' | 'Rejected';
  weightedScheduleProgress: DatabaseDecimal;
  milestones: ConstructionMilestone[];
  teamMembers: ConstructionTeamMember[];
  boqItems: ConstructionProjectBoqItem[];
  risks: ConstructionRisk[];
  changeOrders: ConstructionChangeOrder[];
  documents: ConstructionProjectDocument[];
  sitePhotos: ConstructionSitePhoto[];
  invoices: ConstructionInvoice[];
  invoiceBoqLines?: ConstructionInvoiceBoqLine[];
  materials: ConstructionMaterial[];
  subcontractors: ConstructionSubcontractor[];
  observations: ConstructionObservation[];
  snagItems: ConstructionSnagItem[];
  handoverCertificates: ConstructionHandoverCertificate[];
  scheduleActivities: ConstructionScheduleActivity[];
  reportWorkforceBreakdown: ConstructionWorkforceGroup[];
  reportEquipment: ConstructionEquipment[];
  reportMaterials: ConstructionDailyMaterial[];
  reportExecutedWorks: ConstructionExecutedWork[];
}

export interface ConstructionMilestone {
  name: string;
  date: string;
}

export interface ConstructionTeamMember {
  name: string;
  role: string;
  phone: string;
  email: string;
}

export interface ConstructionProjectBoqItem {
  code: string;
  description: string;
  unit: string;
  quantity: DatabaseDecimal;
  unitPrice: DatabaseDecimal;
}

export interface ConstructionRisk {
  level: string;
  title: string;
  description: string;
  owner: string;
  status: string;
  category: string;
  probability: string;
  mitigation: string;
}

export interface ConstructionChangeOrder {
  reference: string;
  requestDate: string;
  title: string;
  amount: DatabaseDecimal;
  extensionDays: number;
}

export interface ConstructionProjectDocument {
  reference: string;
  type: string;
  subject: string;
  sender: string;
  recipient: string;
  date: string;
  status: string;
}

export interface ConstructionSitePhoto {
  title: string;
  url: string;
}

export interface ConstructionInvoice {
  reference: string;
  type: 'Client' | 'Subcontractor';
  party: string;
  submissionDate: string;
  dueDate: string;
  gross: DatabaseDecimal;
  deductions: DatabaseDecimal;
  net: DatabaseDecimal;
  status: 'Approved' | 'Paid' | 'Draft';
  period?: string;
  vat?: DatabaseDecimal;
  paymentTermsDays?: number;
  advanceRecoveryRate?: DatabaseDecimal;
  retentionRate?: DatabaseDecimal;
  penalties?: DatabaseDecimal;
  vatRate?: DatabaseDecimal;
}

export interface ConstructionInvoiceBoqLine {
  invoiceReference: string;
  code: string;
  description: string;
  unit: string;
  unitPrice: DatabaseDecimal;
  previousQuantity: DatabaseDecimal;
  currentQuantity: DatabaseDecimal;
}

export interface ConstructionMaterial {
  reference: string;
  name: string;
  supplier: string;
  status: string;
}

export interface ConstructionSubcontractor {
  name: string;
  trade: string;
  value: DatabaseDecimal;
  progress: DatabaseDecimal;
  status: string;
}

export interface ConstructionObservation {
  reference: string;
  category: string;
  details: string;
  severity: string;
  status: string;
}

export interface ConstructionSnagItem {
  reference: string;
  description: string;
  location: string;
  responsibleParty: string;
  status: string;
}

export interface ConstructionHandoverCertificate {
  type: string;
  reference: string;
  notes: string;
}

export interface ConstructionScheduleActivity {
  phaseCode: string;
  phaseName: string;
  phaseWeight: DatabaseDecimal;
  phaseProgress: DatabaseDecimal;
  code: string;
  name: string;
  titleArabic: string;
  startDate: string;
  endDate: string;
  actualStartDate: string;
  actualEndDate: string;
  duration: number;
  dependency: string;
  assignee: string;
  assigneeArabic: string;
  roleTitle: string;
  weight: DatabaseDecimal;
  progress: DatabaseDecimal;
  status: 'Completed' | 'At Risk' | 'On Track';
  critical: boolean;
}

export interface ConstructionWorkforceGroup {
  role: string;
  count: number;
}

export interface ConstructionEquipment {
  name: string;
  hours: DatabaseDecimal;
  status: 'Operational' | 'Maintenance';
}

export interface ConstructionDailyMaterial {
  name: string;
  quantity: string;
  supplier: string;
  status: 'Passed' | 'Pending';
}

export interface ConstructionExecutedWork {
  description: string;
  zone: string;
  quantity: string;
  progress: DatabaseDecimal;
}

export interface ConstructionProjectsRequest {
  projects: ConstructionProjectRecord[];
}

export interface TenderBoqItem {
  id: string;
  description: string;
  specialty: string;
  vendor: string;
  quantity: number;
  unit: string;
  unitCost: number;
  margin: number;
  risk: 'Low' | 'Medium' | 'High';
  materialCost?: number | null;
  laborCost?: number | null;
  equipmentCost?: number | null;
  sellingUnitPrice: number;
  lineTotal: number;
}

export type TenderBoqItemWrite = Omit<TenderBoqItem, 'sellingUnitPrice' | 'lineTotal'>;

export interface TenderBoqResponse {
  tenderReference: string;
  items: TenderBoqItem[];
  totalCost: number;
  totalBidValue: number;
  grossProfit: number;
  grossProfitPercent: number;
  vat: number;
  totalIncludingVat: number;
}
