import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  bootstrapArrowLeftShort,
  bootstrapCalendarCheckFill,
  bootstrapChevronRight,
  bootstrapCreditCard2FrontFill,
  bootstrapPatchCheckFill,
  bootstrapTagFill,
  bootstrapXLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonResponse } from '../../../../../domain/lessons/models/lesson.model';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../../shared/components/breadcrumb/breadcrumb';
import { IProblemDetails } from '../../../../../shared/models/problem-details';
import { LessonContextComponent } from '../checkout-page/component/lesson-context-component/lesson-context-component';

type CardState = 'entry' | 'success';
type InputStatus = 'none' | 'valid' | 'invalid';
type RedeemError = 'wrong' | 'used' | 'expired' | 'lesson' | 'year' | 'network';

interface RedeemResponse {
  enrollmentId: number;
  expiresAt: string;
}

const REDEEM_ENDPOINT = '/api/v1/codes/redeem';
const MIN_CODE_LENGTH = 4;
const MAX_CODE_LENGTH = 16;
const SHAKE_MS = 500;

const ERROR_KEYS: Record<RedeemError, string> = {
  wrong: 'REDEEM.ERRORS.WRONG',
  used: 'REDEEM.ERRORS.USED',
  expired: 'REDEEM.ERRORS.EXPIRED',
  lesson: 'REDEEM.ERRORS.LESSON',
  year: 'REDEEM.ERRORS.YEAR',
  network: 'REDEEM.ERRORS.NETWORK',
};

/** The API reports the failure reason as an Arabic message; these map it to an error. */
const ERROR_MATCHERS: readonly { error: RedeemError; patterns: readonly string[] }[] = [
  { error: 'used', patterns: ['اتستخدم'] },
  { error: 'lesson', patterns: ['مش للدرس'] },
  { error: 'year', patterns: ['السنة الدراسية'] },
  { error: 'expired', patterns: ['منتهي', 'انتهت'] },
];

@Component({
  selector: 'app-redeem-code',
  imports: [
    RouterLink,
    LessonContextComponent,
    BreadcrumbComponent,
    NgIcon,
    DatePipe,
    TranslatePipe,
  ],
  templateUrl: './redeem-code.html',
  viewProviders: [
    provideIcons({
      bootstrapXLg,
      bootstrapTagFill,
      bootstrapCreditCard2FrontFill,
      bootstrapPatchCheckFill,
      bootstrapCalendarCheckFill,
      bootstrapArrowLeftShort,
      bootstrapChevronRight,
    }),
  ],
})
export class RedeemCode {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private shakeTimers: ReturnType<typeof setTimeout>[] = [];

  protected readonly maxCodeLength = MAX_CODE_LENGTH;

  protected readonly lesson = signal<LessonResponse | null>(null);
  protected readonly cardState = signal<CardState>('entry');
  protected readonly activationCode = signal('');
  protected readonly isProcessing = signal(false);
  protected readonly inputStatus = signal<InputStatus>('none');
  protected readonly activeError = signal<RedeemError | null>(null);
  protected readonly isShaking = signal(false);
  protected readonly expiresAt = signal<string | null>(null);

  protected readonly activeErrorKey = computed(() => {
    const error = this.activeError();
    return error ? ERROR_KEYS[error] : null;
  });

  protected readonly canSubmit = computed(
    () =>
      !!this.lesson() &&
      !this.isProcessing() &&
      this.activationCode().trim().length >= MIN_CODE_LENGTH,
  );

  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const lesson = this.lesson();
    return [
      { labelKey: 'COMMON.BREADCRUMB.HOME', link: '/home' },
      { labelKey: 'COMMON.BREADCRUMB.LESSONS', link: '/lessons' },
      ...(lesson ? [{ label: lesson.title, link: ['/lessons', lesson.id, 'details'] }] : []),
      { labelKey: 'REDEEM.BREADCRUMB.CURRENT' },
    ];
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.clearShakeTimers());
  }

  protected onCodeInput(value: string): void {
    this.activationCode.set(value);
    this.activeError.set(null);
    this.inputStatus.set(value.trim().length >= MIN_CODE_LENGTH ? 'valid' : 'none');
  }

  protected clearCode(): void {
    this.activationCode.set('');
    this.inputStatus.set('none');
    this.activeError.set(null);
  }

  protected unlock(): void {
    const lesson = this.lesson();
    if (!lesson || !this.canSubmit()) return;

    this.isProcessing.set(true);
    this.activeError.set(null);
    this.inputStatus.set('none');

    this.http
      .post<RedeemResponse | null>(REDEEM_ENDPOINT, {
        code: this.activationCode().trim(),
        lessonId: lesson.id,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isProcessing.set(false);
          this.expiresAt.set(res?.expiresAt ?? null);
          this.cardState.set('success');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        error: (err: HttpErrorResponse) => {
          this.isProcessing.set(false);
          this.showError(this.toRedeemError(err));
        },
      });
  }

  private toRedeemError(err: HttpErrorResponse): RedeemError {
    if (err.status === 0) return 'network';

    const problem = err.error as IProblemDetails | undefined;
    const message = problem?.detail ?? problem?.title ?? '';

    return (
      ERROR_MATCHERS.find(({ patterns }) => patterns.some((p) => message.includes(p)))?.error ??
      'wrong'
    );
  }

  private showError(error: RedeemError): void {
    this.activeError.set(error);
    this.inputStatus.set('invalid');
    this.triggerShake();
  }

  /** Flips the flag off then on so the animation replays on rapid consecutive errors. */
  private triggerShake(): void {
    this.clearShakeTimers();
    this.isShaking.set(false);

    this.shakeTimers.push(
      setTimeout(() => {
        this.isShaking.set(true);
        this.shakeTimers.push(setTimeout(() => this.isShaking.set(false), SHAKE_MS));
      }),
    );
  }

  private clearShakeTimers(): void {
    this.shakeTimers.forEach(clearTimeout);
    this.shakeTimers = [];
  }
}