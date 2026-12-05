import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  bootstrapArrowClockwise,
  bootstrapCheckLg,
  bootstrapPlayFill,
  bootstrapXLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonService } from '../../../../../../../domain/lessons/services/lesson.service';

@Component({
  selector: 'app-payment-callback',
  imports: [RouterLink, NgIcon, TranslatePipe],
  templateUrl: './payment-callback.html',
  viewProviders: [
    provideIcons({
      bootstrapCheckLg,
      bootstrapPlayFill,
      bootstrapXLg,
      bootstrapArrowClockwise,
    }),
  ],
})
export class PaymentCallback {
  private readonly router = inject(Router);
  private readonly lessonService = inject(LessonService);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly success = this.query.get('success') === 'true';
  protected readonly transactionId = this.query.get('id') ?? '';

  protected goToLesson(): void {
    this.lessonService.restoreFromSession();
    const lesson = this.lessonService.currentLesson();
    void this.router.navigate(lesson ? ['/lessons', lesson.id, 'watch'] : ['/home']);
  }
}