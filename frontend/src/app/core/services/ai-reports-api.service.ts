import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProfessionalAiReport } from '../models/ai-report.model';

@Injectable({ providedIn: 'root' })
export class AiReportsApiService {
  private readonly http = inject(HttpClient);
  private readonly tendersUrl = `${environment.apiUrl}/tenders`;

  analyzeTenderRisk(reference: string): Observable<ProfessionalAiReport> {
    return this.http.post<ProfessionalAiReport>(
      `${this.tendersUrl}/${encodeURIComponent(reference)}/ai/risk-feasibility`, {}
    );
  }

  estimateTenderCost(reference: string): Observable<ProfessionalAiReport> {
    return this.http.post<ProfessionalAiReport>(
      `${this.tendersUrl}/${encodeURIComponent(reference)}/ai/cost-estimate`, {}
    );
  }
}