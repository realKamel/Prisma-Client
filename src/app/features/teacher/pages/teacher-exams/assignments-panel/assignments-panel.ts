import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  debounced,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown } from '@ng-icons/lucide';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { map } from 'rxjs';
import { CountUpDirective } from '../../../../../shared/directives/count-up/count-up.directive';
import { studentInitials } from '../../../../../shared/pipes/arabic-numerals/arabic-numerals';
import { buildPagesArray, totalPages } from '../../../../../utils/pagination.utils';
import { Pagination } from '../../../../common/components/pagination/pagination';
import {
  AssignmentStatus,
  AssignmentSubmissionListItem,
} from '../../../models/assignment-model';
import { AssignmentGradeSubmitEvent } from '../../../models/teacher-exams-model';
import { AssignmentGradingComponent } from '../assignment-grading/assignment-grading';
import { GradingHeaderComponent } from '../grading-header/grading-header';
import { AssignmentService } from '../services/assignments.service';
import { StorageService } from '../services/storage.service';
import { TeacherExamsStore } from '../teacher-exams-store';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

type AssignmentStatusFilter = 'all' | AssignmentStatus;

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;

/**
 * Lists assignment submissions, owns the assignment grading modal and this
 * tab's KPI strip.
 */
@Component({
  selector: 'app-assignments-panel',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    NgIcon,
    NgmMotionDirective,
    Pagination,
    AssignmentGradingComponent,
    GradingHeaderComponent,
    CountUpDirective,
    TranslatePipe
  ],
  templateUrl: './assignments-panel.html',
  providers: [DecimalPipe],
  viewProviders: [provideIcons({ lucideChevronDown })],
  host: { '(document:keydown.escape)': 'closeAssignmentGradingWorkspace()' },
})
export class AssignmentsPanelComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly assignmentSvc = inject(AssignmentService);
  private readonly storageSvc = inject(StorageService);
  private readonly store = inject(TeacherExamsStore);
  private readonly translate = inject(TranslateService);

  protected readonly initials = studentInitials;

  // ── filters ────────────────────────────────────────────────────
  protected readonly searchQuery = signal('');
  protected readonly lessonFilter = signal<number | null>(null);
  protected readonly statusFilter = signal<AssignmentStatusFilter>('all');
  protected readonly page = signal(1);

  /** Debounced mirror of {@link searchQuery} that the request actually reads. */
  private readonly appliedSearch = signal('');
  private readonly debouncedSearch = debounced(this.searchQuery, SEARCH_DEBOUNCE_MS);

