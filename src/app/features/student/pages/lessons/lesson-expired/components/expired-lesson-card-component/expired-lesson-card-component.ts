import { Component, computed, input, signal } from '@angular/core';
import {
  bootstrapCameraVideo,
  bootstrapClock,
  bootstrapFileEarmarkPdf,
  bootstrapLockFill,
  bootstrapStarFill,
  bootstrapTrophy,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  NgmMotionDirective,
  type TargetAndTransition,
  type Transition,
  type ViewportOptions,
} from '@scripttype/ng-motion';
import { ImagePlaceholderDirective } from '../../../../../../../shared/directives/Image-placeholder/image-placeholder.directive';
import { DurationPipe } from '../../../../../../../shared/pipes/duration/duration-pipe';

export interface ExpiredLessonView {
  subject: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  expiredDaysAgo: number;
  progressPercent: number;
  videosCount: number;
  materialsCount: number;
  durationSeconds: number;
  quizScore: number | null;
}

@Component({
  selector: 'app-expired-lesson-card',
  imports: [NgIcon, NgmMotionDirective, ImagePlaceholderDirective, TranslatePipe, DurationPipe],
  templateUrl: './expired-lesson-card-component.html',
  viewProviders: [
    provideIcons({
      bootstrapCameraVideo,
      bootstrapClock,
      bootstrapFileEarmarkPdf,
      bootstrapLockFill,
      bootstrapStarFill,
      bootstrapTrophy,
    }),
  ],
})
export class ExpiredLessonCardComponent {
  public readonly lesson = input.required<ExpiredLessonView>();

  protected readonly imageError = signal(false);

  protected readonly progress = computed(() =>
    Math.min(100, Math.max(0, Math.round(this.lesson().progressPercent))),
  );
  protected readonly isComplete = computed(() => this.progress() >= 100);

  protected readonly lockTransition: Transition = {
    type: 'spring',
    stiffness: 260,
    damping: 14,
    delay: 0.2,
  };

  /** Idle wobble runs only while the cover is on screen, same pattern as the lesson hero. */
  protected readonly idleViewport: ViewportOptions = { once: false, amount: 0.5 };
  protected readonly lockWobble: TargetAndTransition = { rotate: [0, -12, 10, -8, 6, 0] };
  protected readonly lockWobbleTransition: Transition = {
    duration: 1.1,
    ease: 'easeInOut',
    repeat: Infinity,
    repeatDelay: 2.4,
  };
}