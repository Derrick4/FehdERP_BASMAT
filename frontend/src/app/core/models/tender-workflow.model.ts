export interface TenderFormData {
  referenceNumber: string;
  titleAr: string;
  titleEn: string;
  masterClient: string;
  clientAr: string;
  clientEn: string;
  platform: string;
  category: string;
  location: string;
  sector: string;
  scopeDescription: string;
  estimatedValue: number | string | null;
  currency: string;
  initialBond: number | string | null;
  rfpDocumentCost: number | string | null;
  executionDurationMonths: number | null;
  publicationDate: string;
  siteVisitDate: string;
  inquiriesDeadline: string;
  submissionDeadline: string;
  envelopeOpeningDate: string;
  awardDate: string;
  responsibleManager: string;
  winProbability: number | null;
  riskLevel: string;
  initialStatus: 'Draft' | 'Under Review' | 'Clarification' | 'Submitted' | 'Won';
  supervision: string;
}

export interface TenderWorkflowStageState {
  stageIndex: number;
  checkedCriteria: boolean[];
  completed: boolean;
}

export interface TenderDecisionCriterion {
  name: string;
  category: string;
  weight: number;
  rating: number;
  notes: string;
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
  materialCost: number;
  laborCost: number;
  equipmentCost: number;
  sellingUnitPrice: number;
  lineTotal: number;
}

export interface TenderTechnicalOfferSection {
  title: string;
  owner: string;
  progress: number;
  documents: string[];
}

export interface TenderTechnicalOfferTemplate {
  name: string;
  draft: string;
  saved: boolean;
}

export interface TenderWorkflowData {
  activeStageIndex: number;
  unlockedStageIndex: number;
  workflowOutcome: 'award' | 'loss' | null;
  decisionMatrixSaved: boolean;
  workflowStages: TenderWorkflowStageState[];
  decisionCriteria: TenderDecisionCriterion[];
  boqItems: TenderBoqItem[];
  technicalOfferSections: TenderTechnicalOfferSection[];
  technicalOfferTemplates: TenderTechnicalOfferTemplate[];
  totalCost: number;
  totalBidValue: number;
  grossProfit: number;
  grossProfitPercent: number;
  vat: number;
  totalIncludingVat: number;
}
