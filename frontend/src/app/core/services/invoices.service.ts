import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  InvoiceDocument,
  InvoiceRow,
  InvoiceStatus,
  InvoiceType
} from '../models/invoice.model';

@Injectable({ providedIn: 'root' })
export class InvoicesService {
  private readonly invoicesSubject = new BehaviorSubject<InvoiceRow[]>([]);
  readonly invoices$ = this.invoicesSubject.asObservable();

  private readonly apiUrl = `${environment.apiUrl}/invoices`;
  private invoices: InvoiceRow[] = [];

  constructor(private readonly http: HttpClient) {}

  load(seedInvoices: InvoiceRow[]): Observable<InvoiceRow[]> {
    return this.http.get<InvoiceRow[]>(this.apiUrl).pipe(
      switchMap(invoices => invoices.length
        ? of(invoices)
        : this.http.post<InvoiceRow[]>(`${this.apiUrl}/initialize`, { invoices: seedInvoices })),
      tap(invoices => {
        this.invoices = invoices;
        this.publish();
      })
    );
  }

  getNextInvoiceNumber(): string {
    const numericIds = this.invoices
      .map(invoice => Number(invoice.id.split('-').pop()))
      .filter(value => Number.isFinite(value));
    return `IPC-CLN-${Math.max(673, ...numericIds) + 1}`;
  }

  createDocuments(
    id: string,
    type: InvoiceType,
    submittedDate: string,
    status: InvoiceStatus
  ): InvoiceDocument[] {
    const reference = id.trim().replace(/[^a-z0-9-]/gi, '-').toUpperCase();
    const invoiceNumber = reference.split('-').pop() ?? reference;
    const year = /^\d{4}/.exec(submittedDate)?.[0] ?? String(new Date().getFullYear());
    const subcontractorPrefix = type === 'Subcontractor' ? 'SUB-' : '';
    const draftMarker = status === 'Draft' ? 'DRAFT-' : '';
    const referenceYear = status === 'Draft' ? 'DRAFT' : year;

    return [
      {
        kind: 'certificate',
        icon: 'verified_user',
        title: 'Payment Certificate',
        reference: `${subcontractorPrefix}CERT-${year}-${draftMarker}${invoiceNumber}`
      },
      {
        kind: 'claim',
        icon: 'description',
        title: 'Financial Claim',
        reference: `${subcontractorPrefix}CLM-${year}-${draftMarker}${invoiceNumber}`
      },
      {
        kind: 'tax-invoice',
        icon: 'qr_code_2',
        title: 'Tax Invoice (Fatoora)',
        reference: `FAT-${subcontractorPrefix}${referenceYear}-${invoiceNumber}`
      },
      {
        kind: 'journal-entry',
        icon: 'receipt_long',
        title: 'Accounting Journal Entry',
        reference: `${subcontractorPrefix}JV-${referenceYear}-${invoiceNumber}`
      }
    ];
  }

  saveInvoice(
    invoice: InvoiceRow,
    isExisting: boolean
  ): Observable<InvoiceRow> {
    const request = isExisting
      ? this.http.put<InvoiceRow>(`${this.apiUrl}/${encodeURIComponent(invoice.id)}`, invoice)
      : this.http.post<InvoiceRow>(this.apiUrl, invoice);
    return request.pipe(tap(saved => this.upsert(saved)));
  }

  transitionInvoice(
    invoice: InvoiceRow,
    status: InvoiceStatus,
  ): Observable<InvoiceRow> {
    return this.http.patch<InvoiceRow>(
      `${this.apiUrl}/${encodeURIComponent(invoice.id)}/status`,
      { status }
    ).pipe(tap(saved => this.upsert(saved)));
  }

  deleteInvoice(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`).pipe(
      tap(() => {
        const index = this.invoices.findIndex(invoice => invoice.id === id);
        if (index >= 0) this.invoices.splice(index, 1);
        this.publish();
      })
    );
  }

  recordActivity(invoice: InvoiceRow, title: string): Observable<InvoiceRow> {
    return this.http.post<InvoiceRow>(
      `${this.apiUrl}/${encodeURIComponent(invoice.id)}/activity`,
      { title }
    ).pipe(tap(saved => this.upsert(saved)));
  }

  private upsert(invoice: InvoiceRow): void {
    const index = this.invoices.findIndex(item => item.id === invoice.id);
    if (index >= 0) {
      this.invoices[index] = invoice;
    } else {
      this.invoices.unshift(invoice);
    }
    this.publish();
  }

  private publish(): void {
    this.invoicesSubject.next([...this.invoices]);
  }
}
