import { bootstrapCardChecklist, bootstrapCloudUpload } from '@ng-icons/bootstrap-icons';
import {
  lucideBook,
  lucideBookOpenCheck,
  lucideClipboardList,
  lucideDollarSign,
  lucideFileText,
  lucideHistory,
  lucideLayers,
  lucideLayoutDashboard,
  lucideMail,
  lucideMessageCircleMore,
  lucideSettings,
  lucideSquarePen,
  lucideTrendingUp,
  lucideUserPlus,
  lucideUsers,
} from '@ng-icons/lucide';
import { phosphorPlusCircleBold } from '@ng-icons/phosphor-icons/bold';
import {
  phosphorBarcodeDuotone,
  phosphorUsersThreeDuotone,
} from '@ng-icons/phosphor-icons/duotone';
import { NavItem } from '../../../../../shared/models/navigation.model';
import { PolicyEnum } from '../../../../teacher/pages/my-assistants/assistants.model';
import { NavSection, StaffRoleKey } from './staff-nav.model';


/** Every icon the staff navigation can render. Pass to `provideIcons()` in each component that draws nav items. */
export const STAFF_NAV_ICONS = {
  bootstrapCardChecklist,
  bootstrapCloudUpload,
  lucideBook,
  lucideBookOpenCheck,
  lucideClipboardList,
  lucideDollarSign,
  lucideFileText,
  lucideHistory,
  lucideLayers,
  lucideLayoutDashboard,
  lucideMail,
  lucideMessageCircleMore,
  lucideSettings,
  lucideSquarePen,
  lucideTrendingUp,
  lucideUserPlus,
  lucideUsers,
  phosphorBarcodeDuotone,
  phosphorPlusCircleBold,
  phosphorUsersThreeDuotone,
};

/*
 * "Account & Security" and the profile page now live in the account menu, so they are
 * no longer nav items. Child routes are absolute (the old `mylessons/add` relative links
 * only worked because the sidebar happened to resolve against /dashboard).
 * Child ids must be unique within a role's list.
 */

const dashboard = (route: string): NavItem => ({
  id: 'dashboard',
  labelKey: 'SIDEBAR.DASHBOARD',
  route,
  icon: 'lucideLayoutDashboard',
});

const messages: NavItem = {
  id: 'messages',
  labelKey: 'SIDEBAR.MESSAGES',
  route: '/dashboard/messages',
  icon: 'lucideMessageCircleMore',
};

const lessons: NavItem = {
  id: 'lessons',
  labelKey: 'SIDEBAR.LESSONS.MENU',
  route: '/dashboard/mylessons',
  icon: 'lucideBook',
  children: [
    { id: 'lessons_all', labelKey: 'SIDEBAR.LESSONS.ALL_LESSONS', route: '/dashboard/mylessons', icon: 'lucideBook' },
    { id: 'lessons_add', labelKey: 'SIDEBAR.LESSONS.ADD_LESSON', route: '/dashboard/mylessons/add', icon: 'phosphorPlusCircleBold' },
    { id: 'upload_materials', labelKey: 'SIDEBAR.LESSONS.UPLOAD_MATERIALS', route: '/dashboard/mylessons/upload-materials', icon: 'bootstrapCloudUpload' },
  ],
};

const students = (permission?: PolicyEnum): NavItem => ({
  id: 'mystudents',
  labelKey: 'SIDEBAR.MY_STUDENTS.MENU',
  route: '/dashboard/mystudents',
  icon: 'lucideUsers',
  permission,
  children: [
    { id: 'mystudents_all', labelKey: 'SIDEBAR.MY_STUDENTS.ALL_STUDENTS', route: '/dashboard/mystudents', icon: 'lucideUsers' },
    { id: 'mystudents_add', labelKey: 'SIDEBAR.MY_STUDENTS.ADD_STUDENT', route: '/dashboard/mystudents/add', icon: 'phosphorPlusCircleBold' },
  ],
});

const codes = (permission?: PolicyEnum): NavItem => ({
  id: 'mycodes',
  labelKey: 'SIDEBAR.CODES.MENU',
  route: '/dashboard/mycodes',
  icon: 'phosphorBarcodeDuotone',
  permission,
  children: [
    { id: 'mycodes_all', labelKey: 'SIDEBAR.CODES.ALL_CODES', route: '/dashboard/mycodes', icon: 'phosphorBarcodeDuotone' },
    { id: 'mycodes_create', labelKey: 'SIDEBAR.CODES.CREATE_NEW_CODE', route: '/dashboard/mycodes/generate-codes', icon: 'phosphorPlusCircleBold' },
  ],
});

