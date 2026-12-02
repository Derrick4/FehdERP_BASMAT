import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { AppNotification } from '../../core/models/notification.model';
import { BehaviorSubject, of, Subject } from 'rxjs';

import { MainLayoutComponent } from './main-layout.component';

describe('MainLayoutComponent', () => {
  let component: MainLayoutComponent;
  let fixture: ComponentFixture<MainLayoutComponent>;
  const preferencesSubject = new BehaviorSubject<Record<string, string>>({});
  const notificationsSubject = new BehaviorSubject<AppNotification[]>([]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            getUser: () => ({
              email: 'admin@basmat.sa',
              role: 'ADMIN',
              name: 'Ahmed Al-Otaibi',
              department: 'IT & Security'
            }),
            loadCurrentUser: () => of({
              email: 'admin@basmat.sa',
              role: 'ADMIN',
              name: 'Ahmed Al-Otaibi',
              department: 'IT & Security'
            }),
            permissionDenied$: new Subject<void>()
          }
        },
        {
          provide: AppPreferencesService,
          useValue: {
            load: () => of({}),
            error$: of(null),
            preferences$: preferencesSubject.asObservable()
          }
        },
        {
          provide: NotificationsService,
          useValue: {
            getNotifications: () => notificationsSubject.asObservable(),
            markRead: () => of(void 0),
            markAllRead: () => of(void 0)
          }
        }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the top menu attached to the viewport while scrolling', () => {
    const topbar = fixture.nativeElement.querySelector('.topbar') as HTMLElement;

    expect(getComputedStyle(topbar).position).toBe('sticky');
    expect(getComputedStyle(topbar).top).toBe('0px');
  });

  it('should show account details and authorized links in the profile dropdown', () => {
    const trigger = fixture.nativeElement.querySelector('.user-profile') as HTMLButtonElement;
    expect(trigger.textContent).toContain('Ahmed Al-Otaibi');
    expect(trigger.textContent).toContain('Admin');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    const avatar = trigger.querySelector('img.avatar') as HTMLImageElement;
    expect(avatar).toBeTruthy();
    expect(avatar.src).toBe('https://i.pravatar.cc/150?img=12');

    trigger.click();
    fixture.detectChanges();

    const menu = fixture.nativeElement.querySelector('.profile-menu') as HTMLElement;
    expect(menu.textContent).toContain('admin@basmat.sa');
    expect(menu.textContent).toContain('IT & Security');
    expect(menu.textContent).toContain('Admin');
    const menuLinks = Array.from(menu.querySelectorAll('.profile-menu-link-label'))
      .map((link) => link.textContent?.trim());
    expect(menuLinks).toContain('Users & Role Management');
    expect(menuLinks).toContain('AI Executive Controls');
    expect(menu.querySelector('.profile-sign-out')?.textContent).toContain('Sign Out / Switch Account');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.profile-menu')).toBeNull();
  });

  it('applies saved workspace language, theme, and notification preferences', () => {
    preferencesSubject.next({
      'app.language': 'ar',
      'app.theme': 'dark',
      'app.notification-badge': 'disabled'
    });
    fixture.detectChanges();

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(getComputedStyle(fixture.nativeElement.querySelector('.app-layout')).backgroundColor)
      .toBe('rgb(11, 18, 32)');
    expect(getComputedStyle(fixture.nativeElement.querySelector('.topbar')).backgroundColor)
      .toBe('rgb(21, 34, 56)');
    expect(fixture.nativeElement.querySelector('.notification-count')).toBeNull();
    expect(fixture.nativeElement.querySelector('.lang-btn')?.textContent).toContain('العربية (RTL)');

    preferencesSubject.next({});
    fixture.detectChanges();
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(getComputedStyle(fixture.nativeElement.querySelector('.app-layout')).backgroundColor)
      .toBe('rgb(248, 250, 252)');
  });

  it('shows live unread alerts and lets the user mark all as read', () => {
    notificationsSubject.next([
      {
        id: 'invoice-due-INV-1-2026-12-03',
        title: 'Invoice due in 2d: INV-1',
        message: 'Project Alpha · submitted',
        date: '2026-12-03',
        severity: 'warning',
        route: '/invoices',
        read: false
      }
    ]);
    component.refreshNotifications();
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('.notification-count') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('1');

    (fixture.nativeElement.querySelector('.icon-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.notification-menu')?.textContent).toContain('Invoice due in 2d');

    (fixture.nativeElement.querySelector('.mark-all-read') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.notification-count')).toBeNull();
    expect(fixture.nativeElement.querySelector('.notification-item')?.classList.contains('is-read')).toBe(true);
  });
});
