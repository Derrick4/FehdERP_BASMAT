import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  Subject,
  catchError,
  concatMap,
  firstValueFrom,
  map,
  of,
  tap,
  throwError
} from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  HumanResourcesDataResponse,
  HumanResourcesEmployeeDocument,
  HumanResourcesPersistedData,
  HumanResourcesStoredModel,
  HumanResourcesStoredModelV1
} from '../models/human-resources.model';

const HUMAN_RESOURCES_STORAGE_KEY = 'human-resources.data.v1';
const HUMAN_RESOURCES_FILE_DATABASE = 'human-resources.files';
const HUMAN_RESOURCES_FILE_STORE = 'employee-documents';

const HUMAN_RESOURCES_ARRAY_FIELDS: Array<keyof HumanResourcesPersistedData> = [
  'employees',
  'employeeProfiles',
  'employeeDocuments',
  'employeeTerminations',
  'employeeAuditEntries',
  'masterCategories',
  'masterRecords',
  'onboardingTasks',
  'recruitmentRequisitions',
  'recruitmentCandidates',
  'recruitmentInterviews',
  'recruitmentOnboardingTasks',
  'recruitmentDepartments',
  'offboardingRequests',
  'clearanceCards',
  'settlements',
  'accessRecords',
  'archiveRecords',
  'payrollRuns',
  'payrollCompensation',
  'payrollProcessingDrafts',
  'payrollAttendanceAdjustments',
  'payrollBonuses',
  'payrollUnpaidLeaves',
  'payrollMasterItems',
  'payrollLoans',
  'payrollGosiSettings',
  'payrollEmploymentSettings',
  'payrollSalaryHistory',
  'payrollAuditEvents',
  'costCenters',
  'alertStatuses',
  'alertActionNotes',
  'alertEmailLog'
];

@Injectable({ providedIn: 'root' })
export class HumanResourcesService {
  static readonly storageKey = HUMAN_RESOURCES_STORAGE_KEY;

  private readonly dataSubject = new BehaviorSubject<HumanResourcesPersistedData | null>(null);
  readonly data$ = this.dataSubject.asObservable();
  private readonly http = inject(HttpClient, { optional: true });
  private readonly authService = inject(AuthService, { optional: true });
  private readonly apiUrl = `${environment.apiUrl}/human-resources`;
  private readonly backendWrites = new Subject<{
    data: HumanResourcesPersistedData;
    serialized: string;
    ownerEmail: string | null;
  }>();
  private readonly backendErrorSubject = new BehaviorSubject<string | null>(null);
  readonly backendError$ = this.backendErrorSubject.asObservable();
  private lastSerializedData: string | null = null;
  private lastBackendSerializedData: string | null = null;
  private queuedBackendSerializedData: string | null = null;
  private failedBackendSerializedData: string | null = null;
  private backendSyncReady = false;
  private backendConflictBlocked = false;
  private fileDatabasePromise: Promise<IDBDatabase> | null = null;

  constructor() {
    if (!this.http) {
      return;
    }

    const http = this.http;
    this.backendWrites.pipe(
      concatMap(({ data, serialized, ownerEmail }) => {
        if (ownerEmail !== this.currentAccountEmail()) {
          if (this.queuedBackendSerializedData === serialized) {
            this.queuedBackendSerializedData = null;
          }
          return EMPTY;
        }
        return http.put<HumanResourcesDataResponse>(this.apiUrl, { data }).pipe(
          tap(() => {
            this.lastBackendSerializedData = serialized;
            this.failedBackendSerializedData = null;
            if (this.queuedBackendSerializedData === serialized) {
              this.queuedBackendSerializedData = null;
            }
            this.backendErrorSubject.next(null);
          }),
          catchError((error: unknown) => {
            this.failedBackendSerializedData = serialized;
            if (this.queuedBackendSerializedData === serialized) {
              this.queuedBackendSerializedData = null;
            }
            this.backendErrorSubject.next(this.backendErrorMessage(error, 'HR data could not be saved to the server.'));
            return EMPTY;
          })
        );
      })
    ).subscribe();
  }

  get hasBackend(): boolean {
    return this.http !== null;
  }

  get backendError(): string | null {
    return this.backendErrorSubject.value;
  }

