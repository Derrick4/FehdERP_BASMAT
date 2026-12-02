import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('hydrates the current account name and department from the authenticated profile', () => {
    let loadedProfile: unknown;
    service.loadCurrentUser().subscribe(profile => loadedProfile = profile);

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    expect(request.request.method).toBe('GET');
    request.flush({
      email: 'admin@basmat.sa',
      role: 'ADMIN',
      name: 'Ahmed Al-Otaibi',
      nameArabic: null,
      department: 'IT & Security'
    });

    expect(loadedProfile).toEqual(service.getUser());
    expect(service.getUser()?.name).toBe('Ahmed Al-Otaibi');
    expect(service.getUser()?.department).toBe('IT & Security');
    expect(JSON.parse(sessionStorage.getItem('basmat.currentUser') ?? '{}').name).toBe('Ahmed Al-Otaibi');
  });
});
