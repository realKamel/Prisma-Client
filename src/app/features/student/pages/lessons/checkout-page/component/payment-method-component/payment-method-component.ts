import { Component, input, output } from '@angular/core';
import {
  bootstrapCarFront,
  bootstrapCheckCircleFill,
  bootstrapWallet2,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

export type PaymentMethodId = 'fawry' | 'card';

export interface PaymentMethodOption {
  id: PaymentMethodId;
  icon: string;
  isFawry: boolean;
  nameKey: string;
  badgeKey: string;
  descKey: string;
  featureKeys: readonly string[];
}

@Component({
  selector: 'app-payment-method',
  imports: [NgIcon, TranslatePipe],
  templateUrl: './payment-method-component.html',
  viewProviders: [
    provideIcons({
      bootstrapCarFront,
      bootstrapCheckCircleFill,
      bootstrapWallet2,
    }),
  ],
})
export class PaymentMethodComponent {
  public readonly data = input.required<PaymentMethodOption>();
  public readonly selected = input(false);
  public readonly select = output<PaymentMethodId>();
}