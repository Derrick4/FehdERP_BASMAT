import { DemoAccountCredential } from './environment.model';

export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080/api',
  demoAccounts: [
    {
      label: 'System Admin',
      email: 'admin@basmat.sa',
      password: 'admin123',
      roleClass: 'admin-role'
    },
    {
      label: 'General Manager',
      email: 'gm@basmat.sa',
      password: 'gm123',
      roleClass: 'gm-role'
    },
    {
      label: 'Finance Manager',
      email: 'finance@basmat.sa',
      password: 'finance123',
      roleClass: 'finance-role'
    },
    {
      label: 'Project Manager',
      email: 'pm@basmat.sa',
      password: 'pm123',
      roleClass: 'project-role'
    },
    {
      label: 'Accountant',
      email: 'accountant@basmat.sa',
      password: 'accountant123',
      roleClass: 'accountant-role'
    },
    {
      label: 'Site Engineer',
      email: 'site@basmat.sa',
      password: 'site123',
      roleClass: 'engineer-role'
    },
    {
      label: 'Procurement',
      email: 'procurement@basmat.sa',
      roleClass: 'procurement-role',
      disabled: true,
      statusLabel: 'Pending approval'
    }
  ] satisfies DemoAccountCredential[]
};
