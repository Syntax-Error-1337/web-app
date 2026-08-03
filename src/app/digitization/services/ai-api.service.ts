import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthenticationService } from '../../core/authentication/authentication.service';

@Injectable({
  providedIn: 'root'
})
export class AiApiService {
  private apiBase = '/api';

  constructor(private http: HttpClient, private authService: AuthenticationService) {}

  // --- Status ---
  getStatus(): Observable<any> {
    return this.http.get(`${this.apiBase}/status`);
  }

  // --- Digitization (Paper Digitization) ---
  getTemplates(): Observable<any> {
    return this.http.get(`${this.apiBase}/digitization/templates`);
  }

  extractDocument(formData: FormData): Observable<any> {
    return this.http.post(`${this.apiBase}/digitization/extract`, formData);
  }

  getCachedDocs(): Observable<any> {
    return this.http.get(`${this.apiBase}/digitization/cached`);
  }

  loadCachedDocument(hash: string): Observable<any> {
    return this.http.get(`${this.apiBase}/digitization/load-cached/${hash}`);
  }

  clearCache(hash?: string): Observable<any> {
    return this.http.post(`${this.apiBase}/digitization/clear-cache`, hash ? { hash } : {});
  }

  getPredictions(hash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/predictions`, { hash });
  }

  getLoanRecommendations(hash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/loan-recommendations`, { hash });
  }

  saveDraft(hash: string, data: any): Observable<any> {
    return this.http.post(`${this.apiBase}/loan-recommendations/draft`, { hash, ...data });
  }

  exportData(hash: string, format: string): Observable<any> {
    return this.http.post(`${this.apiBase}/export/mifos-json`, { hash, type: format });
  }

  pushToFineract(hash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/export/mifos-json`, { hash }); // Fallback to mifos-json as push is not implemented in backend
  }

  // --- Reports ---
  generateReport(hash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/reports/generate`, { hash });
  }

  downloadPDF(data: any): Observable<Blob> {
    return this.http.post(`${this.apiBase}/reports/pdf`, data, { responseType: 'blob' });
  }

  // --- Migration ---
  uploadMigration(formData: FormData): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/upload`, formData);
  }

  mapColumns(columns: any[]): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/map`, { columns });
  }

  transformData(hash: string, mapping: any, entityType: string): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/transform`, { hash, mapping, entity_type: entityType });
  }

  executeMigration(hash: string, entityType: string, mapping: any): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/execute`, { hash, entity_type: entityType, mapping });
  }

  scanDatabase(params: any): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/db-scan`, params);
  }

  transformDatabase(params: any): Observable<any> {
    return this.http.post(`${this.apiBase}/migration/db-transform`, params);
  }

  getPentahoTemplates(): Observable<any> {
    return this.http.get(`${this.apiBase}/reports/pentaho/templates`);
  }

  generatePentahoReport(payload: any): Observable<Blob> {
    return this.http.post(`${this.apiBase}/reports/pentaho`, payload, { responseType: 'blob' });
  }

  // --- Chat ---
  sendMessage(message: string, sessionId: string, documentHash?: string): Observable<any> {
    const body: any = { message, session_id: sessionId };
    if (documentHash) body.document_hash = documentHash;
    return this.http.post(`${this.apiBase}/chat`, body);
  }

  streamMessage(message: string, sessionId: string, documentHash?: string): Observable<any> {
    return new Observable(observer => {
      const body: any = { message, session_id: sessionId };
      if (documentHash) body.document_hash = documentHash;

      fetch(`${this.apiBase}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        body: JSON.stringify(body)
      }).then(async response => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        if (!response.body) throw new Error('ReadableStream not supported in this browser.');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';

          for (const block of blocks) {
            if (!block.trim()) continue;
            const lines = block.split('\n');
            let eventType = '';
            let data = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.substring(6).trim();
              else if (line.startsWith('data:')) data = line.substring(5).trim();
            }

            if (eventType === 'metadata') {
              try {
                const meta = JSON.parse(data);
                observer.next({ ...meta, structured: meta.structured || null });
              } catch (e) {}
            } else if (eventType === 'token') {
              observer.next({ response: data });
            } else if (eventType === 'done') {
              observer.next({ done: true });
            }
          }
        }
        observer.complete();
      }).catch(err => observer.error(err));
    });
  }

  getChatHistory(sessionId: string): Observable<any> {
    return this.http.get(`${this.apiBase}/chat/history?session_id=${sessionId}`);
  }

  getChatDocuments(): Observable<any> {
    return this.http.get(`${this.apiBase}/chat/documents`);
  }

  getChatSessions(documentHash?: string): Observable<any> {
    const qs = documentHash ? `?document_hash=${documentHash}` : '';
    return this.http.get(`${this.apiBase}/chat/sessions${qs}`);
  }

  deleteChatSession(sessionId: string): Observable<any> {
    return this.http.delete(`${this.apiBase}/chat/sessions/${sessionId}`);
  }

  deleteAllChatSessions(documentHash?: string): Observable<any> {
    const body = documentHash ? { document_hash: documentHash } : {};
    return this.http.delete(`${this.apiBase}/chat/sessions`, { body });
  }

  private getAuthHeaders(): { [key: string]: string } {
    const headers: { [key: string]: string } = {};
    const credentials = this.authService.getCredentials();
    if (credentials) {
      if (credentials.accessToken) {
        headers['Authorization'] = `Bearer ${credentials.accessToken}`;
      } else if (credentials.base64EncodedAuthenticationKey) {
        headers['Authorization'] = `Basic ${credentials.base64EncodedAuthenticationKey}`;
      }
    }
    return headers;
  }

  // --- Risk Score ---
  getRiskScore(hash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/risk-score`, { hash });
  }

  // --- User Data ---
  getUsers(): Observable<any> {
    return this.http.get(`${this.apiBase}/users`);
  }

  createUser(userData: any): Observable<any> {
    return this.http.post(`${this.apiBase}/users`, userData);
  }

  deleteUser(userId: number): Observable<any> {
    return this.http.delete(`${this.apiBase}/users/${userId}`);
  }

  getUserFullProfile(userId: number): Observable<any> {
    return this.http.get(`${this.apiBase}/users/${userId}/full-profile`);
  }

  saveUserDocument(userId: number, docHash: string): Observable<any> {
    return this.http.post(`${this.apiBase}/users/${userId}/documents`, { document_hash: docHash });
  }

  synthesizeUserData(hash: string, model: string): Observable<any> {
    return this.http.post(`${this.apiBase}/user-data/synthesize`, { hash, model });
  }

  // --- AiChatbot Component Specific ---
  chat(message: string, documentHash: string = '', userId: string = ''): Observable<any> {
    const payload: any = { message };
    if (documentHash) payload.document_hash = documentHash;
    if (userId) payload.user_id = userId;
    return this.http.post(`${this.apiBase}/chat`, payload);
  }
}
