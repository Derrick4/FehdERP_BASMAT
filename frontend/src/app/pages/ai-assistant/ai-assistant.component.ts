import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AiAssistantApiService } from '../../core/services/ai-assistant-api.service';
import { AuthService } from '../../core/services/auth.service';
import { AiAssistantHistoryMessage } from '../../core/models/ai-assistant.model';
import { AiReportSource } from '../../core/models/ai-report.model';

type MessageRole = 'user' | 'assistant';

interface AssistantMessage {
  role: MessageRole;
  text: string;
  loading?: boolean;
  failed?: boolean;
  provider?: string;
  model?: string;
  sources?: AiReportSource[];
  dataSources?: string[];
}

interface PromptTemplate {
  title: string;
  description: string;
  icon: string;
  accent: string;
  text: string;
}

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-assistant.component.html',
  styleUrl: './ai-assistant.component.scss'
})
export class AiAssistantComponent {
  draft = '';
  messages: AssistantMessage[] = [];
  isLoading = false;

  @ViewChild('conversation') private conversation?: ElementRef<HTMLDivElement>;

  readonly prompts: PromptTemplate[] = [
    {
      title: 'Tender Bid Draft Assistant',
      description: 'Draft a cover letter grounded in saved tender details and requirements.',
      icon: 'description',
      accent: 'blue',
      text: 'Using the saved tender records, help me prepare a formal technical cover letter. Ask me for a tender reference if needed, and clearly identify any company or tender details that are not recorded.'
    },
    {
      title: 'Precast Cost-Optimization',
      description: 'Review recorded project progress and site conditions for optimization opportunities.',
      icon: 'sunny',
      accent: 'amber',
      text: 'Review available construction project data for concrete or precast production constraints. Separate recorded site facts from general engineering guidance, and do not invent mix designs or curing limits.'
    },
    {
      title: 'Raw Material Hedge Forecaster',
      description: 'Assess saved cost and project data; flag unavailable market-price inputs.',
      icon: 'trending_up',
      accent: 'teal',
      text: 'Analyze saved project and invoice costs relevant to raw materials. Provide qualitative hedge considerations only unless authoritative market-price data is available; do not fabricate a price forecast.'
    },
    {
      title: 'Invoice & Cash Flow Summary',
      description: 'Summarize authorized invoice totals, status, and outstanding balances.',
      icon: 'payments',
      accent: 'blue',
      text: 'Summarize the available invoice and outstanding payment records. State the data source and currency, and distinguish database totals from recommendations.'
    },
    {
      title: 'Project Progress & Delay Review',
      description: 'Identify schedule signals from saved progress and milestone data.',
      icon: 'monitoring',
      accent: 'teal',
      text: 'Review the saved construction project progress data and identify projects that may need schedule attention. Use only recorded project status and progress.'
    },
    {
      title: 'Recruitment & HR Snapshot',
      description: 'Review authorized aggregate recruitment or workforce records.',
      icon: 'group',
      accent: 'amber',
      text: 'Summarize the recruitment and workforce aggregates available to my account. Do not reveal individual employee or candidate personal information.'
    }
  ];

  constructor(
    private readonly assistantApi: AiAssistantApiService,
    private readonly authService: AuthService
  ) {}

  get canUseAssistant(): boolean {
    const role = this.authService.getUser()?.role?.trim().toUpperCase();
    return role !== undefined
      && ['ADMIN', 'GM', 'GENERAL MANAGER', 'FINANCE', 'FINANCE MANAGER',
        'FINANCE_TEAM', 'FINANCE TEAM', 'ACCOUNTANT', 'PM', 'PROJECT MANAGER',
        'PROCUREMENT'].includes(role);
  }

  selectPrompt(prompt: string): void {
    if (this.isLoading || !this.canUseAssistant) {
      return;
    }
    this.draft = prompt;
    this.sendMessage();
  }

  sendMessage(): void {
    const text = this.draft.trim();
    if (!text || this.isLoading || !this.canUseAssistant) {
      return;
    }

    this.draft = '';
    this.dispatchMessage(text);
  }

  retryMessage(assistantIndex: number): void {
    if (this.isLoading || !this.messages[assistantIndex]?.failed) {
      return;
    }

    let userIndex = assistantIndex - 1;
    while (userIndex >= 0 && this.messages[userIndex].role !== 'user') {
      userIndex--;
    }
    if (userIndex < 0) {
      return;
    }

    const userMessage = this.messages[userIndex].text;
    const history = this.historyBefore(userIndex);
    this.messages[assistantIndex] = { role: 'assistant', text: '', loading: true };
    this.requestReply(userMessage, history, assistantIndex);
  }

