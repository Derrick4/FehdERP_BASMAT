import { Component, inject } from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  CommonModule
} from '@angular/common';

import {
  Router
} from '@angular/router';

import {
  AuthService
} from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,

  imports: [
    CommonModule,
    ReactiveFormsModule
  ],

  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  isLoading = false;
  serverError = '';

  readonly demoAccounts = environment.demoAccounts;

  selectedDemoEmail = this.demoAccounts.find(account => !account.disabled && account.password)?.email ?? '';

  loginForm = this.fb.nonNullable.group({

    email: [
      this.demoAccounts.find(account => !account.disabled && account.password)?.email ?? '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(100)
      ]
    ],

    password: [
      this.demoAccounts.find(account => !account.disabled && account.password)?.password ?? '',
      [
        Validators.required,
        Validators.maxLength(100)
      ]
    ],

    remember: [true]

  });

  get email() {
    return this.loginForm.controls.email;
  }

  get password() {
    return this.loginForm.controls.password;
  }

  selectDemoAccount(account: typeof this.demoAccounts[number]): void {
    if (account.disabled || !account.password) {
      return;
    }

    this.selectedDemoEmail = account.email;
    this.serverError = '';
    this.loginForm.patchValue({
      email: account.email,
      password: account.password
    });
    this.loginForm.markAsPristine();
    this.loginForm.markAsUntouched();
  }

  onSubmit(): void {

    this.serverError = '';

    if (this.loginForm.invalid) {

      this.loginForm.markAllAsTouched();

      return;
    }

    this.isLoading = true;

    const loginData = this.loginForm.getRawValue();

    this.authService.login(loginData).subscribe({

      next: () => {

        this.isLoading = false;

        this.router.navigate(['/dashboard']);

      },

      error: (error) => {

        this.isLoading = false;

        if (error.status === 401) {

          this.serverError =
            'Incorrect email or password.';

        } else if (error.status === 0) {

          this.serverError =
            'Unable to contact the server.';

        } else {

          this.serverError =
            'An error occurred. Please try again.';
        }
      }

    });
  }
}