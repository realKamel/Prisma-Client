import { CurrencyPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  bootstrapArrowClockwise,
  bootstrapArrowRepeat,
  bootstrapCheck2,
  bootstrapMortarboard,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective, type Transition } from '@scripttype/ng-motion';

/** Maps to the existing routes `/lessons/:id/checkout` and `/lessons/:id/redeem`. */
export type RenewalStep = 'checkout' | 'redeem';

export interface RenewalPlanView {
  amount: number;
  currency: string;
  validityDays: number | null;
}

const FEATURES = ['ACCESS', 'FILES', 'QUIZ', 'PROGRESS'] as const;

@Component({
  selector: 'app-renewal-card',
  imports: [CurrencyPipe, NgIcon, RouterLink, TranslatePipe, NgmMotionDirective],
  templateUrl: './renewal-card-component.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowClockwise,
      bootstrapArrowRepeat,
      bootstrapCheck2,
      bootstrapMortarboard,
    }),
  ],
})
export class RenewalCardComponent {
  public readonly plan = input.required<RenewalPlanView>();
  public readonly pending = input<RenewalStep | null>(null);
  public readonly failed = input(false);

  public readonly stepSelected = output<RenewalStep>();

  protected readonly featureKeys = FEATURES.map((key) => `LESSON.EXPIRED.PLAN.FEATURES.${key}`);

  protected readonly priceTransition: Transition = {
    type: 'spring',
    stiffness: 220,
    damping: 16,
    delay: 0.15,
  };
}