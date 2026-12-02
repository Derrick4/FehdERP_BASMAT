import { TenderFormData, TenderWorkflowData } from './tender-workflow.model';

export interface TenderRecord {
  id: number;
  reference: string;
  title: string;
  clientAuthority: string;
  sector: string;
  status: string;
  currency: string;
  tenderValue: number | string;
  bidBond: number | string;
  currentStage: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TenderDocument {
  id: string;
  tenderReference: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  sectionName: string;
  uploadedAt: string;
}

export interface TenderDetail {
  tender: TenderRecord;
  formData: TenderFormData | null;
  workflowData: TenderWorkflowData | null;
  documents: TenderDocument[];
}

export interface TenderUpsertRequest {
  reference: string;
  title: string;
  clientAuthority: string;
  sector: string;
  status: string;
  currency: string;
  tenderValue: number | string;
  bidBond: number | string;
  formData?: TenderFormData;
}

export interface GeminiReportResponse {
  report: string;
  sources: GeminiReportSource[];
}

export interface GeminiReportSource {
  title: string;
  url: string;
}
