import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  bootstrapBook,
  bootstrapEye,
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapKey,
  bootstrapPlusLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { Subscription, forkJoin, merge } from 'rxjs';
import { SearchInputComponent } from '../../../../shared/components/search-input/search-input.component';
import {
  SelectComponent,
  SelectOption,
} from '../../../../shared/components/select/select';
import { AcademicYear, CodeBatch, Lesson } from '../../models/teacher-codes.module';
import { CodesService } from './services/codes.service';

type StatusFilter = 'all' | 'active' | 'used';

@Component({
  selector: 'app-teacher-codes',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    DatePipe,
    NgmMotionDirective,
    SearchInputComponent,
    SelectComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './teacher-codes.html',
  viewProviders: [
    provideIcons({
      bootstrapBook,
      bootstrapEye,
      bootstrapExclamationTriangle,
      bootstrapInbox,
      bootstrapKey,
      bootstrapPlusLg,
    }),
  ],
})
export class TeacherCodesComponent implements OnInit {
  private readonly codesService = inject(CodesService);
  private readonly translate = inject(TranslateService);
  private loadSub?: Subscription;

  protected readonly academicYears = signal<AcademicYear[]>([]);
  protected readonly lessons = signal<Lesson[]>([]);
  protected readonly allBatches = signal<CodeBatch[]>([]);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly searchQuery = signal('');
  protected readonly yearFilter = signal('all');
  protected readonly lessonFilter = signal('all');
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6];

  // Ticks when the language or translations change, so translated option labels recompute.
  private readonly langTick = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange),
    { initialValue: null },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.loadSub?.unsubscribe());
  }

  public ngOnInit() {
    this.load();
  }

  protected retry() {
    this.load();
  }

  private load() {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.academicYears.set([]);
    this.lessons.set([]);
    this.allBatches.set([]);

    this.loadSub = forkJoin({
      years: this.codesService.getAcademicYears(),
      lessons: this.codesService.getLessons(),
      batches: this.codesService.getBatches(),
    }).subscribe({
      next: ({ years, lessons, batches }) => {
        // The service falls back to mock data when the server is unreachable. Treat that as a failure.
        if (years.fromFallback || lessons.fromFallback || batches.fromFallback) {
          this.failed.set(true);
          this.loading.set(false);
          return;
        }
        this.academicYears.set(years.data);
        this.lessons.set(lessons.data);
        this.allBatches.set(batches.data);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Dropdown options ───────────────────────────────────────────────────────

  protected readonly yearOptions = computed<SelectOption[]>(() =>
    this.academicYears().map((y) => ({ value: String(y.id), label: y.name })),
  );

  // Lessons deduplicated by id; narrowed to the chosen academic year.
  protected readonly lessonOptions = computed<SelectOption[]>(() => {
    const year = this.yearFilter();
    const seen = new Set<number>();
    return this.lessons()
      .filter((l) => year === 'all' || l.academicYearId === Number(year))
      .filter((l) => {
        if (seen.has(l.id)) return false;
        seen.add(l.id);
        return true;
      })
      .map((l) => ({ value: String(l.id), label: l.name }));
  });

  protected readonly statusOptions = computed<SelectOption[]>(() => {
    this.langTick();
    return [
      { value: 'all', label: this.translate.instant('TEACHER.CODES.TOOLBAR.STATUS_ALL') },
      { value: 'active', label: this.translate.instant('TEACHER.CODES.TOOLBAR.STATUS_ACTIVE') },
      { value: 'used', label: this.translate.instant('TEACHER.CODES.TOOLBAR.STATUS_USED') },
    ];
  });

  protected onYear(value: string) {
    this.yearFilter.set(value);
    this.lessonFilter.set('all');
  }

  protected onLesson(value: string) {
    this.lessonFilter.set(value);
  }

  protected onStatus(value: string) {
    this.statusFilter.set(value as StatusFilter);
  }

  // ── Filtering ──────────────────────────────────────────────────────────────

  protected readonly filteredBatches = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    const year = this.yearFilter();
    const lesson = this.lessonFilter();

    return this.allBatches().filter((b) => {
      const exhausted = b.totalCodes > 0 && b.usedCodes >= b.totalCodes;
      const matchQ = !q || (b.lesson ?? '').toLowerCase().includes(q);
      const matchStatus =
        status === 'all' || (status === 'active' && !exhausted) || (status === 'used' && exhausted);
      const matchYear = year === 'all' || b.academicYearId === Number(year);
      const matchLesson = lesson === 'all' || b.lessonId === Number(lesson);
      return matchQ && matchStatus && matchYear && matchLesson;
    });
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected available(b: CodeBatch): number {
    return Math.max(0, b.totalCodes - b.usedCodes);
  }

  protected usageScale(b: CodeBatch): number {
    if (!b.totalCodes) return 0;
    return Math.min(Math.max(b.usedCodes / b.totalCodes, 0), 1);
  }

  protected delay(i: number): number {
    return Math.min(i, 10) * 0.05;
  }
}