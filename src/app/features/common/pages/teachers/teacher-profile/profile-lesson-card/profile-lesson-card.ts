import { CurrencyPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  bootstrapArrowLeft,
  bootstrapBookFill,
  bootstrapClockFill,
  bootstrapCollectionPlayFill,
  bootstrapPeopleFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ImagePlaceholderDirective } from '../../../../../../shared/directives/Image-placeholder/image-placeholder.directive';
import { DurationPipe } from '../../../../../../shared/pipes/duration/duration-pipe';
import { ProfileLesson } from '../../../../../student/models/teacher-profile.model';

/**
 * Lesson card for the public teacher profile. The page is public and cached for every visitor,
 * so there is no enrollment status: the whole card links to the lesson details page.
 */
@Component({
  selector: 'app-profile-lesson-card',
  imports: [
    RouterLink,
    NgIcon,
    CurrencyPipe,
    DurationPipe,
    TranslatePipe,
    ImagePlaceholderDirective,
  ],
  templateUrl: './profile-lesson-card.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowLeft,
      bootstrapBookFill,
      bootstrapClockFill,
      bootstrapCollectionPlayFill,
      bootstrapPeopleFill,
    }),
  ],
})
export class ProfileLessonCardComponent {
  public readonly lesson = input.required<ProfileLesson>();
  /** Teacher gradient, used as the cover when the lesson has no (or a broken) thumbnail. */
  public readonly gradient = input('');

  protected readonly imageError = signal(false);

  protected readonly hasImage = computed(
    () => !!this.lesson().imageThumbnailUrl?.trim() && !this.imageError(),
  );

  protected readonly isFree = computed(() => (this.lesson().money?.amount ?? 0) <= 0);

  protected readonly durationSeconds = computed(() => this.lesson().duration?.seconds ?? 0);
}