import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import html2pdf from 'html2pdf.js';
import { ProfessionalAiReport } from '../../core/models/ai-report.model';

interface ReportSection {
  title: string;
  paragraphs: string[];
}

interface ReportRisk {
  level: string;
  title: string;
  evidence: string;
}

@Component({
  selector: 'app-ai-report-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ai-report-preview.component.html',
  styleUrl: './ai-report-preview.component.scss'
})
export class AiReportPreviewComponent {
  @Input({ required: true }) report!: ProfessionalAiReport;
  pdfError = '';
  pdfExporting = false;

  get analysis(): Record<string, unknown> {
    return this.parseObject(this.report?.financialAnalysis);
  }

  get financialTotals(): Record<string, unknown> {
    const totals = this.analysis['financialTotals'];
    return totals && typeof totals === 'object' ? totals as Record<string, unknown> : {};
  }

  get financialCards(): { label: string; value: string }[] {
    const preferred = ['totalCost', 'totalBidValue', 'grossProfit', 'grossProfitPercentOnCost', 'totalIncludingVat'];
    const labels: Record<string, string> = {
      totalCost: 'Calculated cost', totalBidValue: 'Tender price', grossProfit: 'Gross profit',
      grossProfitPercentOnCost: 'Gross margin on cost', totalIncludingVat: 'Price incl. VAT'
    };
    return preferred.filter(key => this.financialTotals[key] !== undefined)
      .map(key => ({ label: labels[key], value: this.formatValue(key, this.financialTotals[key]) }));
  }

  get chartBars(): { label: string; value: number; width: number }[] {
    const values = [
      ['Calculated cost', this.financialTotals['totalCost']],
      ['Tender price', this.financialTotals['totalBidValue']]
    ] as const;
    const numeric = values.map(([label, value]) => ({ label, value: Number(value) })).filter(item => Number.isFinite(item.value));
    const max = Math.max(...numeric.map(item => item.value), 0);
    return numeric.map(item => ({ ...item, width: max > 0 ? item.value / max * 100 : 0 }));
  }

  get riskIndicators(): ReportRisk[] {
    const risks = this.analysis['risks'];
    if (Array.isArray(risks)) {
      return risks.map((risk: Record<string, unknown>) => ({
        level: String(risk['level'] ?? risk['severity'] ?? 'Unrated'),
        title: String(risk['title'] ?? risk['category'] ?? 'Recorded risk'),
        evidence: String(risk['description'] ?? risk['details'] ?? 'Evidence detail not recorded')
      }));
    }
    const boqItems = this.analysis['boqItems'];
    if (!Array.isArray(boqItems)) return [];
    return boqItems.filter((item: Record<string, unknown>) => item['risk'])
      .map((item: Record<string, unknown>) => ({
        level: String(item['risk']), title: String(item['id'] ?? 'BOQ item'),
        evidence: String(item['description'] ?? 'Saved BOQ pricing risk rating')
      }));
  }

  get sections(): ReportSection[] {
    const sections: ReportSection[] = [];
    let current: ReportSection | null = null;
    for (const rawLine of (this.report?.report ?? '').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const heading = line.match(/^#{1,3}\s+(.+)$/) ?? line.match(/^\d{1,2}[.)]\s+(.+)$/);
      if (heading) {
        current = { title: heading[1].replace(/\*\*/g, ''), paragraphs: [] };
        sections.push(current);
      } else {
        if (!current) {
          current = { title: 'Analysis', paragraphs: [] };
          sections.push(current);
        }
        current.paragraphs.push(line.replace(/^[-*]\s+/, '• '));
      }
    }
    return sections;
  }

  private parseObject(value: string | undefined): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(value ?? '{}');
      return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }

  private formatValue(key: string, value: unknown): string {
    if (typeof value !== 'number' && typeof value !== 'string') return String(value);
    const number = Number(value);
    if (!Number.isFinite(number)) return String(value);
    if (key.toLowerCase().includes('percent')) return `${number.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
    return `${number.toLocaleString(undefined, { maximumFractionDigits: 2 })} SAR`;
  }

  async downloadPdf(): Promise<void> {
    const documentElement = document.querySelector<HTMLElement>('.ai-report-document');
    if (!documentElement) return;
    this.pdfError = '';
    this.pdfExporting = true;
    try {
      await html2pdf().set({
        margin: 10,
        filename: `${this.report.targetReference}-${this.report.reportType}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(documentElement).save();
    } catch (error) {
      this.pdfError = error instanceof Error ? error.message : 'PDF download failed.';
    } finally {
      this.pdfExporting = false;
    }
  }

  printReport(): void {
    const style = document.createElement('style');
    style.id = 'ai-report-print-style';
    style.textContent = `@media print { body.ai-report-print-mode * { visibility: hidden !important; } body.ai-report-print-mode app-ai-report-preview, body.ai-report-print-mode app-ai-report-preview * { visibility: visible !important; } body.ai-report-print-mode app-ai-report-preview { position: absolute; inset: 0; width: 100%; } }`;
    document.body.classList.add('ai-report-print-mode');
    document.head.appendChild(style);
    const cleanup = (): void => {
      document.body.classList.remove('ai-report-print-mode');
      style.remove();
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 30000);
  }
}