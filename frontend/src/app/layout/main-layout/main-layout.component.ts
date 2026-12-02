import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { EMPTY, Subscription, catchError, exhaustMap, timer } from 'rxjs';

import { AuthService, AuthUser } from '../../core/services/auth.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { AppNotification } from '../../core/models/notification.model';
import { NotificationsService } from '../../core/services/notifications.service';
import { getFallbackProfileAvatar } from '../../core/utils/profile-avatar';
import { SidebarComponent } from '../sidebar/sidebar.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterOutlet,
    SidebarComponent
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit, OnDestroy {

  private readonly authService = inject(AuthService);
  private readonly appPreferencesService = inject(AppPreferencesService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly router = inject(Router);
  private preferenceErrorSubscription?: Subscription;
  private appPreferencesSubscription?: Subscription;
  private notificationRefreshSubscription?: Subscription;
  private notificationRequestSubscription?: Subscription;
  private profilePictureSubscription?: Subscription;
  @ViewChild(RouterOutlet) private routerOutlet?: RouterOutlet;

  user: AuthUser | null = this.authService.getUser();
  profilePictureUrl: string | null = getFallbackProfileAvatar(this.user?.email);
  appPreferences: Record<string, string> = {};
  preferenceError: string | null = null;
  permissionDenied = false;
  profileMenuOpen = false;
  notificationsOpen = false;
  notifications: AppNotification[] = [];
  notificationsLoading = false;
  notificationsBusy = false;
  notificationError: string | null = null;
  profileDataError: string | null = null;
  private permissionDeniedSubscription?: Subscription;

  get userDisplayName(): string {
    const savedName = document.documentElement.lang === 'ar'
      ? this.user?.nameArabic?.trim() || this.user?.name?.trim()
      : this.user?.name?.trim() || this.user?.nameArabic?.trim();
    if (savedName) {
      return savedName;
    }
    const localName = this.user?.email?.split('@')[0]?.replace(/[._]+/g, ' ').trim();
    return localName
      ? localName.replace(/\b\w/g, (letter) => letter.toUpperCase())
      : 'Account';
  }

  get userInitials(): string {
    return this.userDisplayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  get userRoleLabel(): string {
    const role = this.user?.role?.trim();
    if (!role) {
      return 'User';
    }
    if (role.toUpperCase() === 'ADMIN') {
      return 'Admin';
    }
    if (role.toUpperCase() === 'GM') {
      return 'General Manager';
    }
    return role.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  get canManageUsers(): boolean {
    return ['ADMIN', 'GM'].includes(this.user?.role?.trim().toUpperCase() ?? '');
  }

  get languageLabel(): string {
    return this.appPreferences['app.language'] === 'ar' ? 'العربية (RTL)' : 'English (LTR)';
  }

  get showNotificationBadge(): boolean {
    return this.appPreferences['app.notification-badge'] !== 'disabled';
  }

  get unreadNotificationCount(): number {
    return this.notifications.filter(notification => !notification.read).length;
  }

  ngOnInit(): void {
    this.preferenceErrorSubscription = this.appPreferencesService.error$.subscribe(
      message => this.preferenceError = message
    );
    this.permissionDeniedSubscription = this.authService.permissionDenied$.subscribe(() => {
      this.permissionDenied = true;
    });
    this.appPreferencesSubscription = this.appPreferencesService.preferences$.subscribe((preferences) => {
      this.appPreferences = preferences;
      this.applyWorkspacePreferences(preferences);
    });
    this.appPreferencesService.load().subscribe({ error: () => {} });
    this.authService.loadCurrentUser().subscribe({
      next: user => {
        this.user = user;
        this.profileDataError = null;
        this.loadProfilePicture(user);
      },
      error: () => {
        this.profileDataError = 'Account details could not be loaded.';
      }
    });
    this.notificationRefreshSubscription = timer(0, 60_000).pipe(
      exhaustMap(() => this.notificationsService.getNotifications().pipe(
        catchError(() => {
          this.notificationError = 'Notifications could not be loaded. Please try again.';
          return EMPTY;
        })
      ))
    ).subscribe(notifications => {
      this.notifications = notifications;
      this.notificationError = null;
      this.notificationsLoading = false;
    });
  }

  ngOnDestroy(): void {
    this.preferenceErrorSubscription?.unsubscribe();
    this.permissionDeniedSubscription?.unsubscribe();
    this.appPreferencesSubscription?.unsubscribe();
    this.notificationRefreshSubscription?.unsubscribe();
    this.notificationRequestSubscription?.unsubscribe();
    this.profilePictureSubscription?.unsubscribe();
    this.clearProfilePictureUrl();
  }

  private loadProfilePicture(user: AuthUser): void {
    this.profilePictureSubscription?.unsubscribe();
    this.clearProfilePictureUrl();
    this.profilePictureUrl = user.email ? getFallbackProfileAvatar(user.email) : null;
    if (!user.hasProfilePicture) {
      return;
    }

    this.profilePictureSubscription = this.authService.getCurrentUserProfilePicture().subscribe({
      next: picture => {
        if (!picture.type.startsWith('image/')) {
          this.profileDataError = 'The profile picture returned by the server is invalid.';
          return;
        }
        this.profilePictureUrl = URL.createObjectURL(picture);
      },
      error: () => {
        this.profileDataError = 'Profile picture could not be loaded.';
      }
    });
  }

  private clearProfilePictureUrl(): void {
    if (this.profilePictureUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(this.profilePictureUrl);
    }
    this.profilePictureUrl = null;
  }

  @HostListener('document:click')
  closeMenus(): void {
    this.profileMenuOpen = false;
    this.notificationsOpen = false;
  }

  closeProfileMenu(): void {
    this.profileMenuOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenus();
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen = !this.profileMenuOpen;
    this.notificationsOpen = false;
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
    this.profileMenuOpen = false;
    if (this.notificationsOpen) {
      this.refreshNotifications();
    }
  }

  refreshNotifications(): void {
    this.notificationsLoading = this.notifications.length === 0;
    this.notificationRequestSubscription?.unsubscribe();
    this.notificationRequestSubscription = this.notificationsService.getNotifications().subscribe({
      next: notifications => {
        this.notifications = notifications;
        this.notificationError = null;
        this.notificationsLoading = false;
      },
      error: () => {
        this.notificationError = 'Notifications could not be loaded. Please try again.';
        this.notificationsLoading = false;
      }
    });
  }

  openNotification(notification: AppNotification): void {
    this.notificationsOpen = false;
    if (!notification.read) {
      this.notificationsService.markRead(notification.id).subscribe({
        next: () => {
          this.notifications = this.notifications.map(item =>
            item.id === notification.id ? { ...item, read: true } : item
          );
          this.notificationError = null;
        },
        error: () => {
          this.notificationError = 'This alert could not be marked as read.';
        }
      });
    }
  }

  markAllNotificationsRead(): void {
    if (this.unreadNotificationCount === 0 || this.notificationsBusy) {
      return;
    }
    this.notificationsBusy = true;
    this.notificationsService.markAllRead().subscribe({
      next: () => {
        this.notifications = this.notifications.map(notification => ({ ...notification, read: true }));
        this.notificationsBusy = false;
        this.notificationError = null;
      },
      error: () => {
        this.notificationError = 'Alerts could not be marked as read. Please try again.';
        this.notificationsBusy = false;
      }
    });
  }

  notificationIcon(notification: AppNotification): string {
    if (notification.id.startsWith('hr-') || notification.id.startsWith('onboarding-')) {
      return 'badge';
    }
    if (notification.id.startsWith('invoice-')) {
      return 'payments';
    }
    if (notification.id.startsWith('project-')) {
      return 'engineering';
    }
    return 'gavel';
  }

  openSettings(): void {
    this.router.navigate(['/settings']);
  }

  retryPreferenceSave(): void {
    this.appPreferencesService.retry();
  }

  handleMainMenuSelected(route: string): void {
    const pageContent = document.querySelector<HTMLElement>('.page-content');
    if (pageContent) pageContent.scrollTop = 0;
    const currentRoute = this.router.url.split('?')[0].replace(/\/+$/, '') || '/';
    if (currentRoute !== route) return;

    const activePage = this.routerOutlet?.component as { resetToFirstPage?: () => void } | null;
    activePage?.resetToFirstPage?.();
  }


  logout(): void {
    this.closeMenus();
    this.authService.logout().subscribe({
      next: () => {
        this.router.navigate(['/login']);
      },
      error: () => {
        this.router.navigate(['/login']);
      }
    });

  }

  private applyWorkspacePreferences(preferences: Record<string, string>): void {
    const language = preferences['app.language'] === 'ar' ? 'ar' : 'en';
    const theme = preferences['app.theme'] === 'dark' ? 'dark' : 'light';
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset['theme'] = theme;
  }

}