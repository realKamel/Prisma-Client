export interface DashboardTeacher {
  name: string;
  supervisorName: string;
}

export interface KpiTile {
  id: string;
  value: number;
  delta: number;
  trend: 'up' | 'down' | 'flat';
}

export type ActivityAction = 'INSERT' | 'UPDATE' | 'DELETE' | 'SELECT' | 'OTHER';

export interface ActivityItem {
  id: number;
  action: ActivityAction;
  /** Upper-case translate key under ASSISTANT.DASHBOARD.ACTIVITY.TABLES */
  table: string;
  createdAt: Date;
}

export interface DashboardTask {
  id: string;
  count: number;
}

export interface AssistantDashboardData {
  teacher: DashboardTeacher;
  kpis: KpiTile[];
  tasks: DashboardTask[];
  activities: ActivityItem[];
}
// Only used by the unused permissions-card / quick-access components.
export interface Permission {
  id: string;
  label: string;
  sub: string;
  status: 'on' | 'restricted' | 'off';
}

export interface QuickAccessItem {
  id: string;
  label: string;
  icon: string;
  route: string;
  colorVar: string;
  iconColorVar: string;
}