  loadFromBackend(): Observable<HumanResourcesPersistedData | null> {
    if (!this.http) {
      return of(null);
    }

    this.backendSyncReady = false;
    this.backendConflictBlocked = false;
    this.lastBackendSerializedData = null;
    this.queuedBackendSerializedData = null;
    this.failedBackendSerializedData = null;
    this.backendErrorSubject.next(null);
    return this.http.get<HumanResourcesDataResponse>(this.apiUrl).pipe(
      map(response => response.exists && response.data !== null
        ? this.normalizePersistedData(response.data)
        : null),
      tap(data => {
        this.backendSyncReady = true;
        this.lastBackendSerializedData = data ? this.serializeBackendData(data) : null;
        this.failedBackendSerializedData = null;
        this.backendErrorSubject.next(null);
      }),
      catchError((error: unknown) => {
        this.backendErrorSubject.next(this.backendErrorMessage(error, 'HR data could not be loaded from the server.'));
        return throwError(() => error);
      })
    );
  }

  async saveEmployeeDocument(
    employeeNumber: string,
    type: string,
    file: File
  ): Promise<Omit<HumanResourcesEmployeeDocument, 'employeeNumber'>> {
    if (this.http) {
      const form = new FormData();
      form.append('employeeNumber', employeeNumber);
      form.append('type', type);
      form.append('file', file, file.name);
      try {
        const response = await firstValueFrom(
          this.http.post<HumanResourcesEmployeeDocument>(`${this.apiUrl}/documents`, form)
        );
        const { employeeNumber: savedEmployeeNumber, ...document } = response;
        if (savedEmployeeNumber !== employeeNumber || !document.storageKey) {
          throw new HumanResourcesPersistenceError('The server returned incomplete HR document metadata.');
        }
        return document;
      } catch (error: unknown) {
        if (error instanceof HumanResourcesPersistenceError) {
          throw error;
        }
        throw new HumanResourcesPersistenceError(
          this.backendErrorMessage(error, 'The HR document could not be uploaded to the server.')
        );
      }
    }

    return this.saveEmployeeDocumentLocally(employeeNumber, type, file);
  }

  private async saveEmployeeDocumentLocally(
    employeeNumber: string,
    type: string,
    file: File
  ): Promise<Omit<HumanResourcesEmployeeDocument, 'employeeNumber'>> {
    if (!globalThis.crypto?.randomUUID) {
      throw new HumanResourcesPersistenceError('This browser cannot create a secure document storage key.');
    }

    const storageKey = `${employeeNumber}:${globalThis.crypto.randomUUID()}`;
    const database = await this.openFileDatabase();
    await new Promise<void>((resolve, reject) => {
      let transaction: IDBTransaction;
      try {
        transaction = database.transaction(HUMAN_RESOURCES_FILE_STORE, 'readwrite');
      } catch (error: unknown) {
        reject(this.persistenceError('The document could not be saved to browser file storage.', error));
        return;
      }

      try {
        transaction.objectStore(HUMAN_RESOURCES_FILE_STORE).put({
          storageKey,
          employeeNumber,
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
          blob: file
        });
      } catch (error: unknown) {
        reject(this.persistenceError('The document could not be saved to browser file storage.', error));
        return;
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(this.persistenceError(
        'The document could not be saved to browser file storage.',
        transaction.error
      ));
      transaction.onabort = () => reject(this.persistenceError(
        'The document could not be saved to browser file storage.',
        transaction.error
      ));
    });

    return {
      type,
      fileName: file.name,
      uploadedAt: new Date().toISOString().slice(0, 10),
      storageKey,
      contentType: file.type,
      sizeBytes: file.size
    };
  }

  async removeEmployeeDocumentFile(storageKey: string): Promise<void> {
    if (this.http) {
      try {
        await firstValueFrom(this.http.delete<void>(
          `${this.apiUrl}/documents/${encodeURIComponent(storageKey)}`
        ));
        return;
      } catch (error: unknown) {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          await this.removeEmployeeDocumentFileLocally(storageKey);
          return;
        }
        throw new HumanResourcesPersistenceError(
          this.backendErrorMessage(error, 'The HR document could not be removed from the server.')
        );
      }
    }

    await this.removeEmployeeDocumentFileLocally(storageKey);
  }

