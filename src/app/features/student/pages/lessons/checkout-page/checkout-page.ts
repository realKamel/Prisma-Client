import { Component, computed, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { bootstrapArrowLeft, bootstrapChevronRight } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonResponse } from '../../../../../domain/lessons/models/lesson.model';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../../shared/components/breadcrumb/breadcrumb';
import { LessonContextComponent } from './component/lesson-context-component/lesson-context-component';
import {
  PaymentMethodComponent,
  PaymentMethodId,
  PaymentMethodOption,
} from './component/payment-method-component/payment-method-component';

const PAYMENT_METHODS: readonly PaymentMethodOption[] = [
  {
    id: 'fawry',
    icon: 'bootstrapCarFront',
    isFawry: true,
    nameKey: 'CHECKOUT.METHODS.FAWRY.NAME',
    badgeKey: 'CHECKOUT.METHODS.FAWRY.BADGE',
    descKey: 'CHECKOUT.METHODS.FAWRY.DESC',
    featureKeys: [
      'CHECKOUT.FEATURES.SECURE',
      'CHECKOUT.FEATURES.INSTANT_ACCESS',
      'CHECKOUT.FEATURES.INSTANT_RECEIPT',
    ],
  },
  {
    id: 'card',
    icon: 'bootstrapWallet2',
    isFawry: false,
    nameKey: 'CHECKOUT.METHODS.CARD.NAME',
    badgeKey: 'CHECKOUT.METHODS.CARD.BADGE',
    descKey: 'CHECKOUT.METHODS.CARD.DESC',
    featureKeys: [
      'CHECKOUT.FEATURES.CARD_TYPES',
      'CHECKOUT.FEATURES.SECURE',
      'CHECKOUT.FEATURES.INSTANT_ACCESS',
    ],
  },
];

@Component({
  selector: 'app-checkout-page',
  imports: [
    RouterLink,
    PaymentMethodComponent,
    LessonContextComponent,
    BreadcrumbComponent,
    NgIcon,
    TranslatePipe,
  ],
  templateUrl: './checkout-page.html',
  viewProviders: [provideIcons({ bootstrapArrowLeft, bootstrapChevronRight })],
})
export class CheckoutPageComponent {
  public readonly id = input.required<string>();

  protected readonly methods = PAYMENT_METHODS;
  protected readonly selectedMethod = signal<PaymentMethodId>('card');
  protected readonly lesson = signal<LessonResponse | null>(null);
  protected readonly lessonFailed = signal(false);

  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const lesson = this.lesson();
    return [
      { labelKey: 'COMMON.BREADCRUMB.HOME', link: '/home' },
      { labelKey: 'COMMON.BREADCRUMB.LESSONS', link: '/lessons' },
      ...(lesson ? [{ label: lesson.title, link: ['/lessons', lesson.id, 'details'] }] : []),
      { labelKey: 'CHECKOUT.BREADCRUMB.PAYMENT_METHOD' },
    ];
  });

  constructor(private readonly router: Router) {}

  protected onMethodSelect(methodId: PaymentMethodId): void {
    this.selectedMethod.set(methodId);
  }

  protected continue(): void {
    void this.router.navigate(['/lessons', this.id(), 'checkout', this.selectedMethod()]);
  }
}