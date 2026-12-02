import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';

import { AuthService, AuthUser } from '../../core/services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent {
  private readonly authService = inject(AuthService);

  get user(): AuthUser | null {
    return this.authService.getUser();
  }

  get displayName(): string {
    const savedName = document.documentElement.lang === 'ar'
      ? this.user?.nameArabic?.trim() || this.user?.name?.trim()
      : this.user?.name?.trim() || this.user?.nameArabic?.trim();
    if (savedName) {
      return savedName;
    }
    const localName = this.user?.email?.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
    return localName
      ? localName.replace(/\b\w/g, (letter) => letter.toUpperCase())
      : 'Account';
  }

  get roleLabel(): string {
    const role = this.user?.role?.trim();
    if (!role) {
      return 'User';
    }
    if (role.toUpperCase() === 'ADMIN') {
      return 'Administrator';
    }
    if (role.toUpperCase() === 'GM') {
      return 'General Manager';
    }
    return role.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}