  private async removeEmployeeDocumentFileLocally(storageKey: string): Promise<void> {
    const database = await this.openFileDatabase();
    await new Promise<void>((resolve, reject) => {
      let transaction: IDBTransaction;
      try {
        transaction = database.transaction(HUMAN_RESOURCES_FILE_STORE, 'readwrite');
        transaction.objectStore(HUMAN_RESOURCES_FILE_STORE).delete(storageKey);
      } catch (error: unknown) {
        reject(this.persistenceError('The unsaved document could not be removed from browser file storage.', error));
        return;
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(this.persistenceError(
        'The unsaved document could not be removed from browser file storage.',
        transaction.error
      ));
      transaction.onabort = () => reject(this.persistenceError(
        'The unsaved document could not be removed from browser file storage.',
        transaction.error
      ));
    });
  }

  async getEmployeeDocumentFile(storageKey: string): Promise<Blob | null> {
    if (this.http) {
      try {
        return await firstValueFrom(this.http.get(
          `${this.apiUrl}/documents/${encodeURIComponent(storageKey)}`,
          { responseType: 'blob' }
        ));
      } catch (error: unknown) {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          return this.getEmployeeDocumentFileLocally(storageKey);
        }
        throw new HumanResourcesPersistenceError(
          this.backendErrorMessage(error, 'The saved HR document could not be downloaded.')
        );
      }
    }

    return this.getEmployeeDocumentFileLocally(storageKey);
  }

  private async getEmployeeDocumentFileLocally(storageKey: string): Promise<Blob | null> {
    const database = await this.openFileDatabase();
    return new Promise<Blob | null>((resolve, reject) => {
      let transaction: IDBTransaction;
      let fileRecord: { blob: Blob } | undefined;
      try {
        transaction = database.transaction(HUMAN_RESOURCES_FILE_STORE, 'readonly');
        const request = transaction.objectStore(HUMAN_RESOURCES_FILE_STORE).get(storageKey);
        request.onsuccess = () => {
          const result: unknown = request.result;
          if (
            typeof result === 'object'
            && result !== null
            && 'blob' in result
            && result['blob'] instanceof Blob
          ) {
            fileRecord = { blob: result['blob'] };
          }
        };
      } catch (error: unknown) {
        reject(this.persistenceError('The saved document could not be opened from browser file storage.', error));
        return;
      }

      transaction.oncomplete = () => resolve(fileRecord?.blob ?? null);
      transaction.onerror = () => reject(this.persistenceError(
        'The saved document could not be opened from browser file storage.',
        transaction.error
      ));
      transaction.onabort = () => reject(this.persistenceError(
        'The saved document could not be opened from browser file storage.',
        transaction.error
      ));
    });
  }

