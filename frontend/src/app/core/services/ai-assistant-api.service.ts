import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AiAssistantChatRequest,
  AiAssistantChatResponse
} from '../models/ai-assistant.model';

@Injectable({ providedIn: 'root' })
export class AiAssistantApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/ai-assistant/chat`;

  chat(request: AiAssistantChatRequest): Observable<AiAssistantChatResponse> {
    return this.http.post<AiAssistantChatResponse>(this.endpoint, request);
  }
}
