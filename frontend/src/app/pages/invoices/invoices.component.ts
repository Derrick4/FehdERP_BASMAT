import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import {
  BoqLine,
  InvoiceAuditEntry,
  InvoiceDocument,
  InvoiceReportTab,
  InvoiceRow,
  InvoiceStatus,
  MonthlyBar,
  SummaryCard
} from '../../core/models/invoice.model';
import { InvoicesService } from '../../core/services/invoices.service';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './invoices.component.html',
  styleUrl: './invoices.component.scss'
})
export class InvoicesComponent implements OnInit, OnDestroy {
  private readonly roleStorageKey = 'invoices.activeRole';
  private readonly viewStorageKey = 'invoices.activeView';

  readonly roles = [
    {
      name: 'Project Manager',
      displayName: 'Project Manager',
      description: 'Technical approval of progress invoices, BOQ verification, sending reminders and claims.'
    },
    {
      name: 'Finance Team',
      displayName: 'Finance & Accounting Team',
      description: 'Final financial authorization, recording bank deposits (Paid), issuing GL journal entries & ZATCA tax invoices.'
    },
    {
      name: 'Site Engineer',
      displayName: 'Site Quantity Surveyor / Engineer',
      description: 'Inputting field BOQ quantities, creating drafts, and submitting for technical review.'
    },
    {
      name: 'Procurement',
      displayName: 'Procurement & Subcontractor Specialist',
      description: 'Specialized in reviewing subcontractor progress invoices, backcharges, and forwarding for approval.'
    },
    {
      name: 'Admin',
      displayName: 'System Administrator',
      description: 'Full unrestricted access to all financial operations, approvals, deletions, and payments.'
    }
  ];
  selectedRole = 'Project Manager';

  ngOnInit(): void {
    const enteredFromMainMenu = this.router.getCurrentNavigation()?.extras.state?.['mainMenuEntry'] === true;
    this.appPreferencesService.load().subscribe({
      next: preferences => {
        const storedRole = preferences[this.roleStorageKey];
        if (storedRole && this.roles.some(role => role.name === storedRole)) {
          this.selectedRole = storedRole;
        }

        const storedView = preferences[this.viewStorageKey];
        if (!enteredFromMainMenu && (storedView === 'dashboard' || storedView === 'list' || storedView === 'reports')) {
          this.activeView = storedView;
        }
      },
      error: () => {}
    });

    this.invoiceSubscription = this.invoicesService.invoices$.subscribe(rows => {
      this.invoiceRows.splice(0, this.invoiceRows.length, ...rows);
      if (this.selectedInvoice) {
        this.selectedInvoice = rows.find(row => row.id === this.selectedInvoice?.id) ?? null;
      }
    });
    this.invoiceLoading = true;
    this.invoicesService.load(this.seedInvoiceRows).subscribe({
      next: () => {
        this.invoiceLoading = false;
        this.invoiceLoadFailed = false;
        this.setInvoicePersistenceMessage('Invoice data loaded from PostgreSQL.', false, true);
      },
      error: error => {
        this.invoiceLoading = false;
        this.invoiceLoadFailed = true;
        this.setInvoicePersistenceMessage(this.getInvoiceErrorMessage(error), true);
      }
    });
  }

  ngOnDestroy(): void {
    this.invoiceSubscription?.unsubscribe();
    if (this.noticeTimeout) clearTimeout(this.noticeTimeout);
    if (this.invoicePersistenceTimeout) clearTimeout(this.invoicePersistenceTimeout);
  }

  retryInvoiceLoad(): void {
    this.invoiceLoading = true;
    this.invoiceLoadFailed = false;
    this.setInvoicePersistenceMessage('Loading invoice data from PostgreSQL…');
    this.invoicesService.load(this.seedInvoiceRows).subscribe({
      next: () => {
        this.invoiceLoading = false;
        this.invoiceLoadFailed = false;
        this.setInvoicePersistenceMessage('Invoice data loaded from PostgreSQL.', false, true);
      },
      error: error => {
        this.invoiceLoading = false;
        this.invoiceLoadFailed = true;
        this.setInvoicePersistenceMessage(this.getInvoiceErrorMessage(error), true);
      }
    });
  }

  persistSelectedRole(): void {
    this.appPreferencesService.save(this.roleStorageKey, this.selectedRole);
  }

  setActiveView(view: 'dashboard' | 'list' | 'reports'): void {
    this.activeView = view;
    this.appPreferencesService.save(this.viewStorageKey, view);
  }

  resetToFirstPage(): void {
    this.activeView = 'dashboard';
    this.activeChartMonth = null;
    this.invoiceSearch = '';
    this.invoiceTypeFilter = 'All Types';
    this.invoiceStatusFilter = 'All Statuses';
    this.invoiceProjectFilter = 'All Projects';
    this.selectedInvoice = null;
    this.selectedInvoiceDocument = null;
    this.editingInvoiceId = null;
    this.sortColumn = null;
    this.sortAscending = true;
    this.activeReportTab = 'Status Summary';
    this.createWizardOpen = false;
  }

  readonly reportTabs: InvoiceReportTab[] = [
    'Status Summary',
    'Aging Analysis',
    'Client Invoices',
    'Subcontractors',
    'Cash Flow Forecast'
  ];
  activeReportTab: InvoiceReportTab = 'Status Summary';
  readonly reportInvoiceOrder = [
    'IPC-CLN-004',
    'IPC-CLN-009',
    'SUB-INV-2026-014',
    'IPC-CLN-002',
    'SUB-INV-2026-022',
    'IPC-CLN-001'
  ];

