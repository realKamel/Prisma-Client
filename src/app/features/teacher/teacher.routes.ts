import { Route } from '@angular/router';
import { QuizScope } from '../../core/enums/quiz-scope';
import { AppRole } from '../../core/enums/role-enum';
import { policyGuard } from '../../core/guards/policy/policy-guard';
import { roleGuard } from '../../core/guards/role/role-guard';
import { PolicyEnum } from './pages/my-assistants/assistants.model';
import { unsavedChangesGuard } from './guards/Unsaved-changes.guard';

export const teacherRoutes: Route[] = [
  {
    path: '',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER] },
    title: 'TITLES.TEACHER_DASHBOARD',
    loadComponent: () =>
      import('./pages/new-teacher-dashboard/new-teacher-dashboard').then(
        (m) => m.NewTeacherDashboardComponent,
      ),
  },
  {
    path: 'my-courses',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER] },
    title: 'TITLES.MY_COURSES',
    loadComponent: () => import('./pages/my-courses/my-courses').then((m) => m.MyCourses),
  },
  {
    path: 'mylessons',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.MY_LESSONS',
    loadComponent: () =>
      import('./pages/teacher-lessons/teacher-lessons-component').then(
        (m) => m.TeacherLessonsComponent,
      ),
  },
  {
    path: 'mylessons/:lessonId/edit',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.EDIT_LESSON',
    loadComponent: () =>
      import('./pages/lesson-editor-page-component/lesson-editor-page-component').then(
        (m) => m.LessonEditorPageComponent,
      ),
  },
  {
    path: 'mylessons/add',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.ADD_LESSON',
    loadComponent: () =>
      import('./pages/lesson-editor-page-component/lesson-editor-page-component').then(
        (m) => m.LessonEditorPageComponent,
      ),
  },
  {
    path: 'mylessons/add2',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.ADD_LESSON',
    loadComponent: () =>
      import('./pages/add-lesson-page/add-lesson-page.component').then(
        (m) => m.AddLessonPageComponent,
      ),
  },
  {
    path: 'mylessons/:lessonId/status',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.LESSON_STATUS',
    loadComponent: () =>
      import('./pages/lesson-status-page/lesson-status-page').then(
        (m) => m.LessonStatusPageComponent,
      ),
  },
  {
    path: 'mylessons/upload-materials',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.UPLOAD_MATERIALS',
    loadComponent: () =>
      import('./pages/upload-materials-component/upload-materials-component').then(
        (m) => m.LessonUploadPageComponent,
      ),
  },
  // Grading section — first page + one flat sibling route per remaining tab.
  // Navigation between the pages lives in the sidebar's `grading` children.
  {
    path: 'grading',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanEvaluateStudents],
    },
    title: 'TITLES.MY_EXAMS',
    loadComponent: () =>
      import('./pages/teacher-exams/teacher-exams').then((m) => m.TeacherExamsComponent),
  },
  {
    path: 'grading/quiz',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanEvaluateStudents],
      scope: QuizScope.LessonQuiz,
    },
    title: 'TITLES.MY_EXAMS',
    loadComponent: () =>
      import('./pages/teacher-exams/quizzes-panel/quizzes-panel').then(
        (m) => m.QuizzesPanelComponent,
      ),
  },
  {
    path: 'grading/exam-results',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanEvaluateStudents],
      scope: QuizScope.ComprehensiveExam,
    },
    title: 'TITLES.MY_EXAMS',
    loadComponent: () =>
      import('./pages/teacher-exams/grading-panel/grading-panel').then(
        (m) => m.GradingPanelComponent,
      ),
  },
  {
    path: 'grading/quiz-results',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanEvaluateStudents],
      scope: QuizScope.LessonQuiz,
    },
    title: 'TITLES.MY_EXAMS',
    loadComponent: () =>
      import('./pages/teacher-exams/grading-panel/grading-panel').then(
        (m) => m.GradingPanelComponent,
      ),
  },
  {
    path: 'grading/assignments',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanEvaluateStudents],
    },
    title: 'TITLES.MY_EXAMS',
    loadComponent: () =>
      import('./pages/teacher-exams/assignments-panel/assignments-panel').then(
        (m) => m.AssignmentsPanelComponent,
      ),
  },
  {
    path: 'myfinances',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER, AppRole.ADMIN] },
    title: 'TITLES.MY_FINANCES',
    loadComponent: () =>
      import('./pages/finances-page-component/finances-page.component').then(
        (m) => m.FinancesPageComponent,
      ),
  },
  {
    path: 'mystudents',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.MY_STUDENTS',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-students').then(
        (m) => m.TeacherStudentsPageComponent,
      ),
  },
  {
    path: 'mypreference',
    canActivate: [roleGuard],
    data: { roles: [AppRole.ADMIN] },
    title: 'TITLES.MY_PREFERENCES',
    loadComponent: () =>
      import('./pages/teacher-preference/teacher-preference').then(
        (m) => m.TeacherPreferenceComponent,
      ),
  },
  {
    path: 'mycodes',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.MY_CODES',
    loadComponent: () =>
      import('./pages/teacher-code/teacher-codes').then((m) => m.TeacherCodesComponent),
  },
  {
    path: 'mycodes/generate-codes',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.GENERATE_CODES',
    loadComponent: () =>
      import('./pages/teacher-code/generate-codes/generate-codes').then(
        (m) => m.GenerateCodesComponent,
      ),
  },
  {
    path: 'mycodes/codes-batch/:id',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.CODES_BATCH',
    loadComponent: () =>
      import('./pages/teacher-code/code-batch/codes-batch').then((m) => m.CodesBatchComponent),
  },
  {
    path: 'mystudents/add',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.ADD_STUDENT',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-student-form/student-form').then(
        (m) => m.StudentFormComponent,
      ),
  },
  {
    path: 'mystudents/edit/:id',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.EDIT_STUDENT',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-student-form/student-form').then(
        (m) => m.StudentFormComponent,
      ),
  },
  {
    path: 'mystudents/grant',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.GRANT_LESSON',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-grant-lesson/grant-lesson').then(
        (m) => m.GrantLesson,
      ),
  },
  {
    path: 'mystudents/report',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanViewReports],
    },
    title: 'TITLES.SEND_REPORT',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-send-report/send-report').then(
        (m) => m.SendReportComponent,
      ),
  },
  // MUST be LAST among mystudents routes
  {
    path: 'mystudents/:id',
    canActivate: [roleGuard, policyGuard],
    data: {
      roles: [AppRole.TEACHER, AppRole.ASSISTANT],
      policies: [PolicyEnum.CanManageEnrollments],
    },
    title: 'TITLES.STUDENT_PROFILE_DETAIL',
    loadComponent: () =>
      import('./pages/teacher-students/teacher-student-profile/student-profile').then(
        (m) => m.StudentProfilePageComponent,
      ),
  },
  {
    path: 'my-assistants',
    canActivate: [roleGuard],
    data: { roles: [AppRole.TEACHER] },
    title: 'TITLES.MY_ASSISTANTS',
    loadComponent: () =>
      import('./pages/my-assistants/my-assistants').then((m) => m.MyAssistantsPageComponent),
  },
  {
    path: 'myprofile',
    title: 'TITLES.TEACHER_PUBLIC_PROFILE',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import('./pages/public-profile-page/public-profile-page').then((m) => m.PublicProfilePageComponent),
  },
  {
    path: 'myprofile/account',
    title: 'TITLES.TEACHER_ACCOUNT',
    loadComponent: () => import('./pages/public-profile-page/components/account-page/account-page').then((m) => m.AccountPageComponent),
  },
];
