import { Component, EventEmitter, Output, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
  private readonly authService = inject(AuthService);

  @Output() mainMenuSelected = new EventEmitter<string>();

  menuItems: MenuItem[] = [

    {
      label: 'Dashboard',
      icon: 'dashboard',
      route: '/dashboard'
    },

    {
      label: 'Tenders & Bidding',
      icon: 'gavel',
      route: '/tenders'
    },

    {
      label: 'Construction Sites',
      icon: 'construction',
      route: '/construction-sites'
    },

    {
      label: 'Invoices & Collections',
      icon: 'receipt_long',
      route: '/invoices'
    },

    {
      label: 'Users & Roles',
      icon: 'manage_accounts',
      route: '/users-roles'
    },

    {
      label: 'Human Resources',
      icon: 'groups',
      route: '/human-resources'
    },

    {
      label: 'AI Smart Assistant',
      icon: 'auto_awesome',
      route: '/ai-assistant'
    }

  ].filter(item => item.route !== '/users-roles'
    || ['ADMIN', 'GM'].includes(this.authService.getUser()?.role?.trim().toUpperCase() ?? ''));

  readonly utilityItems: MenuItem[] = [
    { label: 'Profile', icon: 'account_circle', route: '/profile' },
    { label: 'Settings', icon: 'settings', route: '/settings' }
  ];

  collapsed = false;

  selectMainMenuItem(route: string): void {
    this.mainMenuSelected.emit(route);
  }

  toggleCollapse(): void {
    this.collapsed = !this.collapsed;
  }

}