import { DemoAccountCredential } from './environment.model';

export const environment = {
  production: true,
  apiUrl: 'http://localhost:8080/api',
  demoAccounts: [] as DemoAccountCredential[]
};
