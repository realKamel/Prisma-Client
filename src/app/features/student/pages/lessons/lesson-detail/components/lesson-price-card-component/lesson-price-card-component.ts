import { CurrencyPipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import {
  bootstrapClock,
  bootstrapCloudArrowDown,
  bootstrapCollection,
  bootstrapPatchCheck,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonResponse } from '../../../../../../../domain/lessons/models/lesson.model';
import { DurationPipe } from '../../../../../../../shared/pipes/duration/duration-pipe';

@Component({
  selector: 'app-lesson-price-card',
  imports: [NgIcon, CurrencyPipe, DurationPipe, TranslatePipe],
  templateUrl: './lesson-price-card-component.html',
  viewProviders: [
    provideIcons({
      bootstrapClock,
      bootstrapCollection,
      bootstrapCloudArrowDown,
      bootstrapPatchCheck,
    }),
  ],
})
export class LessonPriceCardComponent {
  public readonly lesson = input.required<LessonResponse>();
  protected readonly imageError = signal(false);

  // Output to notify the parent page
  public readonly buyClick = output<void>();
  public readonly RedeemCode = output<void>();

  public onBuyLesson(): void {
    this.buyClick.emit();
  }

  public onEnterPromoCode(): void {
    this.RedeemCode.emit();
  }
}