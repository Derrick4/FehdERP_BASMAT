import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, EMPTY, Observable, Subject, catchError, concatMap, from, map, of, shareReplay, switchMap, tap, throwError, toArray } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AppPreferences = Record<string, string>;

interface PreferenceWrite {
  key: string;
  value: string;
}

@Injectable({ providedIn: 'root' })
export class AppPreferencesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/preferences`;
  private readonly errorSubject = new BehaviorSubject<string | null>(null);
  private readonly preferencesSubject = new BehaviorSubject<AppPreferences>({});
  private readonly writes = new Subject<PreferenceWrite>();
  private readonly failedWrites = new Map<string, PreferenceWrite>();
  private readonly pendingPreferences: AppPreferences = {};
  private loadRequest?: Observable<AppPreferences>;
  private preferences: AppPreferences = {};

  readonly error$ = this.errorSubject.asObservable();
  readonly preferences$ = this.preferencesSubject.asObservable();

  constructor() {
    this.writes.pipe(
      concatMap(({ key, value }) =>
        this.load().pipe(
          switchMap(() => this.http.put<void>(
            `${this.apiUrl}/${encodeURIComponent(key)}`,
            { value }
          )),
          tap(() => {
            this.preferences = { ...this.preferences, [key]: value };
            this.preferencesSubject.next(this.preferences);
            if (this.pendingPreferences[key] === value) delete this.pendingPreferences[key];
            const failedWrite = this.failedWrites.get(key);
            if (failedWrite?.value === value) this.failedWrites.delete(key);
            this.errorSubject.next(null);
          }),
          catchError(error => {
            this.failedWrites.set(key, { key, value });
            this.errorSubject.next(this.getErrorMessage(error));
            return EMPTY;
          })
        )
      )
    ).subscribe();
  }

  load(): Observable<AppPreferences> {
    if (!this.loadRequest) {
      this.loadRequest = this.http.get<AppPreferences>(this.apiUrl).pipe(
        switchMap(serverPreferences => this.migrateLegacyPreferences(serverPreferences)),
        map(preferences => ({ ...preferences, ...this.pendingPreferences })),
        tap(preferences => {
          this.preferences = preferences;
          this.preferencesSubject.next(preferences);
          this.errorSubject.next(null);
        }),
        catchError(error => {
          this.loadRequest = undefined;
          this.errorSubject.next(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.loadRequest;
  }

  save(key: string, value: string): void {
    this.pendingPreferences[key] = value;
    this.preferences = { ...this.preferences, [key]: value };
    this.preferencesSubject.next(this.preferences);
    this.writes.next({ key, value });
  }

  retry(): void {
    const retryWrites = (): void => {
      const writes = [...this.failedWrites.values()];
      this.failedWrites.clear();
      for (const { key, value } of writes) {
        this.writes.next({ key, value });
      }
    };

    if (this.loadRequest) {
      retryWrites();
      return;
    }

    this.load().subscribe({
      next: retryWrites,
      error: () => {}
    });
  }

  private migrateLegacyPreferences(
    serverPreferences: AppPreferences
  ): Observable<AppPreferences> {
    const legacyPreferences = this.readLegacyPreferences();
    const entries = Object.entries(legacyPreferences);

    return from(entries).pipe(
      concatMap(([key, legacyValue]) => {
        const storedValue = serverPreferences[key];
        if (storedValue !== undefined) {
          this.removeLegacyPreference(key);
          return of([key, storedValue] as const);
        }

        return this.http.put<void>(
          `${this.apiUrl}/${encodeURIComponent(key)}`,
          { value: legacyValue }
        ).pipe(
          tap(() => this.removeLegacyPreference(key)),
          map(() => [key, legacyValue] as const)
        );
      }),
      toArray(),
      map(migratedPreferences => Object.fromEntries([
        ...Object.entries(serverPreferences),
        ...migratedPreferences
      ]))
    );
  }

  private readLegacyPreferences(): AppPreferences {
    if (typeof window === 'undefined') return {};

    const keys = [
      'construction-sites.active-tab',
      'construction-sites.project-tab',
      'construction-sites.selected-project',
      'tenders.active-tab',
      'tenders.selected-tender',
      'tenders.pipeline-view',
      'tenders.pipeline-search',
      'tenders.pipeline-sector',
      'invoices.activeRole',
      'invoices.activeView'
    ];
    const preferences: AppPreferences = {};

    for (const key of keys) {
      const value = window.localStorage.getItem(key);
      if (value !== null) preferences[key] = value;
    }
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith('construction-sites.critical-path.')) continue;
      const value = window.localStorage.getItem(key);
      if (value !== null) preferences[key] = value;
    }

    return preferences;
  }

  private removeLegacyPreference(key: string): void {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.error?.message ?? `Preferences could not be saved (HTTP ${error.status}).`;
    }
    return 'Preferences could not be saved. Check the server connection and retry.';
  }
}
