import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AppPreferencesService } from './app-preferences.service';

describe('AppPreferencesService', () => {
  let httpMock: HttpTestingController;
  let service: AppPreferencesService;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    httpMock = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AppPreferencesService);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.clear();
  });

  it('migrates existing browser preferences to the signed-in user preference API', () => {
    window.localStorage.setItem('invoices.activeRole', 'Finance Team');
    window.localStorage.setItem('invoices.activeView', 'reports');

    let loaded: Record<string, string> | undefined;
    service.load().subscribe(preferences => loaded = preferences);
    httpMock.expectOne(`${environment.apiUrl}/preferences`).flush({
      'invoices.activeView': 'list'
    });

    const migration = httpMock.expectOne(
      `${environment.apiUrl}/preferences/invoices.activeRole`
    );
    expect(migration.request.method).toBe('PUT');
    expect(migration.request.body).toEqual({ value: 'Finance Team' });
    migration.flush(null);

    expect(loaded).toEqual({
      'invoices.activeRole': 'Finance Team',
      'invoices.activeView': 'list'
    });
    expect(window.localStorage.getItem('invoices.activeRole')).toBeNull();
    expect(window.localStorage.getItem('invoices.activeView')).toBeNull();
  });

  it('persists new preference changes through the API', () => {
    service.load().subscribe();
    httpMock.expectOne(`${environment.apiUrl}/preferences`).flush({});

    service.save('tenders.pipeline-view', 'list');
    const request = httpMock.expectOne(
      `${environment.apiUrl}/preferences/tenders.pipeline-view`
    );
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ value: 'list' });
    request.flush(null);
  });
});
