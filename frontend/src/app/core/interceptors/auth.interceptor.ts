import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';

import {
  inject
} from '@angular/core';

import { Router } from '@angular/router';

import {
  catchError,
  switchMap,
  throwError
} from 'rxjs';

import {
  AuthService
} from '../services/auth.service';


export const authInterceptor: HttpInterceptorFn =
  (req, next) => {

    const authService = inject(AuthService);
    const router = inject(Router);

    /*
     * Auth endpoints (login / refresh / logout) must never
     * trigger a refresh attempt of their own.
     */
    const isAuthEndpoint = req.url.includes('/api/auth/');


    /*
     * Access token is attached when available.
     *
     * withCredentials is always enabled so that the
     * browser can send the HttpOnly refresh cookie
     * when required.
     */
    const authorize = (accessToken: string | null) =>
      accessToken
        ? req.clone({
            setHeaders: {
              Authorization: `Bearer ${accessToken}`
            },
            withCredentials: true
          })
        : req.clone({
            withCredentials: true
          });


    const send = (accessToken: string | null) =>
      next(authorize(accessToken));


    /*
     * Ends the session for good and returns the
     * user to the login page. Guarded so that a
     * redirect can never fire twice, or while the
     * login page itself is open.
     */
    const endSession = () => {

      authService.clearSession();

      if (!router.url.startsWith('/login')) {

        router.navigate(['/login']);
      }
    };


    /*
     * Restores the session with the HttpOnly refresh
     * cookie, then replays the request once.
     */
    const recover = () =>
      authService
        .refreshToken()
        .pipe(

          switchMap(response =>
            send(response.token)
          ),


          catchError(refreshError => {

            /*
             * The refresh cookie is gone as well:
             * the session is over for good.
             */
            endSession();


            return throwError(() => refreshError);
          })

        );


    /*
     * The access token has already expired: refresh it
     * first instead of sending a request that is bound
     * to fail with 401 (and risk bouncing the user).
     */
    if (
      !isAuthEndpoint &&
      authService.isAuthenticated() &&
      authService.isTokenExpired()
    ) {

      return recover();
    }


    return send(
      authService.getToken()
    ).pipe(

      catchError((error: HttpErrorResponse) => {

        if (error.status === 403) {
          authService.permissionDenied$.next();
        }

        /*
         * Only an expired access token is recovered here.
         * Every other error is forwarded untouched.
         */
        if (error.status !== 401 || isAuthEndpoint) {

          return throwError(() => error);
        }


        return recover();

      })

    );
  };
