import { AiReportSource } from './ai-report.model';

export interface AiAssistantHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiAssistantChatRequest {
  message: string;
  history: AiAssistantHistoryMessage[];
}

export interface AiAssistantChatResponse {
  message: string;
  provider: string;
  model: string;
  sources: AiReportSource[];
  dataSources: string[];
}
