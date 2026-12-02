import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';

import { AppPreferences, AppPreferencesService } from '../../core/services/app-preferences.service';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  let fixture: ComponentFixture<SettingsComponent>;
  let preferences: BehaviorSubject<AppPreferences>;
  let savePreference: jasmine.Spy;

  beforeEach(async () => {
    preferences = new BehaviorSubject<AppPreferences>({
      'app.theme': 'dark',
      'app.language': 'ar',
      'app.notification-badge': 'disabled'
    });
    savePreference = jasmine.createSpy('save').and.callFake((key: string, value: string) => {
      preferences.next({ ...preferences.value, [key]: value });
    });

    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [{
        provide: AppPreferencesService,
        useValue: {
          preferences$: preferences.asObservable(),
          load: () => of(preferences.value),
          save: savePreference
        }
      }]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
  });

  it('loads the signed-in user settings into the controls', () => {
    const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
    const notifications = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;

    expect(selects[0].value).toBe('dark');
    expect(selects[1].value).toBe('ar');
    expect(notifications.checked).toBeFalse();
  });

  it('persists workspace-wide appearance, direction, and notification settings', () => {
    const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'light';
    selects[0].dispatchEvent(new Event('change'));
    selects[1].value = 'en';
    selects[1].dispatchEvent(new Event('change'));

    const notifications = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    notifications.checked = true;
    notifications.dispatchEvent(new Event('change'));

    expect(savePreference).toHaveBeenCalledWith('app.theme', 'light');
    expect(savePreference).toHaveBeenCalledWith('app.language', 'en');
    expect(savePreference).toHaveBeenCalledWith('app.notification-badge', 'enabled');
  });
});
