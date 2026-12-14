import { NavItem } from "../../../../../shared/models/navigation.model";

/** One rail mode, computed once by the layout and passed down. Replaces the md/lg class juggling. */
export type RailMode = 'full' | 'icons' | 'phone';

export type StaffRoleKey = 'teacher' | 'admin' | 'assistant';

export interface NavSection {
  id: string;
  labelKey: string;
  items: NavItem[];
}