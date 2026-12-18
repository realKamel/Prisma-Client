import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bootstrapArrowClockwise, bootstrapArrowLeft } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import {
  PaymentMethod,
  PaymentRecordDto,
  PaymentStatus,
} from '../../../../models/payment-history.model';

interface PillConfig {
  labelKey: string;
  classes: string;
}

// Full class strings so Tailwind can detect them
const TILE_GRADIENTS = [
  'from-[#1a3a4a] to-[#2a6060]',
  'from-[#2d1b4e] to-[#4a3080]',
  'from-[#1a4030] to-[#2d6b50]',
  'from-[#3a2a1a] to-[#6b4a2d]',
  'from-[#1a2a4a] to-[#2d4a7a]',
  'from-[#3a1a1a] to-[#7a2d2d]',
  'from-[#1a3a3a] to-[#2d6b6b]',
] as const;

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const METHOD_PILL: Record<PaymentMethod, PillConfig> = {
  CODE: {
    labelKey: 'PAYMENT.HISTORY.CARD.METHOD.CODE',
    classes: 'bg-[rgba(var(--color-primary-rgb),0.14)] text-primary-light',
  },
  ONLINE: {
    labelKey: 'PAYMENT.HISTORY.CARD.METHOD.ONLINE',
    classes: 'bg-[rgba(78,203,141,0.14)] text-mint',
  },
  TEACHER_GRANT: {
    labelKey: 'PAYMENT.HISTORY.CARD.METHOD.TEACHER_GRANT',
    classes: 'bg-[rgba(240,106,106,0.12)] text-coral',
  },
};

const STATUS_PILL: Record<PaymentStatus, PillConfig> = {
  paid: {
    labelKey: 'PAYMENT.HISTORY.CARD.STATUS.PAID',
    classes: 'bg-[rgba(78,203,141,0.14)] text-mint',
  },
  expired: {
    labelKey: 'PAYMENT.HISTORY.CARD.STATUS.EXPIRED',
    classes: 'bg-[rgba(240,106,106,0.12)] text-coral',
  },
};

@Component({
  selector: 'app-payment-card',
  imports: [DatePipe, DecimalPipe, RouterLink, NgIcon, TranslatePipe, NgmMotionDirective],
  viewProviders: [provideIcons({ bootstrapArrowLeft, bootstrapArrowClockwise })],
  templateUrl: './payment-card-component.html',
})
export class PaymentCardComponent {
  readonly payment = input.required<PaymentRecordDto>();
  readonly animationDelay = input(0);

  protected readonly tileGradient = computed(
    () => TILE_GRADIENTS[hashString(this.payment().lessonId) % TILE_GRADIENTS.length],
  );
  protected readonly monogram = computed(
    () => Array.from(this.payment().lessonTitle.trim())[0] ?? '•',
  );
  protected readonly methodPill = computed(() => METHOD_PILL[this.payment().method]);
  protected readonly statusPill = computed(() => STATUS_PILL[this.payment().status]);
}