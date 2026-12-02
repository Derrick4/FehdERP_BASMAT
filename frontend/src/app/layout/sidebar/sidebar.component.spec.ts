import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            getUser: () => ({ email: 'finance@basmat.sa', role: 'FINANCE' })
          }
        }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('emits main-menu selections so the active module can return to its first page', () => {
    const selectionSpy = spyOn(component.mainMenuSelected, 'emit');

    component.selectMainMenuItem('/human-resources');

    expect(selectionSpy).toHaveBeenCalledWith('/human-resources');
  });

  it('hides Users & Roles for roles without user management access', () => {
    expect(component.menuItems.some(item => item.route === '/users-roles')).toBeFalse();
  });

  it('keeps Profile and Settings in the fixed utility navigation', () => {
    const utilityLinks = Array.from(
      fixture.nativeElement.querySelectorAll('.sidebar-utility .menu-item')
    ) as HTMLAnchorElement[];

    expect(utilityLinks.map(link => link.querySelector('.menu-label')?.textContent?.trim()))
      .toEqual(['Profile', 'Settings']);
    expect(utilityLinks[0].getAttribute('href')).toBe('/profile');
    expect(utilityLinks[1].getAttribute('href')).toBe('/settings');
  });
});