protected readonly tableHeaders = [
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.STUDENT_NAME',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.LESSON',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.FILE',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.SUBMITTED_AT',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.SCORE',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.STATUS',
  'TEACHER.ASSIGNMENTS.PANEL.TABLE.HEADERS.ACTIONS',
];

  // ── data ───────────────────────────────────────────────────────
  protected readonly assignmentsResource = rxResource({
    params: () => ({
      page: this.page(),
      search: this.appliedSearch(),
      lessonId: this.lessonFilter(),
      status: this.statusFilter(),
    }),
    stream: ({ params }) =>
      this.assignmentSvc.getAssignmentSubmissions(
        params.page,
        params.search,
        params.lessonId ?? undefined,
        params.status,
      ),
  });

  protected readonly assignments = computed<AssignmentSubmissionListItem[]>(
    () => this.assignmentsResource.value()?.items ?? [],
  );
  protected readonly totalCount = computed(() => this.assignmentsResource.value()?.totalCount ?? 0);
  protected readonly loading = this.assignmentsResource.isLoading;
  protected readonly hasError = computed(() => this.assignmentsResource.status() === 'error');

  protected readonly lessons = this.store.assignmentLessons;

  // ── KPI strip ──────────────────────────────────────────────────
  protected readonly kpis = computed(() => {
    const list = this.assignments();
    const pending = list.filter((i) => i.status === 'pending').length;
    const grading = list.filter((i) => i.status === 'grading').length;
    const graded = list.filter((i) => i.status === 'graded');
    const notSubmitted = list.filter((i) => i.status === 'not_submitted').length;

    const avgPct = graded.length
      ? Math.round(
          graded.reduce((sum, i) => sum + Math.round(((i.score ?? 0) / i.maxScore) * 100), 0) /
            graded.length,
        )
      : 0;

    return {
      total: this.totalCount(),
      pending,
      grading,
      gradedCount: graded.length,
      notSubmitted,
      avgPct,
    };
  });

  // ── pagination ─────────────────────────────────────────────────
  protected readonly totalPagesCount = computed(() => totalPages(this.totalCount(), PAGE_SIZE));
  protected readonly pagesArray = computed(() =>
    buildPagesArray(this.totalCount(), PAGE_SIZE, this.page()),
  );

  // ── grading workspace (الـ URL هو مصدر الحقيقة: ?submission=ID) ──
  protected readonly submissionId = toSignal(
    this.route.queryParamMap.pipe(map((p) => Number(p.get('submission')) || null)),
    { initialValue: Number(this.route.snapshot.queryParamMap.get('submission')) || null },
  );

  private readonly detailResource = rxResource({
    // undefined = الـ resource idle ومبيعملش request
    params: () => this.submissionId() ?? undefined,
    stream: ({ params }) => this.assignmentSvc.getAssignmentDetail(params),
  });

  /** الشرط بيمنع عرض تفاصيل طالب قديم لحظة التنقل */
  protected readonly gradingDetail = computed(() => {
    const d = this.detailResource.value();
    return d && d.submissionId === this.submissionId() ? d : null;
  });

  protected readonly gradingLoading = this.detailResource.isLoading;
  protected readonly gradingSaving = signal(false);

  /** اللي ينفع يتصحح + الطالب المفتوح حالياً (حتى لو اتقفل باسمي بعد reload) */
  protected readonly workspaceItems = computed(() =>
    this.assignments().filter((i) => this.canGrade(i) || i.submissionId === this.submissionId()),
  );

  /** القفل اللي أنا ماسكه حالياً */
  private heldLockId: number | null = null;

  constructor() {
    effect(() => {
      if (this.debouncedSearch.status() !== 'resolved') return;
      const settled = this.debouncedSearch.value() ?? '';
      untracked(() => {
        if (settled === this.appliedSearch()) return;
        this.appliedSearch.set(settled);
        this.page.set(1);
      });
    });
    // خطأ في تحميل التفاصيل
    effect(() => {
      if (this.detailResource.status() !== 'error') return;
      untracked(() => {
        toast.error(this.translate.instant('TEACHER.ASSIGNMENTS.PANEL.TOAST.LOAD_DETAIL_FAILED'));
        this.closeAssignmentGradingWorkspace();
      });
    });

    // إدارة القفل: لما التفاصيل تتغير (طالب تاني / رجوع للجدول) نفك قفل القديم
    effect(() => {
      const id = this.gradingDetail()?.submissionId ?? null;
      untracked(() => {
        if (this.heldLockId !== null && this.heldLockId !== id) {
          this.releaseLock(this.heldLockId);
        }
        this.heldLockId = id;
      });
    });

    // لو المدرس سابب التاب خالص وهو ماسك قفل
    this.destroyRef.onDestroy(() => {
      if (this.heldLockId !== null) this.releaseLock(this.heldLockId);
    });
  }

  ngOnInit(): void {
    this.store.loadLookupsAssignment();
  }

  // ── filters & pagination ───────────────────────────────────────
  protected onLessonFilter(lessonId: number | null): void {
    this.lessonFilter.set(lessonId);
    this.page.set(1);
  }

  protected onStatusFilter(status: AssignmentStatusFilter): void {
    this.statusFilter.set(status);
    this.page.set(1);
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.totalPagesCount()) return;
    this.page.set(page);
  }

  protected viewFile(objectKey: string): void {
    this.storageSvc.getDownloadUrl(objectKey).subscribe({
      next: (url) => window.open(url, '_blank'),
      error: () => toast.error(this.translate.instant('TEACHER.ASSIGNMENTS.PANEL.TOAST.OPEN_FILE_FAILED')),
    });
  }

// ── grading workspace ──────────────────────────────────────────
protected openAssignmentGradingWorkspace(item: AssignmentSubmissionListItem): void {
  void this.router.navigate([], {
    relativeTo: this.route,
    queryParams: { submission: item.submissionId },
    queryParamsHandling: 'merge',
    // التنقل بين الطلاب ميزودش history، فـ Back يرجّع للجدول مباشرة
    replaceUrl: this.submissionId() !== null,
  });
}

