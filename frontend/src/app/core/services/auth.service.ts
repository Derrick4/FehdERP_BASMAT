import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, finalize, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LoginRequest {
  email: string;
  password: string;
  remember: boolean;
}

export interface LoginResponse {
  token: string;
  email: string;
  role: string;
  name?: string | null;
  nameArabic?: string | null;
  department?: string | null;
  hasProfilePicture?: boolean;
}

export interface AuthUser {
  email: string;
  role: string;
  name?: string | null;
  nameArabic?: string | null;
  department?: string | null;
  hasProfilePicture?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);
  readonly permissionDenied$ = new Subject<void>();

  private readonly API_URL =
    `${environment.apiUrl}/auth`;

  /*
   * Storage keys.
   *
   * sessionStorage is used (not localStorage) so the
   * session survives a page reload / dev-server rebuild
   * but is dropped when the browser tab is closed.
   * Long-lived sessions are handled by the HttpOnly
   * refresh cookie, never by JavaScript.
   */
  private readonly TOKEN_KEY = 'basmat.accessToken';
  private readonly USER_KEY = 'basmat.currentUser';

  /*
   * Access token, restored on every page load so a reload
   * never sends the user back to the login page.
   */
  private accessToken: string | null =
    this.readStoredToken();

  /*
   * Current authenticated user.
   */
  private currentUser: AuthUser | null =
    this.readStoredUser();


  /**
   * LOGIN
   *
   * Sends email, password and Remember Me
   * to the Spring Boot backend.
   *
   * The backend is responsible for creating
   * the HttpOnly refresh-token cookie.
   */
  login(
    credentials: LoginRequest
  ): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.API_URL}/login`,
        credentials,
        {
          withCredentials: true
        }
      )
      .pipe(

        tap(response =>
          this.setSession(
            response.token,
            response.email,
            response.role,
            response.name,
            response.nameArabic,
            response.department
          )
        )

      );
  }


  /**
   * REFRESH ACCESS TOKEN
   *
   * The browser automatically sends the
   * HttpOnly refresh-token cookie.
   *
   * Angular cannot read the cookie.
   */
  refreshToken(): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.API_URL}/refresh`,
        {},
        {
          withCredentials: true
        }
      )
      .pipe(

        tap(response =>
          this.setSession(
            response.token,
            response.email,
            response.role,
            response.name,
            response.nameArabic,
            response.department
          )
        )

      );
  }


  /**
   * GET ACCESS TOKEN
   */
  getToken(): string | null {
    return this.accessToken;
  }


  /**
   * GET CURRENT USER
   */
  getUser(): AuthUser | null {
    return this.currentUser;
  }

  loadCurrentUser(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.API_URL}/me`).pipe(
      tap(user => {
        this.currentUser = user;
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(user));
      })
    );
  }

  getCurrentUserProfilePicture(): Observable<Blob> {
    return this.http.get(`${this.API_URL}/me/profile-picture`, { responseType: 'blob' });
  }


  /**
   * CHECK AUTHENTICATION
   */
  isAuthenticated(): boolean {
    return this.accessToken !== null;
  }


  /**
   * CHECK TOKEN EXPIRY
   *
   * Reads the "exp" claim of the JWT. Used so that an
   * expired token triggers a silent refresh instead of a
   * failed request followed by a redirect to login.
   */
  isTokenExpired(): boolean {

    if (!this.accessToken) {
      return true;
    }

    const expiresAt =
      this.readExpiry(this.accessToken);

    /*
     * Undecodable token: let the backend decide.
     */
    if (expiresAt === null) {
      return false;
    }

    /*
     * 5 seconds of clock skew.
     */
    return expiresAt <= Date.now() + 5000;
  }


  /**
   * CLEAR LOCAL SESSION
   *
   * Drops the stored access token and user.
   * Used when the refresh cookie is no longer valid.
   */
  clearSession(): void {

    this.accessToken = null;
    this.currentUser = null;

    sessionStorage.removeItem(this.TOKEN_KEY);
    sessionStorage.removeItem(this.USER_KEY);
  }


  /**
   * LOGOUT
   *
   * Backend revokes the refresh token
   * and removes the HttpOnly cookie.
   */
  logout(): Observable<void> {

    return this.http
      .post<void>(
        `${this.API_URL}/logout`,
        {},
        {
          withCredentials: true
        }
      )
      .pipe(

        /*
         * The local session is dropped even when the
         * backend call fails, so logout can never leave
         * the user stuck in a signed-in state.
         */
        finalize(() => this.clearSession())

      );
  }


  /**
   * Stores a freshly issued session.
   */
  private setSession(
    token: string,
    email: string,
    role: string,
    name?: string | null,
    nameArabic?: string | null,
    department?: string | null
  ): void {

    this.accessToken = token;

    this.currentUser = {
      email,
      role,
      name,
      nameArabic,
      department
    };

    sessionStorage.setItem(
      this.TOKEN_KEY,
      token
    );

    sessionStorage.setItem(
      this.USER_KEY,
      JSON.stringify(this.currentUser)
    );
  }


  private readStoredToken(): string | null {
    return sessionStorage.getItem(this.TOKEN_KEY);
  }


  private readStoredUser(): AuthUser | null {

    const stored =
      sessionStorage.getItem(this.USER_KEY);

    if (!stored) {
      return null;
    }

    try {
      return JSON.parse(stored) as AuthUser;
    } catch {
      return null;
    }
  }


  /**
   * Reads the "exp" claim (milliseconds) of a JWT.
   */
  private readExpiry(token: string): number | null {

    try {

      const payload =
        token.split('.')[1];

      if (!payload) {
        return null;
      }

      const normalized =
        payload
          .replace(/-/g, '+')
          .replace(/_/g, '/');

      const decoded =
        decodeURIComponent(
          atob(normalized)
            .split('')
            .map(character =>
              '%' +
              ('00' + character.charCodeAt(0).toString(16))
                .slice(-2)
            )
            .join('')
        );

      const expiry =
        JSON.parse(decoded).exp;

      return typeof expiry === 'number'
        ? expiry * 1000
        : null;

    } catch {

      return null;
    }
  }
}
