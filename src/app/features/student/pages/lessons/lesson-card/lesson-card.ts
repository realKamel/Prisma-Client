import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bootstrapArrowRight, bootstrapLockFill } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorClockBold } from '@ng-icons/phosphor-icons/bold';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { Lesson } from '../../../../../domain/lessons/models/lesson.model';
import { ImagePlaceholderDirective } from '../../../../../shared/directives/Image-placeholder/image-placeholder.directive';
import { DurationPipe } from '../../../../../shared/pipes/duration/duration-pipe';

type LessonStatus = Lesson['status'];

const CTA_KEYS: Record<LessonStatus, string> = {
  available: 'LESSON_CARD.CTA.BUY',
  active: 'LESSON_CARD.CTA.ENTER',
  locked: 'LESSON_CARD.CTA.LOCKED',
  expired: 'LESSON_CARD.CTA.RENEW',
  done: 'LESSON_CARD.CTA.DONE',
  suspended: 'LESSON_CARD.CTA.SUSPENDED',
};

/** Route segment under /lessons/:publicId. Statuses not listed have no link. */
const LINK_SEGMENTS: Partial<Record<LessonStatus, string>> = {
  available: 'details',
  active: 'watch',
  expired: 'expired',
};

const STATE_CLASSES: Partial<Record<LessonStatus, string>> = {
  locked: 'opacity-80',
  expired: 'opacity-60 grayscale',
};

@Component({
  selector: 'app-lesson-card',
  imports: [
    RouterLink,
    NgmMotionDirective,
    NgIcon,
    CurrencyPipe,
    DatePipe,
    DurationPipe,
    TranslatePipe,
    ImagePlaceholderDirective,
  ],
  templateUrl: './lesson-card.html',
  viewProviders: [provideIcons({ phosphorClockBold, bootstrapLockFill, bootstrapArrowRight })],
})
export class LessonCardComponent {
  public readonly lesson = input.required<Lesson>();
  public readonly tourAnchor = input<string | null>(null);
  public readonly animationDelay = input(0);

  protected readonly ctaKey = computed(() => CTA_KEYS[this.lesson().status] ?? '');

  protected readonly ctaLink = computed(() => {
    const lesson = this.lesson();
    const segment = LINK_SEGMENTS[lesson.status];
    return segment ? ['/lessons', lesson.publicId, segment] : null;
  });

  protected readonly stateClasses = computed(() => STATE_CLASSES[this.lesson().status] ?? '');

  protected readonly hoverLift = computed(() => (this.stateClasses() ? -2 : -4));

  protected readonly showPrice = computed(() => {
    const lesson = this.lesson();
    return lesson.status === 'available' && (lesson.money?.amount ?? 0) > 0;
  });
}