  load(seed: HumanResourcesPersistedData): HumanResourcesPersistedData {
    if (typeof window === 'undefined') {
      this.dataSubject.next(seed);
      return seed;
    }

    let stored: string | null;
    try {
      const storageKey = this.getStorageKey();
      stored = window.localStorage.getItem(storageKey);
      if (stored === null && storageKey !== HUMAN_RESOURCES_STORAGE_KEY) {
        stored = this.readLegacyStorageForCurrentUser();
      }
    } catch (error: unknown) {
      throw this.persistenceError('Saved HR data could not be read from browser storage.', error);
    }

    if (stored === null) {
      this.dataSubject.next(seed);
      return seed;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch {
      throw new HumanResourcesPersistenceError('Saved HR data is invalid JSON. It was left untouched to protect your data.');
    }

    if (this.isStoredModelV1(parsed)) {
      const migratedData: HumanResourcesPersistedData = { ...seed, ...parsed.data };
      this.lastSerializedData = JSON.stringify(parsed.data);
      this.dataSubject.next(migratedData);
      return migratedData;
    }

    if (!this.isStoredModel(parsed)) {
      throw new HumanResourcesPersistenceError('Saved HR data has an unsupported or invalid schema. It was left untouched to protect your data.');
    }

    this.lastSerializedData = JSON.stringify(parsed.data);
    this.dataSubject.next(parsed.data);
    return parsed.data;
  }

  save(data: HumanResourcesPersistedData | string): void {
    if (typeof window === 'undefined') {
      return;
    }

    const normalizedData = this.normalizePersistedData(data);
    const serializedData = JSON.stringify(normalizedData);
    if (serializedData !== this.lastSerializedData) {
      const storedModel: HumanResourcesStoredModel = {
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        data: normalizedData
      };
      try {
        window.localStorage.setItem(this.getStorageKey(), JSON.stringify(storedModel));
        this.lastSerializedData = serializedData;
      } catch (error: unknown) {
        if (this.backendSyncReady && !this.backendConflictBlocked) {
          this.lastSerializedData = serializedData;
          this.dataSubject.next(normalizedData);
          this.backendErrorSubject.next(
            'HR data could not be cached in this browser. Saving it to the server instead.'
          );
          this.enqueueBackendSave(normalizedData);
          return;
        }
        throw this.persistenceError(
          'HR data could not be saved to browser storage. Free browser storage space and retry.',
          error
        );
      }
      this.dataSubject.next(normalizedData);
    }

    if (this.backendSyncReady && !this.backendConflictBlocked) {
      this.enqueueBackendSave(normalizedData);
    }
  }

  clear(): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.removeItem(this.getStorageKey());
    } catch (error: unknown) {
      throw this.persistenceError('Saved HR data could not be removed from browser storage.', error);
    }
    this.lastSerializedData = null;
    this.dataSubject.next(null);
  }

  retrySave(data: HumanResourcesPersistedData): void {
    this.lastSerializedData = null;
    try {
      this.save(data);
    } finally {
      this.retryBackendSave(data);
    }
  }

  retryBackendSave(data: HumanResourcesPersistedData): void {
    if (!this.http) {
      return;
    }
    if (!this.backendSyncReady) {
      this.loadFromBackend().subscribe({
        next: serverData => {
          const serialized = this.serializeBackendData(data);
          if (serverData && this.serializeBackendData(serverData) !== serialized) {
            this.backendConflictBlocked = true;
            this.backendErrorSubject.next(
              'The server already has different HR data. Reload this page before saving to avoid overwriting it.'
            );
            return;
          }
          this.backendConflictBlocked = false;
          this.enqueueBackendSave(data, true);
        },
        error: () => {
          this.backendErrorSubject.next(
            this.backendErrorSubject.value ?? 'HR data could not be reloaded from the server.'
          );
        }
      });
      return;
    }

    if (this.backendConflictBlocked && this.serializeBackendData(data) !== this.lastBackendSerializedData) {
      this.backendErrorSubject.next(
        'The server already has different HR data. Reload this page before saving to avoid overwriting it.'
      );
      return;
    }
    this.backendConflictBlocked = false;
    this.backendSyncReady = true;
    this.enqueueBackendSave(data, true);
  }

  private openFileDatabase(): Promise<IDBDatabase> {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new HumanResourcesPersistenceError(
        'This browser does not support persistent file storage for HR documents.'
      ));
    }
    if (this.fileDatabasePromise) {
      return this.fileDatabasePromise;
    }

    this.fileDatabasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const request = indexedDB.open(HUMAN_RESOURCES_FILE_DATABASE, 1);
        let isBlocked = false;
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(HUMAN_RESOURCES_FILE_STORE)) {
            database.createObjectStore(HUMAN_RESOURCES_FILE_STORE, { keyPath: 'storageKey' });
          }
        };
        request.onsuccess = () => {
          if (isBlocked) {
            request.result.close();
            return;
          }
          resolve(request.result);
        };
        request.onerror = () => {
          this.fileDatabasePromise = null;
          reject(this.persistenceError('HR document storage could not be opened.', request.error));
        };
        request.onblocked = () => {
          isBlocked = true;
          this.fileDatabasePromise = null;
          reject(new HumanResourcesPersistenceError(
            'HR document storage is blocked by another open tab. Close other app tabs and try again.'
          ));
        };
      } catch (error: unknown) {
        this.fileDatabasePromise = null;
        reject(this.persistenceError('HR document storage could not be opened.', error));
      }
    });
    return this.fileDatabasePromise;
  }

  private isStoredModel(value: unknown): value is HumanResourcesStoredModel {
    return this.isStoredEnvelope(value, 2) && this.isCurrentPersistedData(value['data']);
  }

  private isStoredModelV1(value: unknown): value is HumanResourcesStoredModelV1 {
    if (!this.isStoredEnvelope(value, 1)) {
      return false;
    }

    const data = value['data'];
    return this.isRecord(data) && this.isPersistedData(data);
  }

  private isStoredEnvelope(value: unknown, schemaVersion: number): value is Record<string, unknown> {
    return this.isRecord(value)
      && value['schemaVersion'] === schemaVersion
      && typeof value['updatedAt'] === 'string'
      && this.isRecord(value['data']);
  }

  private isPersistedData(value: Record<string, unknown>): boolean {
    return HUMAN_RESOURCES_ARRAY_FIELDS.every((field) => {
      const entries = value[field];
      return Array.isArray(entries) && entries.every((entry) => this.isRecord(entry));
    })
      && this.isRecord(value['offboardingWizardDraft'])
      && typeof value['offboardingWizardStep'] === 'number'
      && Number.isInteger(value['offboardingWizardStep'])
      && typeof value['alertDaysBeforeExpiry'] === 'number'
      && Number.isFinite(value['alertDaysBeforeExpiry']);
  }

  private isCurrentPersistedData(value: unknown): value is HumanResourcesPersistedData {
    if (!this.isRecord(value) || !this.isPersistedData(value)) {
      return false;
    }
    const alertSettings = value['alertSettings'];
    return this.isRecord(alertSettings)
      && typeof alertSettings['probationAlertDays'] === 'number'
      && Number.isFinite(alertSettings['probationAlertDays'])
      && typeof alertSettings['dailyExpiredAlerts'] === 'boolean'
      && typeof alertSettings['weeklySummaryEmails'] === 'boolean'
      && typeof alertSettings['instantEmailNotifications'] === 'boolean';
  }

  private normalizePersistedData(value: HumanResourcesPersistedData | string): HumanResourcesPersistedData {
    let candidate: unknown = value;
    if (typeof candidate === 'string') {
      try {
        candidate = JSON.parse(candidate);
      } catch {
        throw new HumanResourcesPersistenceError('Saved HR data is not valid JSON.');
      }
    }
    if (!this.isCurrentPersistedData(candidate)) {
      throw new HumanResourcesPersistenceError('Saved HR data has an invalid structure.');
    }
    return candidate;
  }

  private enqueueBackendSave(data: HumanResourcesPersistedData, force = false): void {
    const serialized = this.serializeBackendData(data);
    if (!force && (
      serialized === this.lastBackendSerializedData
      || serialized === this.queuedBackendSerializedData
      || serialized === this.failedBackendSerializedData
    )) {
      return;
    }

    this.queuedBackendSerializedData = serialized;
    this.backendWrites.next({
      data: JSON.parse(serialized) as HumanResourcesPersistedData,
      serialized,
      ownerEmail: this.currentAccountEmail()
    });
  }

  private backendErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const serverMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      return serverMessage || `${fallback} (HTTP ${error.status}).`;
    }
    return error instanceof Error ? `${fallback} ${error.message}` : fallback;
  }

  private serializeBackendData(data: HumanResourcesPersistedData): string {
    const serialized = JSON.stringify(data, (_key, value: unknown) => {
      if (!this.isRecord(value)) {
        return value;
      }
      return Object.keys(value).sort().reduce<Record<string, unknown>>((sorted, key) => {
        sorted[key] = value[key];
        return sorted;
      }, {});
    });
    if (serialized === undefined) {
      throw new HumanResourcesPersistenceError('HR data could not be serialized for server storage.');
    }
    return serialized;
  }

  private getStorageKey(): string {
    const email = this.currentAccountEmail();
    if (!this.http) {
      return HUMAN_RESOURCES_STORAGE_KEY;
    }
    return email
      ? `${HUMAN_RESOURCES_STORAGE_KEY}.${encodeURIComponent(email)}`
      : `${HUMAN_RESOURCES_STORAGE_KEY}.unidentified`;
  }

  private readLegacyStorageForCurrentUser(): string | null {
    const email = this.currentAccountEmail();
    if (!email) {
      return null;
    }

    const migrationOwnerKey = `${HUMAN_RESOURCES_STORAGE_KEY}.migration-owner`;
    const migrationOwner = window.localStorage.getItem(migrationOwnerKey);
    if (migrationOwner && migrationOwner !== email) {
      return null;
    }

    const legacyData = window.localStorage.getItem(HUMAN_RESOURCES_STORAGE_KEY);
    if (legacyData !== null && migrationOwner === null) {
      window.localStorage.setItem(migrationOwnerKey, email);
    }
    return legacyData;
  }

  private currentAccountEmail(): string | null {
    const email = this.authService?.getUser()?.email.trim().toLowerCase();
    return email || null;
  }

  private persistenceError(message: string, error: unknown): HumanResourcesPersistenceError {
    const detail = error instanceof Error ? ` ${error.message}` : '';
    return new HumanResourcesPersistenceError(`${message}${detail}`);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}

export class HumanResourcesPersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HumanResourcesPersistenceError';
  }
}