  downloadReport(message: AssistantMessage): void {
    if (message.role !== 'assistant' || !message.text || message.loading || message.failed) {
      return;
    }

    const metadata = [
      `Provider: ${message.provider ?? 'AI assistant'}`,
      message.model ? `Model: ${message.model}` : '',
      message.dataSources?.length ? `ERP data sources: ${message.dataSources.join(', ')}` : ''
    ].filter(Boolean).join('\n');
    const content = `${metadata}\n\n${message.text}`;
    const file = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `basmat-ai-report-${new Date().toISOString().slice(0, 10)}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  formatMarkdown(markdown: string): string {
    const lines = markdown.split(/\r?\n/);
    const rendered: string[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let tableRows: string[][] = [];

    const closeList = () => {
      if (listType) rendered.push(`</${listType}>`);
      listType = null;
    };
    const closeTable = () => {
      if (!tableRows.length) return;
      const [header, ...rows] = tableRows.filter(row => !row.every(cell => /^:?-{3,}:?$/.test(cell)));
      if (header) {
        rendered.push('<table><thead><tr>');
        header.forEach(cell => rendered.push(`<th>${this.formatInline(cell)}</th>`));
        rendered.push('</tr></thead><tbody>');
        rows.forEach(row => {
          rendered.push('<tr>');
          header.forEach((_, index) =>
            rendered.push(`<td>${this.formatInline(row[index] ?? '')}</td>`)
          );
          rendered.push('</tr>');
        });
        rendered.push('</tbody></table>');
      }
      tableRows = [];
    };

    for (const line of lines) {
      const tableMatch = line.trim().startsWith('|') && line.trim().endsWith('|');
      if (tableMatch) {
        closeList();
        tableRows.push(line.trim().slice(1, -1).split('|').map(cell => cell.trim()));
        continue;
      }
      closeTable();

      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
      const numbered = /^\s*\d+\.\s+(.+)$/.exec(line);
      if (heading) {
        closeList();
        const level = heading[1].length;
        rendered.push(`<h${level}>${this.formatInline(heading[2])}</h${level}>`);
      } else if (bullet || numbered) {
        const nextType = bullet ? 'ul' : 'ol';
        if (listType !== nextType) {
          closeList();
          listType = nextType;
          rendered.push(`<${listType}>`);
        }
        rendered.push(`<li>${this.formatInline((bullet ?? numbered)![1])}</li>`);
      } else {
        closeList();
        if (line.trim()) rendered.push(`<p>${this.formatInline(line)}</p>`);
      }
    }
    closeList();
    closeTable();
    return rendered.join('');
  }

  private formatInline(text: string): string {
    return this.escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  private escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]!);
  }

  private dispatchMessage(text: string): void {
    const history = this.historyBefore(this.messages.length);
    this.messages.push({ role: 'user', text });
    const assistantIndex = this.messages.push({
      role: 'assistant',
      text: '',
      loading: true
    }) - 1;
    this.scrollConversationToBottom();
    this.requestReply(text, history, assistantIndex);
  }

  private historyBefore(endIndex: number): AiAssistantHistoryMessage[] {
    return this.messages.slice(0, endIndex)
      .filter(message => !message.loading && !message.failed)
      .map(message => ({ role: message.role, content: message.text }))
      .slice(-8);
  }

  private requestReply(
    text: string,
    history: AiAssistantHistoryMessage[],
    assistantIndex: number
  ): void {
    this.isLoading = true;
    this.assistantApi.chat({ message: text, history }).subscribe({
      next: response => {
        this.messages[assistantIndex] = {
          role: 'assistant',
          text: response.message,
          provider: response.provider,
          model: response.model,
          sources: response.sources ?? [],
          dataSources: response.dataSources ?? []
        };
        this.isLoading = false;
        this.scrollConversationToBottom();
      },
      error: (error: HttpErrorResponse) => {
        this.messages[assistantIndex] = {
          role: 'assistant',
          text: this.errorMessage(error),
          failed: true
        };
        this.isLoading = false;
        this.scrollConversationToBottom();
      }
    });
  }

  private scrollConversationToBottom(): void {
    requestAnimationFrame(() => {
      const element = this.conversation?.nativeElement;
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    });
  }

  private errorMessage(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'The AI service could not be reached. Check the backend connection and retry.';
    }
    if (error.status === 401) {
      return 'Your session has expired. Sign in again to continue.';
    }
    if (error.status === 403) {
      return 'Your account does not have permission to use this assistant.';
    }
    const message = error.error?.message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
    if (error.status === 429) {
      return 'The AI provider quota or rate limit was reached. Please wait and retry.';
    }
    return 'The AI request failed. Please retry.';
  }
}
