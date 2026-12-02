export interface AiReportSource {
  title: string;
  url: string;
}

export interface ProfessionalAiReport {
  report: string;
  sources: AiReportSource[];
  reportId: string;
  reportType: string;
  targetReference: string;
  targetName: string;
  reportTitle: string;
  generatedAt: string;
  createdBy: string;
  financialAnalysis: string;
  riskAssessment: string;
  recommendations: string;
  assumptions: string[];
}