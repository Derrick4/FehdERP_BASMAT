import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [

  // Default route
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },

  // Login page
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component')
        .then(m => m.LoginComponent)
  },

  // Protected ERP layout
  {
    path: '',
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component')
        .then(m => m.MainLayoutComponent),
    canActivate: [authGuard],

    children: [

      // Dashboard
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component')
            .then(m => m.DashboardComponent)
      },

      // Users & Roles
      {
        path: 'users-roles',
        loadComponent: () =>
          import('./pages/users-roles/users-roles.component')
            .then(m => m.UsersRolesComponent)
      },

      // Tenders & Bidding
      {
        path: 'tenders',
        loadComponent: () =>
          import('./pages/tenders/tenders.component')
            .then(m => m.TendersComponent)
      },

      // Construction Sites
      {
        path: 'construction-sites',
        loadComponent: () =>
          import('./pages/construction-sites/construction-sites.component')
            .then(m => m.ConstructionSitesComponent)
      },

      // Invoices & Collections
      {
        path: 'invoices',
        loadComponent: () =>
          import('./pages/invoices/invoices.component')
            .then(m => m.InvoicesComponent)
      },

      // Human Resources
      {
        path: 'human-resources',
        loadComponent: () =>
          import('./pages/human-resources/human-resources.component')
            .then(m => m.HumanResourcesComponent)
      },

      // AI Smart Assistant
      {
        path: 'ai-assistant',
        loadComponent: () =>
          import('./pages/ai-assistant/ai-assistant.component')
            .then(m => m.AiAssistantComponent)
      },

      {
        path: 'profile',
        loadComponent: () =>
          import('./pages/profile/profile.component')
            .then(m => m.ProfileComponent)
      },

      {
        path: 'settings',
        loadComponent: () =>
          import('./pages/settings/settings.component')
            .then(m => m.SettingsComponent)
      }

    ]
  },

  // Unknown routes
  {
    path: '**',
    redirectTo: 'login'
  }

];
