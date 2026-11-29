import {
  ActivityAction,
  ActivityItem,
  AssistantDashboardData,
  KpiTile,
} from './assistant-dashboard.model';

interface ApiKpiTile {
  id: string;
  value: number;
  delta: number;
  trend: 'up' | 'down' | 'flat';
}

interface ApiActivityItem {
  id: number;
  action: string;
  tableName: string;
  createdAt: string;
}

export interface ApiAssistantDashboardResponse {
  teacher: { name: string; supervisorName: string };
  kpis: ApiKpiTile[];
  tasks: { id: string; count: number }[];
  activities: ApiActivityItem[];
}

const ACTIONS: Record<string, ActivityAction> = {
  insert: 'INSERT',
  create: 'INSERT',
  update: 'UPDATE',
  delete: 'DELETE',
  select: 'SELECT',
};

const TABLES = new Set([
  'academicyear',
  'academicyearlesson',
  'academicyearteacher',
  'assignment',
  'assignmentsubmission',
  'attemptanswer',
  'choice',
  'enrollment',
  'lesson',
  'lessonmaterial',
  'payment',
  'question',
  'questionlessonquiz',
  'quiz',
  'quizattempt',
  'redeemcode',
  'report',
  'section',
  'sectionprogress',
  'user',
]);

export function mapDashboardResponse(api: ApiAssistantDashboardResponse): AssistantDashboardData {
  return {
    teacher: api.teacher,
    kpis: api.kpis satisfies KpiTile[],
    activities: api.activities.map(
      (a): ActivityItem => ({
        id: a.id,
        action: ACTIONS[a.action.toLowerCase()] ?? 'OTHER',
        table: toTableKey(a.tableName),
        createdAt: new Date(a.createdAt),
      }),
    ),
    tasks: api.tasks,
  };
}

function toTableKey(name: string): string {
  const t = name.toLowerCase();
  const singular = t.endsWith('s') ? t.slice(0, -1) : t;
  const key = TABLES.has(t) ? t : TABLES.has(singular) ? singular : null;
  return key ? key.toUpperCase() : 'OTHER';
}