protected closeAssignmentGradingWorkspace(): void {
  if (this.submissionId() === null) return; // الـ Escape مبقاش يعمل navigation فاضي
  void this.router.navigate([], {
    relativeTo: this.route,
    queryParams: { submission: null },
    queryParamsHandling: 'merge',
  });
}

protected onAssignmentGradeSubmitted(event: AssignmentGradeSubmitEvent): void {
  this.gradingSaving.set(true);
  this.assignmentSvc
    .gradeAssignment(event.submissionId, { score: event.score, note: event.note })
    .subscribe({
      next: () => {
        this.gradingSaving.set(false);
        toast.success(this.translate.instant('TEACHER.ASSIGNMENTS.PANEL.TOAST.GRADE_SAVED'));

        // نحسب next قبل الـ reload عشان القايمة هتتغير بعده
        const next = this.findNextPending();
        if (next) this.openAssignmentGradingWorkspace(next);
        else this.closeAssignmentGradingWorkspace();

        this.assignmentsResource.reload();
      },
      error: () => {
        this.gradingSaving.set(false);
        toast.error(this.translate.instant('TEACHER.ASSIGNMENTS.PANEL.TOAST.GRADE_FAILED'));
      },
    });
}

private findNextPending(): AssignmentSubmissionListItem | undefined {
  const list = this.assignments();
  const idx = list.findIndex((i) => i.submissionId === this.submissionId());
  const ordered = idx === -1 ? list : [...list.slice(idx + 1), ...list.slice(0, idx)];
  return ordered.find((i) => this.canGrade(i));
}

private canGrade(item: AssignmentSubmissionListItem): boolean {
  return (item.status === 'pending' || item.status === 'grading') && !item.isBeingGraded;
}

private releaseLock(submissionId: number): void {
  this.assignmentSvc.releaseAssignmentLock(submissionId).subscribe({ error: () => {} });
}

  // ── display helpers ────────────────────────────────────────────
  protected assignmentScoreClass(item: AssignmentSubmissionListItem): string {
    const pct = Math.round((item.score! / item.maxScore) * 100);
    if (pct >= 80) return 'text-sm font-black text-mint';
    if (pct >= 60) return 'text-sm font-black text-star';
    return 'text-sm font-black text-coral';
  }

  protected assignmentStatusLabel(status: AssignmentStatus): string {
    const map: Record<AssignmentStatus, string> = {
    not_submitted: 'TEACHER.ASSIGNMENTS.PANEL.TABLE.STATUS.NOT_SUBMITTED',
    pending: 'TEACHER.ASSIGNMENTS.PANEL.TABLE.STATUS.PENDING',
    grading: 'TEACHER.ASSIGNMENTS.PANEL.TABLE.STATUS.GRADING',
    graded: 'TEACHER.ASSIGNMENTS.PANEL.TABLE.STATUS.GRADED',    };
    return map[status];
  }

  protected assignmentStatusPillClass(status: AssignmentStatus): string {
    const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold';
    const map: Record<AssignmentStatus, string> = {
      not_submitted: 'bg-[color-mix(in_srgb,var(--color-muted)_10%,transparent)] text-muted',
      pending: 'bg-[color-mix(in_srgb,var(--color-coral)_10%,transparent)] text-coral',
      grading: 'bg-[color-mix(in_srgb,var(--color-star)_14%,transparent)] text-star',
      graded: 'bg-[color-mix(in_srgb,var(--color-mint)_12%,transparent)] text-mint',
    };
    return `${base} ${map[status]}`;
  }

  protected assignmentStatusDotClass(status: AssignmentStatus): string {
    const map: Record<AssignmentStatus, string> = {
      not_submitted: 'w-1.5 h-1.5 rounded-full bg-muted',
      pending: 'w-1.5 h-1.5 rounded-full bg-coral animate-pulse',
      grading: 'w-1.5 h-1.5 rounded-full bg-star animate-pulse',
      graded: 'w-1.5 h-1.5 rounded-full bg-mint',
    };
    return map[status];
  }
}
