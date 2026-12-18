import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { bootstrapChevronRight, bootstrapExclamationCircle } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthStore } from '../../../../../../../core/stores/auth.store';
import { LessonResponse } from '../../../../../../../domain/lessons/models/lesson.model';
import { PaymentService } from '../../../../../../../domain/payments/services/payment/payment.service';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../../../../shared/components/breadcrumb/breadcrumb';
import { LessonContextComponent } from '../lesson-context-component/lesson-context-component';

const FAWRY_PAYMENT_METHOD = 1;
const UNKNOWN_USER_FIELD = 'NA';
const PAYMOB_CHECKOUT_URL = 'https://accept.paymob.com/unifiedcheckout/';

@Component({
  selector: 'app-checkout-fawry',
  imports: [RouterLink, LessonContextComponent, BreadcrumbComponent, NgIcon, TranslatePipe],
  templateUrl: './checkout-fawry-component.html',
  viewProviders: [provideIcons({ bootstrapChevronRight, bootstrapExclamationCircle })],
})
export class CheckoutFawryComponent {
  private readonly paymentService = inject(PaymentService);
  private readonly authStore = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);
  private started = false;

  protected readonly lesson = signal<LessonResponse | null>(null);
  protected readonly lessonFailed = signal(false);
  protected readonly paymentFailed = signal(false);

  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const lesson = this.lesson();
    return [
      { labelKey: 'COMMON.BREADCRUMB.HOME', link: '/home' },
      { labelKey: 'COMMON.BREADCRUMB.LESSONS', link: '/lessons' },
      ...(lesson
        ? [
            { label: lesson.title, link: ['/lessons', lesson.id, 'details'] },
            {
              labelKey: 'CHECKOUT.BREADCRUMB.PAYMENT_METHOD',
              link: ['/lessons', lesson.id, 'checkout'],
            },
          ]
        : []),
      { labelKey: 'CHECKOUT.BREADCRUMB.FAWRY' },
    ];
  });

  /** Payment starts only once the lesson for this route is verified. */
  protected onLessonLoaded(lesson: LessonResponse): void {
    this.lesson.set(lesson);
    if (this.started) return;
    this.started = true;
    this.initiatePayment(lesson);
  }

  protected retry(): void {
    const lesson = this.lesson();
    if (!lesson) return;
    this.paymentFailed.set(false);
    this.initiatePayment(lesson);
  }

  private initiatePayment(lesson: LessonResponse): void {
    const user = this.authStore.user();

    this.paymentService
      .initiatePayment({
        amountCents: Math.round(lesson.money.amount * 100),
        email: user?.email ?? UNKNOWN_USER_FIELD,
        firstName: user?.firstName ?? UNKNOWN_USER_FIELD,
        lastName: user?.secondName ?? UNKNOWN_USER_FIELD,
        method: FAWRY_PAYMENT_METHOD,
        studentId: user?.id ?? '',
        lessonId: lesson.id,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ clientSecret, publicKey }) => {
          window.location.href = `${PAYMOB_CHECKOUT_URL}?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`;
        },
        error: () => this.paymentFailed.set(true),
      });
  }
}