  get reportGeneratedDate(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  get reportRows(): InvoiceRow[] {
    let rows = [...this.invoiceRows];
    if (this.activeReportTab === 'Client Invoices') {
      rows = rows.filter(row => row.type === 'Client Invoice');
    } else if (this.activeReportTab === 'Subcontractors') {
      rows = rows.filter(row => row.type === 'Subcontractor');
    } else if (this.activeReportTab === 'Aging Analysis') {
      rows = rows.filter(row => row.agingDays !== undefined && row.status !== 'Paid')
        .sort((a, b) => (b.agingDays ?? 0) - (a.agingDays ?? 0));
    }

    if (this.activeReportTab !== 'Aging Analysis') {
      rows.sort((a, b) =>
        this.reportInvoiceOrder.indexOf(a.id) - this.reportInvoiceOrder.indexOf(b.id)
      );
    }
    return rows;
  }

  get reportTitle(): string {
    switch (this.activeReportTab) {
      case 'Status Summary': return 'Full Progress Invoices Overview';
      case 'Aging Analysis': return 'Invoice Aging & Delay Analysis Report';
      case 'Client Invoices': return 'Client Invoices Report';
      case 'Subcontractors': return 'Subcontractors Progress Invoices Report';
      case 'Cash Flow Forecast': return 'Expected Cash Flow Forecast Report';
    }
  }

  get reportColumns(): string[] {
    switch (this.activeReportTab) {
      case 'Aging Analysis':
        return ['#', 'Invoice #', 'Client', 'Submission Date', 'Due Date', 'Delay Days', 'Net Amount'];
      case 'Client Invoices':
        return ['#', 'Invoice #', 'Project Name', 'Client Name', 'Current Gross', 'Advance Recovery', 'Retention', 'Net Amount', 'Status'];
      case 'Subcontractors':
        return ['#', 'Invoice #', 'Project', 'Subcontractor', 'Work Done', 'Penalties', 'Net Payable', 'Status'];
      case 'Cash Flow Forecast':
        return [];
      default:
        return ['#', 'Invoice #', 'Project', 'Party', 'Type', 'Current Gross', 'Deductions', 'VAT', 'Net Amount', 'Status'];
    }
  }

  get reportAgingBuckets(): Array<{ label: string; amount: number; style: string }> {
    const agingRows = this.reportRows.filter(row => row.agingDays !== undefined);
    return [
      {
        label: '0 - 30 Days Current',
        amount: agingRows.filter(row => row.agingDays === 0)
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        style: 'current'
      },
      {
        label: '31 - 60 Days Overdue',
        amount: agingRows.filter(row => (row.agingDays ?? 0) > 0 && (row.agingDays ?? 0) <= 60)
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        style: 'overdue'
      },
      {
        label: '61 - 90 Days Overdue',
        amount: agingRows.filter(row => (row.agingDays ?? 0) > 60 && (row.agingDays ?? 0) <= 90)
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        style: 'severely-overdue'
      },
      {
        label: '> 90 Days Overdue',
        amount: agingRows.filter(row => (row.agingDays ?? 0) > 90)
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        style: 'critical-overdue'
      }
    ];
  }

  get reportCashFlow(): { clientCollections: number; subcontractorPayables: number; netMargin: number } {
    const clientCollections = this.invoiceRows
      .filter(row => row.type === 'Client Invoice' && row.status === 'Delayed')
      .reduce((sum, row) => sum + row.netAmountValue, 0);
    const subcontractorPayables = this.invoiceRows
      .filter(row => row.type === 'Subcontractor' && row.status !== 'Paid')
      .reduce((sum, row) => sum + row.netAmountValue, 0);
    return {
      clientCollections,
      subcontractorPayables,
      netMargin: clientCollections - subcontractorPayables
    };
  }

  getReportRowValues(row: InvoiceRow, index: number): string[] {
    const lineNumber = String(index + 1);
    switch (this.activeReportTab) {
      case 'Aging Analysis':
        return [
          lineNumber, row.id, row.client, row.submittedDate, row.dueDate,
          `${row.agingDays ?? 0} days`, row.netAmount
        ];
      case 'Client Invoices':
        return [
          lineNumber, row.id, row.project, row.client, row.gross,
          `-${this.formatCurrency(Math.round(row.grossValue * this.advanceRecoveryRate / 100))}`,
          `-${this.formatCurrency(Math.round(row.grossValue * this.retentionRate / 100))}`,
          row.netAmount, row.status
        ];
      case 'Subcontractors':
        return [
          lineNumber, row.id, row.project, row.client, row.gross,
          `-${this.formatCurrency(row.penalties ?? 0)}`, row.netAmount, row.status
        ];
      default:
        return [
          lineNumber, row.id, row.project, row.client,
          row.type === 'Client Invoice' ? 'Client' : 'Subcontractor',
          row.gross, row.deductions, row.vat ?? '', row.netAmount, row.status
        ];
    }
  }

  getReportCellClass(cellIndex: number): string {
    if (cellIndex === 1) return 'report-invoice-id';
    if (this.activeReportTab === 'Status Summary') {
      if (cellIndex === 5 || cellIndex === 8) return 'report-money';
      if (cellIndex === 6) return 'report-deduction';
      if (cellIndex === 7) return 'report-vat';
    }
    if (this.activeReportTab === 'Client Invoices') {
      if (cellIndex === 4 || cellIndex === 7) return 'report-money';
      if (cellIndex === 5) return 'report-deduction';
      if (cellIndex === 6) return 'report-retention';
    }
    if (this.activeReportTab === 'Subcontractors') {
      if (cellIndex === 4 || cellIndex === 6) return 'report-money';
      if (cellIndex === 5) return 'report-deduction';
    }
    if (this.activeReportTab === 'Aging Analysis') {
      if (cellIndex === 5) return 'report-delay';
      if (cellIndex === 6) return 'report-money';
    }
    return '';
  }

  exportInvoiceReport(): void {
    const tableHead = this.reportColumns
      .map(column => `<th>${this.escapeReportCell(column)}</th>`)
      .join('');
    const tableRows = this.reportRows.map((row, index) => {
      const values = this.getReportRowValues(row, index)
        .map(value => `<td>${this.escapeReportCell(value)}</td>`)
        .join('');
      return `<tr>${values}</tr>`;
    }).join('');
    const forecast = this.reportCashFlow;
    const agingSummary = this.reportAgingBuckets
      .map(bucket => `<p>${this.escapeReportCell(bucket.label)}: ${this.formatCurrency(bucket.amount)}</p>`)
      .join('');
    const reportBody = this.activeReportTab === 'Cash Flow Forecast'
      ? `<p>Expected Client Collections: ${this.formatCurrency(forecast.clientCollections)}</p>
         <p>Subcontractor Payables: ${this.formatCurrency(forecast.subcontractorPayables)}</p>
         <p>Forecasted Net Margin: ${this.formatCurrency(forecast.netMargin)}</p>`
      : `${this.activeReportTab === 'Aging Analysis' ? agingSummary : ''}
         <table border="1"><thead><tr>${tableHead}</tr></thead><tbody>${tableRows}</tbody></table>`;
    const report = `<!doctype html><html><head><meta charset="utf-8"></head><body>
      <h2>Al-Mamar Contracting - Progress Invoices &amp; Collections Report</h2>
      <p>Generated Date: ${this.reportGeneratedDate}</p>
      <h3>${this.escapeReportCell(this.reportTitle)}</h3>
      ${reportBody}
      </body></html>`;
    const blob = new Blob([`\uFEFF${report}`], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'progress-invoices-report.xls';
    link.click();
    URL.revokeObjectURL(url);
  }

  printInvoiceReport(): void {
    if (typeof window !== 'undefined') window.print();
  }

  private escapeReportCell(value: string): string {
    return value.replace(/[&<>"']/g, character => {
      switch (character) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&#39;';
      }
    });
  }

  get selectedRoleDisplayName(): string {
    return this.roles.find(role => role.name === this.selectedRole)?.displayName ?? this.selectedRole;
  }

  get selectedRoleDescription(): string {
    return this.roles.find(role => role.name === this.selectedRole)?.description ?? '';
  }

  activeView: 'dashboard' | 'list' | 'reports' = 'dashboard';
  activeChartMonth: string | null = null;
  invoiceSearch = '';
  invoiceTypeFilter: 'All Types' | InvoiceRow['type'] = 'All Types';
  invoiceStatusFilter: 'All Statuses' | 'Draft' | 'Submitted' | 'Under Review' | 'Approved' | 'Paid' | 'Delayed' | 'Rejected' = 'All Statuses';
  invoiceProjectFilter = 'All Projects';
  selectedInvoice: InvoiceRow | null = null;
  selectedInvoiceDocument: InvoiceDocument | null = null;
  editingInvoiceId: string | null = null;
  sortColumn: 'id' | 'submittedDate' | 'netAmountValue' | null = null;
  sortAscending = true;
  noticeSent = false;
  noticeMessage = 'Automated payment reminder sent successfully to (Ministry of Transportation) for invoice (IPC-CLN-009).';
  private noticeTimeout: ReturnType<typeof setTimeout> | null = null;
  private invoicePersistenceTimeout: ReturnType<typeof setTimeout> | null = null;
  private invoiceSubscription?: Subscription;
  invoiceLoading = false;
  invoiceSaving = false;
  invoicePersistenceFailed = false;
  invoiceLoadFailed = false;
  invoicePersistenceMessage = '';
  createWizardOpen = false;
  wizardStep = 1;
  wizardError = '';
  invoiceType: 'Client Invoice (Submitted to Owner)' | 'Subcontractor Invoice (Received)' =
    'Client Invoice (Submitted to Owner)';
  selectedProject = 'PRJ-101 - Al-Mamar Premium Residential Towers';
  invoiceNumber = 'IPC-CLN-674';
  clientName = 'بصمات العقارية';
  invoicePeriod = 'أغسطس ٢٠٢٦';
  submissionDate = '2026-04-11';
  paymentTerms = 30;
  advanceRecoveryRate = 10;
  retentionRate = 5;
  penalties = 0;
  vatRate = 15;
  boqLines: BoqLine[] = [
    {
      description: 'هيكل الخرسانة والأسقف العلوية',
      unit: 'متر مكعب',
      price: 1200,
      previousQuantity: 1000,
      currentQuantity: 500
    }
  ];

  private readonly invoicesService = inject(InvoicesService);
  private readonly appPreferencesService = inject(AppPreferencesService);
  private readonly router = inject(Router);

  readonly invoiceRows: InvoiceRow[] = [];

  private readonly seedInvoiceRows: InvoiceRow[] = [
    {
      id: 'IPC-CLN-001',
      reportMonth: 'Aug',
      type: 'Client Invoice',
      projectCode: 'PRJ-101',
      project: 'AI-Mamar Premium Residential Towers',
      client: 'Basmat Real Estate',
      period: 'August 2026',
      submittedDate: '2026-08-01',
      gross: 'SAR 5,200,000',
      grossValue: 5_200_000,
      deductions: '-SAR 1,443,000',
      vat: '+SAR 663,000 VAT',
      netAmount: 'SAR 3,757,000',
      netAmountValue: 3_757_000,
      dueDate: '2026-08-31',
      status: 'Draft',
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 5_200_000,
        advanceRecovery: 520_000,
        retention: 260_000,
        vatRate: 15,
        boq: [{
          itemNumber: '4.01',
          description: 'MEP HVAC Rough-Ins & Piping Installation',
          unit: 'قطعة',
          price: 520,
          previousQuantity: 0,
          currentQuantity: 10_000,
          cumulativeQuantity: 10_000,
          currentAmount: 5_200_000
        }],
        documents: [],
        auditTrail: [{
          title: 'Created draft progress invoice & BOQ quantities',
          user: 'User: م. فهد العتيبي (Site Engineer)',
          date: '2026-08-01'
        }]
      }
    },
    {
      id: 'SUB-INV-2026-022',
      reportMonth: 'Jul',
      type: 'Subcontractor',
      projectCode: 'PRJ-102',
      project: 'Riyadh Ring Road Storm Drainage - Zone B',
      client: 'Al-Rashed Hydraulic Solutions',
      period: 'July 2026',
      submittedDate: '2026-07-28',
      gross: 'SAR 950,000',
      grossValue: 950_000,
      deductions: '-SAR 157,500',
      vat: '+SAR 119,625 VAT',
      netAmount: 'SAR 792,500',
      netAmountValue: 792_500,
      dueDate: '2026-08-28',
      status: 'Under Review',
      penalties: 10_000,
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 950_000,
        advanceRecovery: 95_000,
        retention: 47_500,
        penalties: 10_000,
        vatRate: 15,
        boq: [{
          itemNumber: 'S-2.1',
          description: 'Dewatering Pumps & Pressure Valve Testing',
          unit: 'مجموعة',
          price: 95_000,
          previousQuantity: 0,
          currentQuantity: 10,
          cumulativeQuantity: 10,
          currentAmount: 950_000
        }],
        documents: [],
        auditTrail: [{
          title: 'New subcontractor invoice registered under review',
          user: 'User: مهندس الجودة والسلامة (Site Engineer)',
          date: '2026-07-28'
        }]
      }
    },
    {
      id: 'SUB-INV-2026-014',
      reportMonth: 'Jun',
      type: 'Subcontractor',
      projectCode: 'PRJ-101',
      project: 'AI-Mamar Premium Residential Towers',
      client: 'Asas Shoring & Excavation Co.',
      period: 'June 2026',
      submittedDate: '2026-07-05',
      gross: 'SAR 1,800,000',
      grossValue: 1_800_000,
      deductions: '-SAR 295,000',
      vat: '+SAR 229,500 VAT',
      netAmount: 'SAR 1,505,000',
      netAmountValue: 1_505_000,
      dueDate: '2026-08-20',
      approvalDate: '2026-07-20',
      status: 'Approved',
      penalties: 0,
      agingDays: 0,
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 1_800_000,
        advanceRecovery: 180_000,
        retention: 90_000,
        vatRate: 15,
        boq: [{
          itemNumber: 'S-1.1',
          description: 'Concrete Piles & Shoring Wall Works',
          unit: 'متر طولي',
          price: 1_200,
          previousQuantity: 0,
          currentQuantity: 1_500,
          cumulativeQuantity: 1_500,
          currentAmount: 1_800_000
        }],
        documents: [],
        auditTrail: [
          {
            title: 'Received subcontractor invoice & started technical review',
            user: 'User: إدارة المشتريات - أ. ناصر الدوسري (Procurement)',
            date: '2026-07-05'
          },
          {
            title: 'Approved quantities & deductions by PM',
            user: 'User: م. فهد العتيبي (Project Manager)',
            date: '2026-07-20'
          }
        ]
      }
    },
    {
      id: 'IPC-CLN-004',
      reportMonth: 'Jul',
      type: 'Client Invoice',
      projectCode: 'PRJ-101',
      project: 'AI-Mamar Premium Residential Towers',
      client: 'Basmat Real Estate',
      period: 'June - July 2026',
      submittedDate: '2026-07-01',
      gross: 'SAR 4,500,000',
      grossValue: 4_500_000,
      deductions: '-SAR 1,248,750',
      vat: '+SAR 573,750 VAT',
      netAmount: 'SAR 3,251,250',
      netAmountValue: 3_251_250,
      dueDate: '2026-08-15',
      approvalDate: '2026-07-15',
      status: 'Approved',
      penalties: 0,
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 12_500_000,
        advanceRecovery: 450_000,
        retention: 225_000,
        vatRate: 15,
        boq: [
          {
            itemNumber: '1.01',
            description: 'Concrete Podium Structural Columns & Slabs',
            unit: 'متر مكعب',
            price: 1_200,
            previousQuantity: 2_500,
            currentQuantity: 1_500,
            cumulativeQuantity: 4_000,
            currentAmount: 1_800_000
          },
          {
            itemNumber: '2.03',
            description: 'Glazed Curtain Wall Facade Panels Installation',
            unit: 'متر مربع',
            price: 900,
            previousQuantity: 1_000,
            currentQuantity: 3_000,
            cumulativeQuantity: 4_000,
            currentAmount: 2_700_000
          }
        ],
        documents: [],
        auditTrail: [
          {
            title: 'Created draft progress invoice & BOQ quantities',
            user: 'User: م. فهد العتيبي (Site Engineer)',
            date: '2026-07-01T09:30:00'
          },
          {
            title: 'Submitted invoice to consultant and client',
            user: 'User: م. فهد العتيبي (Project Manager)',
            date: '2026-07-03T14:15:00'
          },
          {
            title: 'Approved invoice & issued payment certificate',
            user: 'User: إدارة المالية - أ. صالح الغامدي (Finance Team)',
            date: '2026-07-15T11:00:00'
          }
        ]
      }
    },
    {
      id: 'IPC-CLN-009',
      reportMonth: 'Jun',
      type: 'Client Invoice',
      projectCode: 'PRJ-102',
      project: 'Riyadh Ring Road Storm Drainage - Zone B',
      client: 'Ministry of Transportation',
      period: 'May - June 2026',
      submittedDate: '2026-06-10',
      gross: 'SAR 6,800,000',
      grossValue: 6_800_000,
      deductions: '-SAR 1,070,000',
      vat: '+SAR 859,500 VAT',
      netAmount: 'SAR 5,730,000',
      netAmountValue: 5_730_000,
      dueDate: '2026-07-25',
      approvalDate: '2026-06-25',
      status: 'Delayed',
      hasWarning: true,
      agingDays: 10,
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 82_100_000,
        advanceRecovery: 680_000,
        retention: 340_000,
        penalties: 50_000,
        vatRate: 15,
        boq: [{
          itemNumber: '3.01',
          description: 'Major Trench Excavation & Precast Culverts',
          unit: 'متر طولي',
          price: 3_400,
          previousQuantity: 1_500,
          currentQuantity: 2_000,
          cumulativeQuantity: 3_500,
          currentAmount: 6_800_000
        }],
        documents: [],
        auditTrail: [
          {
            title: 'Submitted IPC 09 to MOT Finance',
            user: 'User: م. طارق الحجيل (Project Manager)',
            date: '2026-06-10'
          },
          {
            title: 'Approved by MOT Consultant',
            user: 'User: الاستشاري المشرف (Finance Team)',
            date: '2026-06-25'
          },
          {
            title: 'Overdue payment trigger - Auto flagged as Delayed',
            user: 'User: النظام الآلي للتحصيل (Admin)',
            date: '2026-07-26'
          }
        ]
      }
    },
    {
      id: 'IPC-CLN-002',
      reportMonth: 'Apr',
      type: 'Client Invoice',
      projectCode: 'PRJ-101',
      project: 'AI-Mamar Premium Residential Towers',
      client: 'Basmat Real Estate',
      period: 'April - May 2026',
      submittedDate: '2026-05-10',
      gross: 'SAR 3,500,000',
      grossValue: 3_500_000,
      deductions: '-SAR 971,250',
      vat: '+SAR 446,250 VAT',
      netAmount: 'SAR 2,528,750',
      netAmountValue: 2_528_750,
      dueDate: '2026-06-25',
      approvalDate: '2026-05-25',
      status: 'Paid',
      paidDate: '2026-06-20',
      paymentTermsDays: 30,
      details: {
        cumulativeGross: 8_000_000,
        advanceRecovery: 350_000,
        retention: 175_000,
        vatRate: 15,
        boq: [{
          itemNumber: '1.01',
          description: 'Concrete Podium Structural Columns & Slabs',
          unit: 'متر مكعب',
          price: 1_200,
          previousQuantity: 0,
          currentQuantity: 2_500,
          cumulativeQuantity: 2_500,
          currentAmount: 3_000_000
        }],
        documents: [],
        auditTrail: [
          {
            title: 'Approved by Client',
            user: 'User: م. فهد العتيبي (Project Manager)',
            date: '2026-05-25'
          },
          {
            title: 'Payment received in NCB Bank account - Status set to Paid',
            user: 'User: أ. صالح الغامدي - المالية (Finance Team)',
            date: '2026-06-20'
          }
        ]
      }
    }
  ];

  readonly projects = [
    'PRJ-101 - Al-Mamar Premium Residential Towers',
    'PRJ-102 - Riyadh Ring Road Storm Drainage - Zone B',
    'PRJ-103 - Diriyah Heritage Hotel Precast Facades',
    'PRJ-104 - Al-Mamar Precast Factory Expansion - Line 4',
    'PRJ-105 - Dammam Industrial Port Logistics Depot'
  ];

  readonly invoiceStatuses = [
    'Draft',
    'Submitted',
    'Under Review',
    'Approved',
    'Paid',
    'Delayed',
    'Rejected'
  ] as const;

  get filteredInvoiceRows(): InvoiceRow[] {
    const query = this.invoiceSearch.trim().toLocaleLowerCase();
    const filteredRows = this.invoiceRows.filter(row => {
      const matchesSearch = !query || [
        row.id, row.project, row.client, row.period, row.type, row.status
      ].some(value => value.toLocaleLowerCase().includes(query));
      const matchesType = this.invoiceTypeFilter === 'All Types' || row.type === this.invoiceTypeFilter;
      const matchesStatus = this.invoiceStatusFilter === 'All Statuses' || row.status === this.invoiceStatusFilter;
      const selectedProjectCode = this.invoiceProjectFilter === 'All Projects'
        ? null
        : this.invoiceProjectFilter.split(' - ')[0];
      const matchesProject = selectedProjectCode === null || row.projectCode === selectedProjectCode;
      return matchesSearch && matchesType && matchesStatus && matchesProject;
    });
    if (!this.sortColumn) return filteredRows;
    return [...filteredRows].sort((a, b) => {
      const first = a[this.sortColumn!];
      const second = b[this.sortColumn!];
      const comparison = typeof first === 'number' && typeof second === 'number'
        ? first - second
        : String(first).localeCompare(String(second));
      return this.sortAscending ? comparison : -comparison;
    });
  }

  get summaryCards(): SummaryCard[] {
    const total = (rows: InvoiceRow[], field: 'grossValue' | 'netAmountValue') =>
      rows.reduce((sum, row) => sum + row[field], 0);
    const approved = this.invoiceRows.filter(row => row.status === 'Approved');
    const paid = this.invoiceRows.filter(row => row.status === 'Paid');
    const delayed = this.invoiceRows.filter(row => row.status === 'Delayed');

    return [
      {
        label: 'TOTAL INVOICED VALUE',
        amount: this.formatCurrency(total(this.invoiceRows, 'grossValue')),
        helperText: `${this.invoiceRows.length} Active Invoices`,
        accent: 'neutral',
        icon: 'attach_money',
        helperIcon: 'trending_up'
      },
      {
        label: 'APPROVED PENDING COLLECTION',
        amount: this.formatCurrency(total(approved, 'netAmountValue')),
        helperText: 'Ready for Payment',
        accent: 'success',
        icon: 'check_circle'
      },
      {
        label: 'TOTAL NET CASH COLLECTED',
        amount: this.formatCurrency(total(paid, 'netAmountValue')),
        helperText: 'Deposited in Bank Accounts',
        accent: 'success',
        icon: 'attach_money'
      },
      {
        label: 'OVERDUE DELAYED INVOICES',
        amount: this.formatCurrency(total(delayed, 'netAmountValue')),
        helperText: `Alert: ${delayed.length} overdue invoices`,
        accent: 'danger',
        icon: 'schedule',
        helperIcon: 'gpp_maybe'
      }
    ];
  }

  get grossCurrentWork(): number {
    return this.boqLines.reduce(
      (total, line) => total + Math.max(0, line.currentQuantity) * Math.max(0, line.price),
      0
    );
  }

  get advanceRecovery(): number {
    return this.grossCurrentWork * this.advanceRecoveryRate / 100;
  }

  get retention(): number {
    return this.grossCurrentWork * this.retentionRate / 100;
  }

  get vatAmount(): number {
    return Math.max(0, this.grossCurrentWork - this.advanceRecovery - this.retention) * this.vatRate / 100;
  }

  get netAmountDue(): number {
    return this.grossCurrentWork - this.advanceRecovery - this.retention - this.penalties + this.vatAmount;
  }

  get paymentDueDate(): string {
    if (!this.submissionDate) return '';
    const due = new Date(`${this.submissionDate}T00:00:00`);
    due.setDate(due.getDate() + Number(this.paymentTerms));
    return this.formatDateInput(due);
  }

  get formattedInvoiceType(): 'Client Invoice' | 'Subcontractor' {
    return this.invoiceType.startsWith('Client') ? 'Client Invoice' : 'Subcontractor';
  }

  get reviewDate(): string {
    return this.submissionDate ? this.formatDisplayDate(this.submissionDate) : '';
  }

  get dashboardReminderInvoice(): InvoiceRow | undefined {
    return this.invoiceRows.find(row => row.status === 'Delayed' || row.hasWarning === true);
  }

  canSendAutomatedNotice(): boolean {
    const invoice = this.dashboardReminderInvoice;
    return !!invoice && this.canSendInvoiceReminder(invoice);
  }

  sendAutomatedNotice(): void {
    const invoice = this.dashboardReminderInvoice;
    if (!invoice || !this.canSendInvoiceReminder(invoice)) return;
    this.sendInvoiceReminder(invoice);
  }

  dismissNotice(): void {
    this.noticeSent = false;
    if (this.noticeTimeout) {
      clearTimeout(this.noticeTimeout);
      this.noticeTimeout = null;
    }
  }

  openCreateWizard(): void {
    this.resetWizard();
    this.createWizardOpen = true;
  }

  openEditWizard(row: InvoiceRow): void {
    if (!this.canEditInvoice(row)) return;
    this.resetWizard();
    this.editingInvoiceId = row.id;
    this.invoiceType = row.type === 'Client Invoice'
      ? 'Client Invoice (Submitted to Owner)'
      : 'Subcontractor Invoice (Received)';
    this.selectedProject = this.projects.find(project => project.startsWith(`${row.projectCode} - `))
      ?? this.projects[0];
    this.invoiceNumber = row.id;
    this.clientName = row.client;
    this.invoicePeriod = row.period;
    this.submissionDate = row.submittedDate;
    this.boqLines = row.details?.boq.length
      ? row.details.boq.map(line => ({
          description: line.description,
          unit: line.unit,
          price: line.price,
          previousQuantity: line.previousQuantity,
          currentQuantity: line.currentQuantity
        }))
      : [{
          description: row.project,
          unit: 'Unit',
          price: row.grossValue,
          previousQuantity: 0,
          currentQuantity: 1
        }];
    const gross = row.grossValue || 0;
    const deductions = Number(row.deductions.replace(/[^\d]/g, ''));
    const vat = Number((row.vat ?? '').replace(/[^\d]/g, ''));
    this.penalties = row.penalties ?? 0;
    const advanceRecovery = row.details?.advanceRecovery
      ?? Math.max(0, deductions - this.penalties - (row.details?.retention ?? 0));
    const retention = row.details?.retention ?? 0;
    this.advanceRecoveryRate = gross ? advanceRecovery / gross * 100 : 0;
    this.retentionRate = gross ? retention / gross * 100 : 0;
    this.vatRate = vat / Math.max(1, gross - advanceRecovery - retention) * 100;
    const submitted = new Date(`${row.submittedDate}T00:00:00`);
    const due = new Date(`${row.dueDate}T00:00:00`);
    this.paymentTerms = Math.max(0, Math.round((due.getTime() - submitted.getTime()) / 86_400_000));
    this.createWizardOpen = true;
  }

  closeCreateWizard(): void {
    this.createWizardOpen = false;
  }

  resetWizard(): void {
    this.editingInvoiceId = null;
    this.wizardStep = 1;
    this.invoiceType = 'Client Invoice (Submitted to Owner)';
    this.selectedProject = 'PRJ-101 - Al-Mamar Premium Residential Towers';
    this.invoiceNumber = this.invoicesService.getNextInvoiceNumber();
    this.clientName = 'بصمات العقارية';
    this.invoicePeriod = 'أغسطس ٢٠٢٦';
    this.submissionDate = '2026-04-11';
    this.paymentTerms = 30;
    this.advanceRecoveryRate = 10;
    this.retentionRate = 5;
    this.penalties = 0;
    this.vatRate = 15;
    this.boqLines = [{
      description: 'هيكل الخرسانة والأسقف العلوية',
      unit: 'متر مكعب',
      price: 1200,
      previousQuantity: 1000,
      currentQuantity: 500
    }];
  }

  nextWizardStep(): void {
    this.wizardError = '';
    if (this.wizardStep === 1 && (!this.invoiceNumber.trim() || !this.clientName.trim() || !this.invoicePeriod.trim() || !this.submissionDate)) {
      this.wizardError = 'Complete all required contract and invoice details before continuing.';
      return;
    }
    if (this.wizardStep === 1 && this.invoiceRows.some(row =>
      row.id.toLowerCase() === this.invoiceNumber.trim().toLowerCase() && row.id !== this.editingInvoiceId
    )) {
      this.wizardError = 'This invoice number already exists. Enter a unique invoice number.';
      return;
    }
    if (this.wizardStep === 2 && this.boqLines.some(line =>
      !line.description.trim() || !line.unit.trim() ||
      !Number.isFinite(Number(line.price)) || Number(line.price) < 0 ||
      !Number.isFinite(Number(line.previousQuantity)) || Number(line.previousQuantity) < 0 ||
      !Number.isFinite(Number(line.currentQuantity)) || Number(line.currentQuantity) < 0
    )) {
      this.wizardError = 'Complete each BOQ line with a description, unit, price, and valid quantities.';
      return;
    }
    if (this.wizardStep === 3 && (
      this.advanceRecoveryRate < 0 || this.advanceRecoveryRate > 100 ||
      this.retentionRate < 0 || this.retentionRate > 100 ||
      this.vatRate < 0 || this.vatRate > 100 || this.penalties < 0
    )) {
      this.wizardError = 'Rates must be between 0 and 100. Penalties cannot be negative.';
      return;
    }
    if (this.wizardStep < 4) this.wizardStep += 1;
  }

  previousWizardStep(): void {
    if (this.wizardStep > 1) this.wizardStep -= 1;
  }

  goToWizardStep(step: number): void {
    if (step < this.wizardStep) {
      this.wizardStep = step;
      this.wizardError = '';
    }
  }

  addBoqLine(): void {
    this.boqLines = [...this.boqLines, {
      description: '',
      unit: '',
      price: 0,
      previousQuantity: 0,
      currentQuantity: 0
    }];
  }

  removeBoqLine(index: number): void {
    if (this.boqLines.length > 1) {
      this.boqLines = this.boqLines.filter((_, lineIndex) => lineIndex !== index);
    }
  }

  getCumulativeQuantity(line: BoqLine): number {
    return Number(line.previousQuantity) + Number(line.currentQuantity);
  }

  getBoqLineAmount(line: BoqLine): number {
    return Math.max(0, Number(line.currentQuantity)) * Math.max(0, Number(line.price));
  }

  saveInvoice(): void {
    if (this.invoiceSaving || this.invoiceLoading) return;
    const id = this.invoiceNumber.trim() || this.invoicesService.getNextInvoiceNumber();
    if (this.invoiceRows.some(row =>
      row.id.toLocaleLowerCase() === id.toLocaleLowerCase() && row.id !== this.editingInvoiceId
    )) {
      this.wizardError = 'This invoice number already exists. Enter a unique invoice number.';
      return;
    }

    const existingIndex = this.editingInvoiceId
      ? this.invoiceRows.findIndex(row => row.id === this.editingInvoiceId)
      : -1;
    if (this.editingInvoiceId && existingIndex < 0) {
      this.wizardError = 'This invoice no longer exists. Close the editor and refresh the invoice list.';
      return;
    }

    const [projectCode, ...projectName] = this.selectedProject.split(' - ');
    const dueDate = this.paymentDueDate;
    const vatText = `+${this.formatCurrency(this.vatAmount)} VAT`;
    const existing = existingIndex >= 0 ? this.invoiceRows[existingIndex] : null;
    const auditTrail = existing?.auditTrail ?? existing?.details?.auditTrail ?? [];
    const row: InvoiceRow = {
      ...existing,
      id,
      reportMonth: this.getMonthAbbreviation(this.submissionDate),
      type: this.formattedInvoiceType,
      projectCode,
      project: projectName.join(' - ') || projectCode,
      client: this.clientName,
      period: this.invoicePeriod,
      submittedDate: this.submissionDate,
      gross: this.formatCurrency(this.grossCurrentWork),
      grossValue: this.grossCurrentWork,
      deductions: `-${this.formatCurrency(this.advanceRecovery + this.retention + this.penalties)}`,
      vat: vatText,
      netAmount: this.formatCurrency(this.netAmountDue),
      netAmountValue: this.netAmountDue,
      dueDate,
      paymentTermsDays: Number(this.paymentTerms),
      status: existing?.status ?? 'Draft',
      penalties: this.penalties,
      auditTrail,
      details: {
        cumulativeGross: this.boqLines.reduce(
          (total, line) => total + this.getCumulativeQuantity(line) * Number(line.price),
          0
        ),
        advanceRecovery: this.advanceRecovery,
        retention: this.retention,
        penalties: this.penalties,
        vatRate: Number(this.vatRate),
        boq: this.boqLines.map((line, index) => ({
          itemNumber: String(index + 1).padStart(2, '0'),
          description: line.description,
          unit: line.unit,
          price: Number(line.price),
          previousQuantity: Number(line.previousQuantity),
          currentQuantity: Number(line.currentQuantity),
          cumulativeQuantity: this.getCumulativeQuantity(line),
          currentAmount: this.getBoqLineAmount(line)
        })),
        documents: [],
        auditTrail
      }
    };

    this.invoiceSaving = true;
    this.invoicesService.saveInvoice(row, existingIndex >= 0).subscribe({
      next: savedInvoice => {
        if (this.selectedInvoice?.id === savedInvoice.id) this.selectedInvoice = savedInvoice;
        this.invoiceSaving = false;
        this.setInvoicePersistenceMessage('Invoice changes saved to PostgreSQL.', false, true);
        this.createWizardOpen = false;
        this.setActiveView('list');
      },
      error: error => {
        this.invoiceSaving = false;
        this.wizardError = this.getInvoiceErrorMessage(error);
        this.setInvoicePersistenceMessage(this.wizardError, true);
      }
    });
  }

  formatCurrency(amount: number): string {
    return `SAR ${Math.round(amount).toLocaleString('en-US')}`;
  }

  private getMonthAbbreviation(date: string): string {
    if (!date) return 'Apr';
    return new Date(`${date}T00:00:00`).toLocaleString('en-US', { month: 'short' });
  }

  private formatDateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatDisplayDate(date: string): string {
    const parsedDate = new Date(`${date}T00:00:00`);
    return parsedDate.toLocaleDateString('en-GB');
  }

  get monthlyBars(): MonthlyBar[] {
    const months = ['Apr', 'May', 'Jun', 'Jul', 'Aug'];
    return months.map(month => {
      const monthInvoices = this.invoiceRows.filter(row => row.reportMonth === month);
      return {
        month,
        cash: monthInvoices
          .filter(row => row.status === 'Paid')
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        invoices: monthInvoices
          .filter(row => row.type === 'Client Invoice')
          .reduce((sum, row) => sum + row.netAmountValue, 0),
        subcontractors: monthInvoices
          .filter(row => row.type === 'Subcontractor')
          .reduce((sum, row) => sum + row.netAmountValue, 0)
      };
    });
  }

  get statusBreakdown(): Array<{
    label: InvoiceRow['status'];
    count: number;
    value: number;
    offset: number;
    color: string;
  }> {
    const statuses: Array<{ label: InvoiceRow['status']; color: string }> = [
      { label: 'Approved', color: '#0ca58e' },
      { label: 'Delayed', color: '#ed174c' },
      { label: 'Draft', color: '#64748b' },
      { label: 'Paid', color: '#059669' },
      { label: 'Under Review', color: '#a34df0' }
    ];
    let offset = 0;

    return statuses.map(status => {
      const count = this.invoiceRows.filter(row => row.status === status.label).length;
      const value = this.invoiceRows.length ? count / this.invoiceRows.length * 100 : 0;
      const segment = { ...status, count, value, offset };
      offset += value;
      return segment;
    });
  }

  getStatusClass(status: InvoiceRow['status']): string {
    switch (status) {
      case 'Draft':
        return 'draft';
      case 'Submitted':
        return 'submitted';
      case 'Under Review':
        return 'under-review';
      case 'Approved':
        return 'approved';
      case 'Paid':
        return 'paid';
      case 'Delayed':
        return 'delayed';
      case 'Rejected':
        return 'rejected';
      default:
        return '';
    }
  }

  getTypeClass(type: InvoiceRow['type']): string {
    return type === 'Client Invoice' ? 'client' : 'subcontractor';
  }

  getDeductionClass(deductions: string): string {
    return deductions.startsWith('+') ? 'positive-deduction' : 'negative-deduction';
  }

  viewInvoice(row: InvoiceRow): void {
    this.selectedInvoice = row;
  }

  openInvoiceDocument(invoice: InvoiceRow, document: InvoiceDocument): void {
    this.selectedInvoice = invoice;
    this.selectedInvoiceDocument = document;
  }

  closeInvoiceDocument(): void {
    this.selectedInvoiceDocument = null;
  }

  closeInvoiceDetails(): void {
    this.closeInvoiceDocument();
    this.selectedInvoice = null;
  }

  printInvoiceDocument(): void {
    if (typeof window !== 'undefined') window.print();
  }

  formatDocumentAmount(amount: number): string {
    return `SAR ${Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  formatJournalAmount(amount: number): string {
    return amount === 0 ? '0.00' : this.formatDocumentAmount(amount);
  }

  formatInvoiceDate(date: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : date;
  }

  formatDocumentDate(date: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : date;
  }

  getInvoiceApprovalLabel(invoice: InvoiceRow): string {
    switch (invoice.status) {
      case 'Draft':
        return 'مسودة';
      case 'Submitted':
      case 'Under Review':
        return 'قيد المراجعة';
      case 'Approved':
        return 'معتمد';
      case 'Paid':
        return 'تم السداد';
      case 'Delayed':
        return 'متأخر';
      case 'Rejected':
        return 'مرفوض';
    }
  }

  getInvoiceAuditTrail(invoice: InvoiceRow): InvoiceAuditEntry[] {
    return invoice.auditTrail ?? invoice.details?.auditTrail ?? [];
  }

  getInvoiceCollectionStatus(invoice: InvoiceRow): string {
    return invoice.status === 'Paid' ? 'Paid' : 'Unpaid';
  }

  getInvoiceVatRate(invoice: InvoiceRow): number {
    return invoice.details?.vatRate ?? 15;
  }

  getInvoiceVatValue(invoice: InvoiceRow): number {
    return Number((invoice.vat ?? '').replace(/[^\d.-]/g, '')) || 0;
  }

  getInvoiceVatDisplay(invoice: InvoiceRow): string {
    return invoice.vat?.replace(/ VAT$/, '') ?? '';
  }

  canEditInvoice(row: InvoiceRow): boolean {
    switch (this.selectedRole) {
      case 'Admin':
        return true;
      case 'Finance Team':
        return row.status !== 'Paid' && row.status !== 'Rejected';
      case 'Site Engineer':
        return row.status === 'Draft';
      case 'Procurement':
        return row.type === 'Subcontractor' && row.status === 'Draft';
      case 'Project Manager':
        return row.status === 'Draft' || row.status === 'Under Review';
      default:
        return false;
    }
  }

  canSendInvoiceReminder(row: InvoiceRow): boolean {
    return (row.hasWarning === true || row.status === 'Delayed') &&
      ['Project Manager', 'Finance Team', 'Procurement', 'Admin'].includes(this.selectedRole);
  }

  canShowDetailsReminder(row: InvoiceRow): boolean {
    return row.status !== 'Paid' && row.status !== 'Rejected' &&
      ['Site Engineer', 'Project Manager', 'Finance Team', 'Procurement', 'Admin']
      .includes(this.selectedRole);
  }

  canShowApprovalRestriction(row: InvoiceRow): boolean {
    if (!['Submitted', 'Under Review'].includes(row.status)) return false;
    return this.selectedRole === 'Site Engineer' ||
      (this.selectedRole === 'Procurement' && row.type === 'Subcontractor');
  }

  canShowDepositRestriction(row: InvoiceRow): boolean {
    return row.status === 'Approved' &&
      ['Project Manager', 'Site Engineer', 'Procurement'].includes(this.selectedRole);
  }

  canSubmitInvoiceForApproval(row: InvoiceRow): boolean {
    if (row.status !== 'Draft') return false;
    if (this.selectedRole === 'Procurement') return row.type === 'Subcontractor';
    return ['Site Engineer', 'Project Manager', 'Finance Team', 'Admin', 'Procurement']
      .includes(this.selectedRole);
  }

  canReviewSubmittedInvoice(row: InvoiceRow): boolean {
    if (!['Submitted', 'Under Review'].includes(row.status)) return false;
    return ['Project Manager', 'Finance Team', 'Admin'].includes(this.selectedRole);
  }

  canRejectSubmittedInvoice(row: InvoiceRow): boolean {
    if (!['Submitted', 'Under Review'].includes(row.status)) return false;
    return this.canReviewSubmittedInvoice(row) ||
      (this.selectedRole === 'Procurement' && row.type === 'Subcontractor');
  }

  canMarkInvoicePaid(row: InvoiceRow): boolean {
    return row.status === 'Approved' && ['Finance Team', 'Admin'].includes(this.selectedRole);
  }

  canEscalateDelayedInvoice(row: InvoiceRow): boolean {
    return row.status === 'Delayed' &&
      ['Project Manager', 'Finance Team', 'Procurement', 'Admin'].includes(this.selectedRole);
  }

  hasInvoiceFooterActions(row: InvoiceRow): boolean {
    return this.canSubmitInvoiceForApproval(row) ||
      this.canReviewSubmittedInvoice(row) ||
      this.canRejectSubmittedInvoice(row) ||
      this.canMarkInvoicePaid(row) ||
      this.canEscalateDelayedInvoice(row);
  }

  private transitionInvoice(row: InvoiceRow, status: InvoiceStatus): void {
    this.invoicesService.transitionInvoice(row, status).subscribe({
      next: savedInvoice => {
        this.setInvoicePersistenceMessage(`Invoice ${savedInvoice.id} saved as ${savedInvoice.status}.`, false, true);
      },
      error: error => {
        this.setInvoicePersistenceMessage(this.getInvoiceErrorMessage(error), true);
      }
    });
  }

  submitInvoiceForApproval(row: InvoiceRow): void {
    if (!this.canSubmitInvoiceForApproval(row)) return;
    this.transitionInvoice(row, 'Submitted');
  }

  approveSubmittedInvoice(row: InvoiceRow): void {
    if (!this.canReviewSubmittedInvoice(row)) return;

    this.transitionInvoice(row, 'Approved');
  }

  rejectSubmittedInvoice(row: InvoiceRow): void {
    if (!this.canRejectSubmittedInvoice(row)) return;

    this.transitionInvoice(row, 'Rejected');
  }

  markInvoicePaid(row: InvoiceRow): void {
    if (!this.canMarkInvoicePaid(row)) return;

    this.transitionInvoice(row, 'Paid');
  }

  escalateDelayedInvoice(row: InvoiceRow): void {
    if (!this.canEscalateDelayedInvoice(row)) return;

    this.recordInvoiceActivity(
      row,
      'Escalated delayed invoice for collection follow-up',
      `Invoice ${row.id} was escalated for collection follow-up.`
    );
  }

  private recordInvoiceActivity(row: InvoiceRow, title: string, successMessage?: string): void {
    this.invoicesService.recordActivity(row, title).subscribe({
      next: () => {
        this.setInvoicePersistenceMessage('Invoice activity saved to PostgreSQL.', false, true);
        if (successMessage) this.showInvoiceNotice(successMessage);
      },
      error: error => {
        this.setInvoicePersistenceMessage(this.getInvoiceErrorMessage(error), true);
      }
    });
  }

  private showInvoiceNotice(message: string): void {
    this.noticeSent = true;
    this.noticeMessage = message;
    if (this.noticeTimeout) clearTimeout(this.noticeTimeout);
    this.noticeTimeout = setTimeout(() => {
      this.noticeSent = false;
      this.noticeTimeout = null;
    }, 5000);
  }

  private getInvoiceErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.error?.message ?? `Invoice data could not be saved (HTTP ${error.status}).`;
    }
    return 'Invoice data could not be saved. Check the server connection and retry.';
  }

  private setInvoicePersistenceMessage(message: string, failed = false, autoDismiss = false): void {
    if (this.invoicePersistenceTimeout) {
      clearTimeout(this.invoicePersistenceTimeout);
      this.invoicePersistenceTimeout = null;
    }

    this.invoicePersistenceFailed = failed;
    this.invoicePersistenceMessage = message;

    if (autoDismiss && message) {
      this.invoicePersistenceTimeout = setTimeout(() => {
        this.invoicePersistenceMessage = '';
        this.invoicePersistenceTimeout = null;
      }, 5000);
    }
  }

  canDeleteInvoices(): boolean {
    return this.selectedRole === 'Admin';
  }

  deleteInvoice(row: InvoiceRow): void {
    if (!this.canDeleteInvoices()) return;
    if (!window.confirm(`Delete invoice ${row.id}? This action cannot be undone.`)) return;

    this.invoicesService.deleteInvoice(row.id).subscribe({
      next: () => {
        if (this.selectedInvoice?.id === row.id) this.closeInvoiceDetails();
        this.setInvoicePersistenceMessage(`Invoice ${row.id} deleted from PostgreSQL.`, false, true);
      },
      error: error => {
        this.setInvoicePersistenceMessage(this.getInvoiceErrorMessage(error), true);
      }
    });
  }

  sendInvoiceReminder(row: InvoiceRow, fromDetails = false): void {
    if (fromDetails ? !this.canShowDetailsReminder(row) : !this.canSendInvoiceReminder(row)) return;
    this.recordInvoiceActivity(
      row,
      'Sent payment reminder',
      `Automated payment reminder sent successfully to (${row.client}) for invoice (${row.id}).`
    );
  }

  exportInvoicesCsv(): void {
    const headers = [
      'Invoice Number', 'Type', 'Project', 'Client', 'Period', 'Submitted Date',
      'Current Gross', 'Deductions', 'VAT', 'Net Amount', 'Due Date', 'Status'
    ];
    const csvRows = this.filteredInvoiceRows.map(row => [
      row.id, row.type, row.project, row.client, row.period, row.submittedDate,
      row.gross, row.deductions, row.vat ?? '', row.netAmount, row.dueDate, row.status
    ]);
    const csv = [headers, ...csvRows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  sortInvoicesBy(column: 'id' | 'submittedDate' | 'netAmountValue'): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
  }

  getMonthlyTooltip(month: MonthlyBar): string {
    return [
      `${month.month} 2026`,
      `Cash collected: SAR ${month.cash.toLocaleString('en-US')}`,
      `Client invoices: SAR ${month.invoices.toLocaleString('en-US')}`,
      `Subcontractor invoices: SAR ${month.subcontractors.toLocaleString('en-US')}`
    ].join(' | ');
  }

  getDonutDash(value: number): string {
    const circumference = 2 * Math.PI * 78;
    const segmentLength = circumference * value / 100;
    const gap = Math.min(3, segmentLength);
    return `${Math.max(0, segmentLength - gap)} ${circumference}`;
  }

  getDonutOffset(offset: number): number {
    return -(2 * Math.PI * 78 * offset / 100);
  }
}
