import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  bootstrapArrowLeft,
  bootstrapArrowRight,
  bootstrapBarChart,
  bootstrapCheckLg,
  bootstrapClock,
  bootstrapExclamationTriangle,
  bootstrapFileEarmarkText,
  bootstrapGraphUp,
  bootstrapInbox,
  bootstrapPeople,
  bootstrapWhatsapp,
} from '@ng-icons/bootstrap-icons';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Subscription } from 'rxjs';
import { SearchInputComponent } from '../../../../../shared/components/search-input/search-input.component';
import { ReportRequest, Student } from '../../../models/student.model';
import { TeacherStudentsService } from '../../../services/teacher-students.service';

type ReportKind = 'grades' | 'progress';

const REPORT_TYPES: {
  id: ReportKind;
  key: 'GRADES' | 'PROGRESS';
  icon: string;
  includes: string[];
}[] = [
  { id: 'grades', key: 'GRADES', icon: 'bootstrapGraphUp', includes: ['QUIZ_AVG', 'HIGH_LOW', 'CLASS_COMPARE'] },
  {
    id: 'progress',
    key: 'PROGRESS',
    icon: 'bootstrapBarChart',
    includes: ['QUIZ_AVG', 'COMPLETED_LESSONS', 'TEACHER_NOTES'],
  },
];

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toIso(d);
};

const firstWord = (name: string | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';

@Component({
  selector: 'app-send-report',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    NgIcon,
    NgmMotionDirective,
    SearchInputComponent,
    TranslatePipe,
  ],
  templateUrl: './send-report.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowLeft,
      bootstrapArrowRight,
      bootstrapBarChart,
      bootstrapCheckLg,
      bootstrapClock,
      bootstrapExclamationTriangle,
      bootstrapFileEarmarkText,
      bootstrapGraphUp,
      bootstrapInbox,
      bootstrapPeople,
      bootstrapWhatsapp,
    }),
  ],
})
export class SendReportComponent implements OnInit {
  private readonly service = inject(TeacherStudentsService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;
  private preselectedId: string | null = null;

  // Query param (?student=<id>) bound via withComponentInputBinding()
  public readonly student = input<string | null>(null);

  protected readonly students = signal<Student[]>([]);
  protected readonly selectedIds = signal<Set<string>>(new Set());

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly showSuccess = signal(false);
  protected readonly sentCount = signal(0);

  protected readonly searchQuery = signal('');
  protected readonly reportType = signal<ReportKind>('grades');
  protected readonly today = toIso(new Date());
  protected readonly dateFrom = signal(daysAgo(30));
  protected readonly dateTo = signal(toIso(new Date()));

  protected readonly reportTypes = REPORT_TYPES;
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  constructor() {
    // Pre-selects the student from ?student=<id> once the list has loaded.
    effect(() => {
      const id = this.student();
      const list = this.students();
      if (!id || this.loading() || !list.length) return;
      untracked(() => {
        if (this.preselectedId === id) return;
        if (list.some((s) => String(s.id) === String(id))) {
          this.preselectedId = id;
          this.selectedIds.update((set) => new Set(set).add(String(id)));
        }
      });
    });

    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
  }

  public ngOnInit() {
    this.load();
  }

  protected retry() {
    this.load();
  }

  private load() {
    this.loadSub?.unsubscribe();
    this.preselectedId = null;
    this.students.set([]);
    this.selectedIds.set(new Set());
    this.failed.set(false);
    this.loading.set(true);

    this.loadSub = this.service.getStudents().subscribe({
      next: (res) => {
        this.students.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Derived state ──────────────────────────────────────────────────────────

  protected readonly filteredList = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.students();
    return q ? list.filter((s) => (s.name ?? '').toLowerCase().includes(q)) : list;
  });

  protected readonly allSelected = computed(() => {
    const list = this.filteredList();
    const selected = this.selectedIds();
    return list.length > 0 && list.every((s) => selected.has(s.id));
  });

  protected readonly selectedType = computed(
    () => REPORT_TYPES.find((t) => t.id === this.reportType()) ?? REPORT_TYPES[0],
  );

  protected readonly previewNames = computed(() => {
    const byId = new Map(this.students().map((s) => [String(s.id), s]));
    return [...this.selectedIds()]
      .slice(0, 2)
      .map((id) => firstWord(byId.get(id)?.name))
      .filter(Boolean);
  });

  protected readonly previewMore = computed(() => Math.max(0, this.selectedIds().size - 2));

  protected readonly datesValid = computed(() => {
    const from = this.dateFrom();
    const to = this.dateTo();
    return !!from && !!to && from <= to && to <= this.today;
  });

  protected readonly canSend = computed(
    () => this.selectedIds().size > 0 && this.datesValid() && !this.sending(),
  );

  // ── Selection ──────────────────────────────────────────────────────────────

  protected onSearch(value: string | undefined) {
    this.searchQuery.set(value ?? '');
  }

  protected toggleStudent(id: string) {
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected toggleSelectAll() {
    const all = this.allSelected();
    this.selectedIds.update((set) => {
      const next = new Set(set);
      for (const s of this.filteredList()) {
        if (all) next.delete(s.id);
        else next.add(s.id);
      }
      return next;
    });
  }

  protected selectType(type: ReportKind) {
    this.reportType.set(type);
  }

  // ── Send ───────────────────────────────────────────────────────────────────

  protected send() {
    if (!this.canSend()) return;

    const ids = [...this.selectedIds()];
    const request: ReportRequest = {
      studentIds: ids,
      reportType: this.reportType(),
      dateFrom: this.dateFrom(),
      dateTo: this.dateTo(),
    };

    this.sending.set(true);
    this.service
      .sendReport(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.sentCount.set(ids.length);
          this.sending.set(false);
          this.showSuccess.set(true);
        },
        error: () => {
          this.sending.set(false);
          toast.error(this.translate.instant('TEACHER.SEND_REPORT.TOAST.SEND_FAILED'));
        },
      });
  }

  protected sendAnother() {
    this.showSuccess.set(false);
    this.selectedIds.set(new Set());
    this.searchQuery.set('');
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected getInitials(name: string | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0][0];
  }

  protected delay(i: number): number {
    return Math.min(i, 10) * 0.03;
  }
}