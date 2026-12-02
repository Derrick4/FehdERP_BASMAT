/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { environment as appEnvironment } from '../../../environments/environment';
import { environment as developmentEnvironment } from '../../../environments/environment.development';

import { LoginComponent } from './login.component';

const productionDemoAccounts = appEnvironment.demoAccounts;

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let httpTestingController: HttpTestingController;
  let navigate: jasmine.Spy;

  beforeEach(async () => {
    appEnvironment.demoAccounts = developmentEnvironment.demoAccounts;
    navigate = jasmine.createSpy('navigate');
    await TestBed.configureTestingModule({
      imports: [LoginComponent, HttpClientTestingModule],
      providers: [
        { provide: Router, useValue: { navigate } }
      ]
    })
    .compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTestingController.verify();
    TestBed.inject(AuthService).clearSession();
    appEnvironment.demoAccounts = [];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('hides quick demo cards when the production environment has no demo accounts', () => {
    appEnvironment.demoAccounts = productionDemoAccounts;
    const productionFixture = TestBed.createComponent(LoginComponent);
    productionFixture.detectChanges();

    expect(productionDemoAccounts).toEqual([]);
    expect(productionFixture.nativeElement.querySelector('.demo-section')).toBeNull();

    productionFixture.destroy();
  });

  it('fills both login fields when an active demo account is selected', () => {
    const buttons = fixture.nativeElement.querySelectorAll('.demo-card') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(component.demoAccounts.length);

    component.demoAccounts.forEach((account, index) => {
      if (account.disabled) {
        expect(buttons[index].disabled).toBeTrue();
        expect(buttons[index].textContent).toContain(account.statusLabel);
        return;
      }

      buttons[index].click();
      fixture.detectChanges();

      expect(component.loginForm.getRawValue()).toEqual({
        email: account.email,
        password: account.password ?? '',
        remember: true
      });
      expect(buttons[index].getAttribute('aria-pressed')).toBe('true');
    });
  });

  it('does not populate credentials for the pending Procurement account', () => {
    const pendingAccount = component.demoAccounts.find(account => account.disabled);
    const pendingButton = fixture.nativeElement.querySelector(
      '.demo-card[disabled]'
    ) as HTMLButtonElement;

    expect(pendingAccount?.email).toBe('procurement@basmat.sa');
    expect(pendingAccount?.password).toBeUndefined();
    expect(pendingButton.disabled).toBeTrue();

    if (!pendingAccount) {
      throw new Error('Pending Procurement account is missing from quick access.');
    }

    component.selectDemoAccount(pendingAccount);

    expect(component.loginForm.getRawValue().email).not.toBe(pendingAccount?.email);
  });

  it('submits the selected demo credentials to the backend and navigates after login', () => {
    component.selectDemoAccount(component.demoAccounts[1]);

    component.onSubmit();

    const request = httpTestingController.expectOne('http://localhost:8080/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'gm@basmat.sa',
      password: 'gm123',
      remember: true
    });

    request.flush({
      token: 'demo-access-token',
      email: 'gm@basmat.sa',
      role: 'GM'
    });

    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
