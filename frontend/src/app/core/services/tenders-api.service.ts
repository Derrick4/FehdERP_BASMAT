import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, BehaviorSubject, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GeminiReportResponse, TenderDetail, TenderDocument, TenderRecord, TenderUpsertRequest } from '../models/tender.model';
import { TenderWorkflowData } from '../models/tender-workflow.model';

@Injectable({ providedIn: 'root' })
export class TendersApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/tenders`;

  private readonly tendersSubject = new BehaviorSubject<TenderRecord[]>([]);
  tenders$ = this.tendersSubject.asObservable();

  list(filters?: { q?: string; sector?: string; status?: string }): Observable<TenderRecord[]> {
    let params = new HttpParams();
    if (filters?.q) params = params.set('q', filters.q);
    if (filters?.sector) params = params.set('sector', filters.sector);
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<TenderRecord[]>(this.apiUrl, { params }).pipe(
      tap(records => this.tendersSubject.next(records))
    );
  }

  get(reference: string): Observable<TenderDetail> {
    return this.http.get<TenderDetail>(`${this.apiUrl}/${encodeURIComponent(reference)}`);
  }

  analyzeRiskAndFeasibility(reference: string): Observable<GeminiReportResponse> {
    return this.http.post<GeminiReportResponse>(
      `${this.apiUrl}/${encodeURIComponent(reference)}/ai/risk-feasibility`,
      {}
    );
  }

  estimateCostSheet(reference: string): Observable<GeminiReportResponse> {
    return this.http.post<GeminiReportResponse>(
      `${this.apiUrl}/${encodeURIComponent(reference)}/ai/cost-estimate`,
      {}
    );
  }

  create(request: TenderUpsertRequest): Observable<TenderRecord> {
    return this.http.post<TenderRecord>(this.apiUrl, request).pipe(
      tap(() => this.refresh())
    );
  }

  update(reference: string, request: TenderUpsertRequest): Observable<TenderRecord> {
    return this.http.put<TenderRecord>(`${this.apiUrl}/${encodeURIComponent(reference)}`, request).pipe(
      tap(() => this.refresh())
    );
  }

  delete(reference: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(reference)}`).pipe(
      tap(() => this.refresh())
    );
  }

  private refresh(): void {
    this.list().subscribe();
  }

  saveWorkflowData(reference: string, workflowData: TenderWorkflowData): Observable<TenderWorkflowData> {
    return this.http.put<TenderWorkflowData>(
      `${this.apiUrl}/${encodeURIComponent(reference)}/workflow-data`,
      workflowData
    );
  }

  uploadDocument(reference: string, sectionName: string, file: File): Observable<TenderDocument> {
    const form = new FormData();
    form.append('section', sectionName);
    form.append('file', file, file.name);
    return this.http.post<TenderDocument>(
      `${this.apiUrl}/${encodeURIComponent(reference)}/documents`,
      form
    );
  }

  listDocuments(reference: string): Observable<TenderDocument[]> {
    return this.http.get<TenderDocument[]>(`${this.apiUrl}/${encodeURIComponent(reference)}/documents`);
  }

  downloadDocument(reference: string, documentId: string): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/${encodeURIComponent(reference)}/documents/${encodeURIComponent(documentId)}`,
      { responseType: 'blob' }
    );
  }

  deleteDocument(reference: string, documentId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(reference)}/documents/${encodeURIComponent(documentId)}`
    );
  }
}