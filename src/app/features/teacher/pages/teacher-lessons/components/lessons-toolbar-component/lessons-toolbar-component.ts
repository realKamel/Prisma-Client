import { toSignal } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { bootstrapPlusLg } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { merge } from 'rxjs';
import { SearchInputComponent } from '../../../../../../shared/components/search-input/search-input.component';
import {
  SelectComponent,
  SelectOption,
} from '../../../../../../shared/components/select/select';
import {
  StatusCounts,
  StatusFilter,
  TeacherLessonSort,
} from '../../../../models/Teacherlesson.model';

@Component({
  selector: 'app-lessons-toolbar',
  imports: [
    FormsModule,
    RouterModule,
    TranslatePipe,
    NgIcon,
    NgmMotionDirective,
    SearchInputComponent,
    SelectComponent,
  ],
  templateUrl: './lessons-toolbar-component.html',
  providers: [provideIcons({ bootstrapPlusLg })],
})
export class LessonsToolbarComponent {
  private readonly translate = inject(TranslateService);

  public readonly searchQuery = model('');
  public readonly statusFilter = model<StatusFilter>('all');
  public readonly sort = model<TeacherLessonSort>('newest');
  public readonly counts = input.required<StatusCounts>();

  protected readonly filterOptions: { value: StatusFilter; labelKey: string }[] = [
    { value: 'all', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.FILTER.ALL' },
    { value: 'active', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.FILTER.ACTIVE' },
    { value: 'hidden', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.FILTER.HIDDEN' },
    { value: 'drafted', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.FILTER.DRAFTED' },
  ];

  protected readonly sortOptions: { value: TeacherLessonSort; labelKey: string }[] = [
    { value: 'newest', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.SORT.NEWEST' },
    { value: 'mostStudents', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.SORT.MOST_STUDENTS' },
    {
      value: 'highestRevenue',
      labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.SORT.HIGHEST_REVENUE',
    },
    { value: 'priceHigh', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.SORT.PRICE_HIGH' },
    { value: 'priceLow', labelKey: 'TEACHER_LESSONS_PAGE.LESSONS_TOOLBAR.SORT.PRICE_LOW' },
  ];

  // Ticks when the language or translations change, so the option labels below recompute.
  private readonly langTick = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange),
    { initialValue: null },
  );

  protected readonly sortSelectOptions = computed<SelectOption[]>(() => {
    this.langTick();
    return this.sortOptions.map((o) => ({
      value: o.value,
      label: this.translate.instant(o.labelKey),
    }));
  });

  // Counts go into the label, since app-select rows are label-only.
  protected readonly filterSelectOptions = computed<SelectOption[]>(() => {
    this.langTick();
    const counts = this.counts();
    return this.filterOptions.map((o) => ({
      value: o.value,
      label: `${this.translate.instant(o.labelKey)} (${counts[o.value]})`,
    }));
  });

  protected readonly currentSortLabelKey = computed(
    () => this.sortOptions.find((option) => option.value === this.sort())?.labelKey ?? '',
  );

  protected readonly currentFilterLabelKey = computed(
    () => this.filterOptions.find((option) => option.value === this.statusFilter())?.labelKey ?? '',
  );
}