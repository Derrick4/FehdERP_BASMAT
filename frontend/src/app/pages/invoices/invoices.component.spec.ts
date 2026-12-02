import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { InvoiceRow, InvoiceStatus } from '../../core/models/invoice.model';
import { InvoicesService } from '../../core/services/invoices.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { InvoicesComponent } from './invoices.component';

class InvoicesServiceMock {
  private invoices: InvoiceRow[] = [];
  private readonly invoicesSubject = new BehaviorSubject<InvoiceRow[]>([]);
  readonly invoices$ = this.invoicesSubject.asObservable();

  load(seedInvoices: InvoiceRow[]): Observable<InvoiceRow[]> {
    this.invoices = seedInvoices.map(invoice => this.withDocuments(invoice));
    this.publish();
    return of(this.invoices);
  }

  getNextInvoiceNumber(): string {
    const ids = this.invoices.map(invoice => Number(invoice.id.split('-').pop()));
    return `IPC-CLN-${Math.max(673, ...ids.filter(Number.isFinite)) + 1}`;
  }

  createDocuments(id: string, type: InvoiceRow['type'], submittedDate: string, status: InvoiceStatus) {
    const year = /^\d{4}/.exec(submittedDate)?.[0] ?? '2026';
    const number = id.split('-').pop() ?? id;
    const draft = status === 'Draft' ? 'DRAFT-' : '';
    const prefix = type === 'Subcontractor' ? 'SUB-' : '';
    return [
      { kind: 'certificate' as const, icon: 'verified_user', title: 'Payment Certificate', reference: `${prefix}CERT-${year}-${draft}${number}` },
      { kind: 'claim' as const, icon: 'description', title: 'Financial Claim', reference: `${prefix}CLM-${year}-${draft}${number}` },
      { kind: 'tax-invoice' as const, icon: 'qr_code_2', title: 'Tax Invoice (Fatoora)', reference: `FAT-${prefix}${status === 'Draft' ? 'DRAFT' : year}-${number}` },
      { kind: 'journal-entry' as const, icon: 'receipt_long', title: 'Accounting Journal Entry', reference: `${prefix}JV-${status === 'Draft' ? 'DRAFT' : year}-${number}` }
    ];
  }

  saveInvoice(invoice: InvoiceRow, isExisting: boolean): Observable<InvoiceRow> {
    const title = isExisting ? 'Updated invoice details' : 'Created invoice draft';
    const saved = this.withDocuments(invoice);
    this.addActivity(saved, title);
    this.upsert(saved);
    return of(saved);
  }

  transitionInvoice(invoice: InvoiceRow, status: InvoiceStatus): Observable<InvoiceRow> {
    const titles: Record<InvoiceStatus, string> = {
      Draft: 'Saved invoice draft',
      Submitted: 'Submitted invoice for approval',
      'Under Review': 'Moved invoice to review',
      Approved: 'Approved & issued payment certificate',
      Paid: 'Marked as paid & bank deposit recorded',
      Delayed: 'Invoice flagged as delayed',
      Rejected: 'Rejected invoice'
    };
    const saved = this.withDocuments({ ...invoice, status });
    this.addActivity(saved, titles[status]);
    Object.assign(invoice, saved);
    this.upsert(invoice);
    return of(invoice);
  }

  deleteInvoice(id: string): Observable<void> {
    this.invoices = this.invoices.filter(invoice => invoice.id !== id);
    this.publish();
    return of(void 0);
  }

  recordActivity(invoice: InvoiceRow, title: string): Observable<InvoiceRow> {
    const saved = this.withDocuments({ ...invoice });
    this.addActivity(saved, title);
    Object.assign(invoice, saved);
    this.upsert(invoice);
    return of(invoice);
  }

  private withDocuments(invoice: InvoiceRow): InvoiceRow {
    const saved = structuredClone(invoice);
    saved.auditTrail ??= saved.details?.auditTrail ?? [];
    if (saved.details) {
      saved.details.documents = this.createDocuments(saved.id, saved.type, saved.submittedDate, saved.status);
      saved.details.auditTrail = saved.auditTrail;
    }
    return saved;
  }

  private addActivity(invoice: InvoiceRow, title: string): void {
    const entry = { title, user: 'User: Test User', date: new Date().toISOString() };
    invoice.auditTrail ??= [];
    invoice.auditTrail.push(entry);
    if (invoice.details) invoice.details.auditTrail = invoice.auditTrail;
  }

