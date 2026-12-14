import { DecimalPipe, formatDate } from '@angular/common';
import { Component, LOCALE_ID, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  bootstrapClock,
  bootstrapListUl,
  bootstrapPencil,
  bootstrapPeople,
  bootstrapTrash3,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AssistantLessonDto } from '../../../models/assistant-lesson.model';
import { LessonStatusBadgeComponent } from '../lesson-status-badge/lesson-status-badge.component';
import { NgmMotionDirective } from '@scripttype/ng-motion';

@Component({
  selector: 'app-lessons-table',
  imports: [
    DecimalPipe,
    NgIcon,
    RouterLink,
    TranslatePipe,
    NgmMotionDirective,
    LessonStatusBadgeComponent,
  ],
  viewProviders: [
    provideIcons({
      bootstrapClock,
      bootstrapListUl,
      bootstrapPencil,
      bootstrapPeople,
      bootstrapTrash3,
    }),
  ],
  templateUrl: './lessons-table.component.html',
})
export class LessonsTableComponent {
  public readonly lessons = input.required<AssistantLessonDto[]>();
  public readonly requestDelete = output<AssistantLessonDto>();

  private readonly locale = inject(LOCALE_ID);
  private readonly rtf = new Intl.RelativeTimeFormat(this.locale, { numeric: 'auto' });

  protected readonly spring = { type: 'spring', stiffness: 260, damping: 24 } as const;

  protected cardTransition(index: number) {
    return { ...this.spring, delay: Math.min(index, 8) * 0.04 };
  }

  protected formatRelative(iso: string): string {
    const time = new Date(iso).getTime();
    if (Number.isNaN(time)) return '—';

    const seconds = Math.min(Math.round((time - Date.now()) / 1000), 0);
    const abs = Math.abs(seconds);

    if (abs < 60) return this.rtf.format(0, 'second');
    if (abs < 3600) return this.rtf.format(Math.round(seconds / 60), 'minute');
    if (abs < 86400) return this.rtf.format(Math.round(seconds / 3600), 'hour');
    if (abs < 7 * 86400) return this.rtf.format(Math.round(seconds / 86400), 'day');
    if (abs < 30 * 86400) return this.rtf.format(Math.round(seconds / (7 * 86400)), 'week');
    return formatDate(time, 'mediumDate', this.locale);
  }
}