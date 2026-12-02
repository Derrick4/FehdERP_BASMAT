import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';

import { AppPreferences, AppPreferencesService } from '../../core/services/app-preferences.service';

type ThemeSetting = 'light' | 'dark';
type LanguageSetting = 'en' | 'ar';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit, OnDestroy {
  private readonly preferencesService = inject(AppPreferencesService);
  private preferencesSubscription?: Subscription;
  private loadSubscription?: Subscription;

  theme: ThemeSetting = 'light';
  language: LanguageSetting = 'en';
  showNotificationBadge = true;
  loading = true;
  loadError: string | null = null;

  ngOnInit(): void {
    this.preferencesSubscription = this.preferencesService.preferences$.subscribe((preferences) => {
      this.applyPreferences(preferences);
    });
    this.loadSubscription = this.preferencesService.load().subscribe({
      next: (preferences) => {
        this.applyPreferences(preferences);
        this.loading = false;
      },
      error: () => {
        this.loadError = 'Settings could not be loaded. Check your connection and try again.';
        this.loading = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.preferencesSubscription?.unsubscribe();
    this.loadSubscription?.unsubscribe();
  }

  setTheme(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== 'light' && value !== 'dark') {
      return;
    }
    this.theme = value;
    this.preferencesService.save('app.theme', value);
  }

  setLanguage(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== 'en' && value !== 'ar') {
      return;
    }
    this.language = value;
    this.preferencesService.save('app.language', value);
  }

  setNotificationBadge(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    this.showNotificationBadge = input.checked;
    this.preferencesService.save('app.notification-badge', input.checked ? 'enabled' : 'disabled');
  }

  private applyPreferences(preferences: AppPreferences): void {
    this.theme = preferences['app.theme'] === 'dark' ? 'dark' : 'light';
    this.language = preferences['app.language'] === 'ar' ? 'ar' : 'en';
    this.showNotificationBadge = preferences['app.notification-badge'] !== 'disabled';
  }
}