  private upsert(invoice: InvoiceRow): void {
    const index = this.invoices.findIndex(item => item.id === invoice.id);
    if (index >= 0) this.invoices[index] = invoice;
    else this.invoices.unshift(invoice);
    this.publish();
  }

  private publish(): void {
    this.invoicesSubject.next([...this.invoices]);
  }
}

describe('InvoicesComponent', () => {
  let component: InvoicesComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InvoicesComponent],
      providers: [
        provideRouter([]),
        { provide: InvoicesService, useClass: InvoicesServiceMock },
        { provide: AppPreferencesService, useValue: { load: () => of({}), save: jasmine.createSpy('save') } }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(InvoicesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('dismisses the successful database-load message after five seconds', fakeAsync(() => {
    component.retryInvoiceLoad();

    expect(component.invoicePersistenceMessage).toBe('Invoice data loaded from PostgreSQL.');
    tick(5000);
    expect(component.invoicePersistenceMessage).toBe('');
  }));

  it('keeps invoice load errors visible until the user retries', fakeAsync(() => {
    spyOn(TestBed.inject(InvoicesService), 'load').and.returnValue(
      throwError(() => new Error('Database unavailable'))
    );

    component.retryInvoiceLoad();
    tick(6000);

    expect(component.invoicePersistenceFailed).toBeTrue();
    expect(component.invoicePersistenceMessage).toContain('could not be saved');
  }));

  it('resets the invoice module to its first page', () => {
    component.activeView = 'reports';
    component.activeReportTab = 'Aging Analysis';
    component.invoiceSearch = 'delayed';
    component.invoiceTypeFilter = 'Subcontractor';
    component.resetToFirstPage();

    expect(component.activeView).toBe('dashboard');
    expect(component.activeReportTab).toBe('Status Summary');
    expect(component.invoiceSearch).toBe('');
    expect(component.invoiceTypeFilter).toBe('All Types');
  });

  it('records an activity and BOQ details when creating an invoice', () => {
    component.selectedRole = 'Site Engineer';
    component.openCreateWizard();
    component.saveInvoice();

    const createdInvoice = component.invoiceRows[0];
    expect(createdInvoice.auditTrail?.[0].title).toBe('Created invoice draft');
    expect(createdInvoice.auditTrail?.[0].user).toBeTruthy();
    expect(Number.isNaN(Date.parse(createdInvoice.auditTrail?.[0].date ?? ''))).toBeFalse();
    expect(createdInvoice.details?.boq.length).toBe(1);
    expect(createdInvoice.details?.boq[0].currentAmount).toBe(createdInvoice.grossValue);
    expect(createdInvoice.details?.auditTrail).toBe(createdInvoice.auditTrail);
  });

  it('preserves invoice history and workflow status when editing', () => {
    const originalInvoice = component.invoiceRows[0];
    const originalHistory = [...component.getInvoiceAuditTrail(originalInvoice)];
    component.openEditWizard(originalInvoice);
    component.saveInvoice();

    const updatedInvoice = component.invoiceRows.find(row => row.id === originalInvoice.id);
    expect(updatedInvoice?.status).toBe(originalInvoice.status);
    expect(updatedInvoice?.details?.documents).toEqual(originalInvoice.details?.documents);
    expect(updatedInvoice?.auditTrail?.slice(0, originalHistory.length)).toEqual(originalHistory);
    expect(updatedInvoice?.auditTrail?.length).toBe(originalHistory.length + 1);
    expect(updatedInvoice?.auditTrail?.at(-1)?.title).toBe('Updated invoice details');
    expect(updatedInvoice?.details?.auditTrail).toBe(updatedInvoice?.auditTrail);
  });

  it('records workflow changes and blocks actions the active role cannot perform', () => {
    const draft = component.invoiceRows.find(row => row.status === 'Draft')!;
    const initialHistoryLength = component.getInvoiceAuditTrail(draft).length;
    component.selectedRole = 'Procurement';
    component.submitInvoiceForApproval(draft);
    expect(draft.status).toBe('Draft');
    expect(component.getInvoiceAuditTrail(draft)).toHaveSize(initialHistoryLength);
    expect(component.canEditInvoice(draft)).toBeFalse();

    component.selectedRole = 'Project Manager';
    component.submitInvoiceForApproval(draft);
    expect(draft.status).toBe('Submitted');
    expect(component.getInvoiceAuditTrail(draft).at(-1)?.title).toBe('Submitted invoice for approval');

    component.selectedRole = 'Project Manager';
    component.approveSubmittedInvoice(draft);
    expect(draft.status).toBe('Approved');
    expect(component.getInvoiceAuditTrail(draft).at(-1)?.title).toBe('Approved & issued payment certificate');

    component.selectedRole = 'Finance Team';
    component.markInvoicePaid(draft);
    expect(draft.status).toBe('Paid');
    expect(component.getInvoiceAuditTrail(draft).at(-1)?.title).toBe('Marked as paid & bank deposit recorded');

    const subcontractorInvoice = component.invoiceRows.find(row =>
      row.type === 'Subcontractor' && row.status === 'Under Review'
    )!;
    component.selectedRole = 'Procurement';
    expect(component.canEditInvoice(subcontractorInvoice)).toBeFalse();
    expect(component.canReviewSubmittedInvoice(subcontractorInvoice)).toBeFalse();
    component.rejectSubmittedInvoice(subcontractorInvoice);
    expect(subcontractorInvoice.status).toBe('Rejected');
    expect(component.getInvoiceAuditTrail(subcontractorInvoice).at(-1)?.title).toBe('Rejected invoice');
  });

  it('records successful reminders but ignores unauthorized reminder requests', () => {
    const delayedInvoice = component.invoiceRows.find(row => row.hasWarning)!;
    const initialHistoryLength = component.getInvoiceAuditTrail(delayedInvoice).length;
    component.selectedRole = 'Site Engineer';
    component.sendInvoiceReminder(delayedInvoice);
    expect(component.getInvoiceAuditTrail(delayedInvoice)).toHaveSize(initialHistoryLength);

    component.selectedRole = 'Project Manager';
    component.sendInvoiceReminder(delayedInvoice);
    expect(component.noticeSent).toBeTrue();
    expect(component.getInvoiceAuditTrail(delayedInvoice).at(-1)?.title).toBe('Sent payment reminder');
    component.dismissNotice();
  });

  it('tracks dashboard reminders and prevents roles without access from sending them', () => {
    const delayedInvoice = component.dashboardReminderInvoice!;
    const initialHistoryLength = component.getInvoiceAuditTrail(delayedInvoice).length;
    component.selectedRole = 'Site Engineer';
    expect(component.canSendAutomatedNotice()).toBeFalse();
    component.sendAutomatedNotice();
    expect(component.getInvoiceAuditTrail(delayedInvoice)).toHaveSize(initialHistoryLength);

    component.selectedRole = 'Finance Team';
    expect(component.canSendAutomatedNotice()).toBeTrue();
    component.sendAutomatedNotice();
    expect(component.noticeSent).toBeTrue();
    expect(component.getInvoiceAuditTrail(delayedInvoice).at(-1)?.title).toBe('Sent payment reminder');
    component.dismissNotice();
  });

  it('formats date-only and timestamp values consistently', () => {
    expect(component.formatInvoiceDate('2026-08-01')).toBe('01-08-2026');
    expect(component.formatInvoiceDate('2026-08-01T12:30:00.000Z')).toBe('01-08-2026');
  });

  it('provides complete invoice details and status-specific Project Manager actions', () => {
    component.selectedRole = 'Project Manager';
    expect(component.invoiceRows.every(row =>
      !!row.details?.boq.length &&
      row.details.documents.length === 4 &&
      component.getInvoiceAuditTrail(row).length > 0
    )).toBeTrue();

    const draft = component.invoiceRows.find(row => row.status === 'Draft')!;
    const underReview = component.invoiceRows.find(row => row.status === 'Under Review')!;
    const approved = component.invoiceRows.find(row => row.status === 'Approved')!;
    const delayed = component.invoiceRows.find(row => row.status === 'Delayed')!;
    const paid = component.invoiceRows.find(row => row.status === 'Paid')!;

    expect(component.canSubmitInvoiceForApproval(draft)).toBeTrue();
    expect(component.canReviewSubmittedInvoice(underReview)).toBeTrue();
    expect(component.canMarkInvoicePaid(approved)).toBeFalse();
    expect(component.canEscalateDelayedInvoice(delayed)).toBeTrue();
    expect(component.canShowDetailsReminder(paid)).toBeFalse();
    expect(paid.paidDate).toBe('2026-06-20');
    expect(delayed.details?.penalties).toBe(50_000);
    expect(delayed.details?.cumulativeGross).toBe(82_100_000);

    component.escalateDelayedInvoice(delayed);
    expect(component.getInvoiceAuditTrail(delayed).at(-1)?.title)
      .toBe('Escalated delayed invoice for collection follow-up');
    component.dismissNotice();

    component.selectedRole = 'Finance Team';
    expect(component.canMarkInvoicePaid(approved)).toBeTrue();
  });
});
