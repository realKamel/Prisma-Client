import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapPencilSquare,
  bootstrapPeople,
  bootstrapPerson,
  bootstrapPlusLg,
} from '@ng-icons/bootstrap-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { forkJoin } from 'rxjs';
import { PaginatorComponent } from '../../../../shared/components/paginator/paginator';
import { SearchInputComponent } from '../../../../shared/components/search-input/search-input.component';
import {
  SelectComponent,
  SelectOption,
} from '../../../../shared/components/select/select';
import { RelativeTimePipe } from '../../../../shared/pipes/relative-time/relative-time.pipe';
import { AcademicYear, Lesson, Student } from '../../models/student.model';
import { TeacherStudentsService } from '../../services/teacher-students.service';

@Component({
  selector: 'app-teacher-students',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    NgmMotionDirective,
    SearchInputComponent,
    SelectComponent,
    PaginatorComponent,
    RelativeTimePipe,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './teacher-students.html',
  viewProviders: [
    provideIcons({
      bootstrapExclamationTriangle,
      bootstrapInbox,
      bootstrapPencilSquare,
      bootstrapPeople,
      bootstrapPerson,
      bootstrapPlusLg,
    }),
  ],
})
export class TeacherStudentsPageComponent implements OnInit {
  private readonly service = inject(TeacherStudentsService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly students = signal<Student[]>([]);
  protected readonly lessons = signal<Lesson[]>([]);
  protected readonly gradeOptions = signal<AcademicYear[]>([]);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly lessonFilter = signal('all');
  protected readonly gradeFilter = signal('all');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = 10;
  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  public ngOnInit() {
    this.load();
  }

  protected retry() {
    this.load();
  }

  private load() {
    this.loading.set(true);
    this.failed.set(false);
    this.students.set([]);
    this.lessons.set([]);
    this.gradeOptions.set([]);
    this.currentPage.set(1);

    forkJoin({
      students: this.service.getStudents(),
      lessons: this.service.getLessons(),
      grades: this.service.getAcademicYears(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ students, lessons, grades }) => {
          this.students.set(students.map((s) => ({ ...s, active: s.lessons > 0 })));
          this.lessons.set(lessons);
          this.gradeOptions.set(grades);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  // ── Dropdown options ───────────────────────────────────────────────────────

  // Deduped by title, since the filter matches on title.
  protected readonly lessonOptions = computed<SelectOption[]>(() =>
    [...new Set(this.lessons().map((l) => l.title))]
      .filter((t): t is string => !!t)
      .map((t) => ({ value: t, label: t })),
  );

  protected readonly gradeSelectOptions = computed<SelectOption[]>(() =>
    this.gradeOptions().map((g) => ({ value: String(g.id), label: g.name })),
  );

  // ── Filtering ──────────────────────────────────────────────────────────────

  protected readonly filtered = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const gradeId = this.gradeFilter();
    const lessonTitle = this.lessonFilter();
    const gradeName =
      gradeId === 'all'
        ? null
        : this.gradeOptions().find((g) => g.id.toString() === gradeId)?.name;

    return this.students().filter((s) => {
      const matchName = !q || s.name.toLowerCase().includes(q);
      const matchGrade = gradeId === 'all' || s.grade === gradeName;
      const matchLesson = lessonTitle === 'all' || (s.lessonTitles ?? []).includes(lessonTitle);
      return matchName && matchGrade && matchLesson;
    });
  });

  protected onSearch(value: string | undefined) {
    this.searchQuery.set(value ?? '');
    this.currentPage.set(1);
  }

  protected onLessonFilter(value: string) {
    this.lessonFilter.set(value);
    this.currentPage.set(1);
  }

  protected onGradeFilter(value: string) {
    this.gradeFilter.set(value);
    this.currentPage.set(1);
  }

  // ── Pagination ─────────────────────────────────────────────────────────────

  protected readonly paginated = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize)),
  );

  protected changePage(p: number) {
    if (p < 1 || p > this.totalPages()) return;
    this.currentPage.set(p);
  }

  // ── Summary ────────────────────────────────────────────────────────────────

  protected readonly totalLessons = computed(() =>
    this.students().reduce((sum, s) => sum + s.lessons, 0),
  );

  protected readonly summaryKey = computed(() =>
    this.students().length === 1
      ? 'TEACHER.STUDENTS.HEADER.SUMMARY_ONE'
      : 'TEACHER.STUDENTS.HEADER.SUMMARY_MANY',
  );

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected getInitials(name: string | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0][0];
  }

  protected scoreClass(n: number): string {
    if (n >= 80) return 'text-mint';
    if (n >= 60) return 'text-star';
    return 'text-coral';
  }

  protected scoreBg(n: number): string {
    if (n >= 80) return 'bg-mint';
    if (n >= 60) return 'bg-star';
    return 'bg-coral';
  }

  protected scoreScale(n: number): number {
    return Math.min(Math.max(Number(n) || 0, 0), 100) / 100;
  }
}