const exams = (permission?: PolicyEnum): NavItem => ({
  id: 'exams',
  labelKey: 'SIDEBAR.EXAMS',
  route: '/dashboard/grading',
  icon: 'lucideSquarePen',
  permission,
  children: [
    { id: 'grading_exams', labelKey: 'SIDEBAR.GRADING.EXAMS', route: '/dashboard/grading', icon: 'lucideSquarePen' },
    { id: 'grading_quizzes', labelKey: 'SIDEBAR.GRADING.QUIZZES', route: '/dashboard/grading/quiz', icon: 'lucideClipboardList' },
    { id: 'grading_exam_results', labelKey: 'SIDEBAR.GRADING.EXAM_RESULTS', route: '/dashboard/grading/exam-results', icon: 'lucideBookOpenCheck' },
    { id: 'grading_quiz_results', labelKey: 'SIDEBAR.GRADING.QUIZ_RESULTS', route: '/dashboard/grading/quiz-results', icon: 'lucideHistory' },
    { id: 'grading_assignments', labelKey: 'SIDEBAR.GRADING.ASSIGNMENTS', route: '/dashboard/grading/assignments', icon: 'lucideFileText' },
  ],
});

const sendReports = (permission?: PolicyEnum): NavItem => ({
  id: 'send-reports',
  labelKey: 'SIDEBAR.SEND_REPORTS',
  route: '/dashboard/mystudents/report',
  icon: 'lucideMail',
  permission,
});

const section = (id: string, items: NavItem[]): NavSection => ({
  id,
  labelKey: `SIDEBAR.SECTIONS.${id.toUpperCase()}`,
  items,
});

export const STAFF_NAV: Record<StaffRoleKey, NavSection[]> = {
  teacher: [
    section('overview', [dashboard('/dashboard'), messages]),
    section('teaching', [lessons, students(), codes(), exams()]),
    section('manage', [
      { id: 'finances', labelKey: 'SIDEBAR.FINANCES', route: '/dashboard/myfinances', icon: 'lucideTrendingUp' },
      { id: 'manage-assistants', labelKey: 'SIDEBAR.ASSISTANTS', route: '/dashboard/my-assistants', icon: 'lucideUserPlus' },
      sendReports(),
    ]),
  ],
  admin: [
    section('overview', [dashboard('/dashboard/admin'), messages]),
    section('manage', [
      {
        id: 'users',
        labelKey: 'SIDEBAR.USERS.TITLE',
        route: '/dashboard/users',
        icon: 'lucideUsers',
        children: [
          { id: 'users_all', labelKey: 'SIDEBAR.USERS.MENU', route: '/dashboard/users', icon: 'phosphorUsersThreeDuotone' },
          { id: 'users_add', labelKey: 'SIDEBAR.USERS.ADD', route: '/dashboard/users/add', icon: 'lucideUserPlus' },
        ],
      },
      { id: 'activity-log', labelKey: 'SIDEBAR.ACTIVITY_LOG', route: '/dashboard/activity-log', icon: 'lucideFileText' },
      { id: 'finance', labelKey: 'SIDEBAR.FINANCE', route: '/dashboard/myfinances', icon: 'lucideDollarSign' },
      { id: 'subscription-management', labelKey: 'SIDEBAR.SUBSCRIPTION_MANAGEMENT', route: '/dashboard/subscriptions', icon: 'bootstrapCardChecklist' },
      { id: 'settings', labelKey: 'SIDEBAR.SETTINGS', route: '/dashboard/mypreference', icon: 'lucideSettings' },
    ]),
  ],
  assistant: [
    section('overview', [dashboard('/dashboard/assistant'), messages]),
    section('work', [
      students(PolicyEnum.CanManageEnrollments),
      codes(PolicyEnum.CanManageEnrollments),
      { id: 'manage-content', labelKey: 'SIDEBAR.CONTENT', route: '/dashboard/lessons', icon: 'lucideLayers', permission: PolicyEnum.CanManageContent },
      exams(PolicyEnum.CanEvaluateStudents),
      sendReports(PolicyEnum.CanViewReports),
      { id: 'assistant-activity-log', labelKey: 'SIDEBAR.ACTIVITY_LOG', route: '/dashboard/myactivity-log', icon: 'lucideFileText' },
    ]),
  ],
};