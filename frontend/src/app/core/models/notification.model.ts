export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  severity: 'critical' | 'warning' | 'info';
  route: string;
  read: boolean;
}
