import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ConstructionProjectRecord,
  ConstructionProjectsRequest
} from '../models/construction-sites.model';

@Injectable({ providedIn: 'root' })
export class ConstructionSitesApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/construction-sites/projects`;

  listProjects(): Observable<ConstructionProjectRecord[]> {
    return this.http.get<ConstructionProjectRecord[]>(this.apiUrl);
  }

  saveProjects(projects: ConstructionProjectRecord[]): Observable<ConstructionProjectRecord[]> {
    const request: ConstructionProjectsRequest = { projects };
    return this.http.put<ConstructionProjectRecord[]>(this.apiUrl, request);
  }

  convertWonTender(reference: string): Observable<ConstructionProjectRecord> {
    return this.http.post<ConstructionProjectRecord>(
      `${this.apiUrl}/from-tender/${encodeURIComponent(reference)}`,
      {}
    );
  }

  deleteProject(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(code)}`);
  }
}
