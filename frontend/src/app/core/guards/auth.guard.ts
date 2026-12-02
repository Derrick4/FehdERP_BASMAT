import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router
} from '@angular/router';

import {
  catchError,
  map,
  of
} from 'rxjs';

import { AuthService } from '../services/auth.service';


export const authGuard: CanActivateFn =
  () => {

    const authService = inject(AuthService);
    const router = inject(Router);


    /*
     * A stored, still-valid access token exists:
     * allow navigation immediately.
     *
     * This is the normal path after a page reload,
     * because the token is restored from sessionStorage.
     */
    if (
      authService.isAuthenticated() &&
      !authService.isTokenExpired()
    ) {

      return true;
    }


    /*
     * No usable access token.
     *
     * Try to restore the session using the
     * HttpOnly refresh-token cookie.
     */
    return authService
      .refreshToken()
      .pipe(

        /*
         * Refresh succeeded.
         * AuthService has restored:
         *
         * - accessToken
         * - currentUser
         */
        map(() => true),


        /*
         * Refresh failed.
         *
         * No valid refresh cookie/session,
         * so send the user to login.
         */
        catchError(() => {

          authService.clearSession();

          return of(
            router.createUrlTree(['/login'])
          );
        })

      );
  };
