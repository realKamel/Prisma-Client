export type AreaKey = 'enrollments' | 'content' | 'evaluation' | 'reports';
export type FilterKey = 'all' | AreaKey;

export interface LogEntry {
  id: number;
  area: AreaKey;
  entity: string;
  action: string | null;
  student: string | null;
  grade: string | null;
  time: string;
}