import { Component, DestroyRef, LOCALE_ID, afterNextRender, inject, input, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBookOpen,
  lucideClipboardCheck,
  lucideTrendingDown,
  lucideTrendingUp,
  lucideUsers,
} from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { KpiTile } from '../../../models/assistant-dashboard.model';

interface KpiStyle {
  icon: string;
  tone: string;
}

const KPI_STYLES: Record<string, KpiStyle> = {
  students: { icon: 'lucideUsers', tone: 'bg-primary/15 text-primary-light' },
  quizzes: { icon: 'lucideClipboardCheck', tone: 'bg-mint/15 text-mint' },
  lessons: { icon: 'lucideBookOpen', tone: 'bg-coral/15 text-coral' },
};

@Component({
  selector: 'app-kpi-strip',
  imports: [NgIcon, NgmMotionDirective, TranslatePipe],
  templateUrl: './kpi-strip-component.html',
  viewProviders: [
    provideIcons({
      lucideUsers,
      lucideClipboardCheck,
      lucideBookOpen,
      lucideTrendingUp,
      lucideTrendingDown,
    }),
  ],
})
export class KpiStripComponent {
  readonly kpis = input<KpiTile[]>([]);

  /** 0 → 1, eased; the template multiplies each KPI value by it. */
  protected readonly progress = signal(0);

  private readonly nf = new Intl.NumberFormat(inject(LOCALE_ID), { maximumFractionDigits: 0 });

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.progress.set(1);
        return;
      }

      const duration = 1200;
      const start = performance.now() + 300;
      let frame = 0;

      const tick = (now: number) => {
        const t = Math.min(Math.max((now - start) / duration, 0), 1);
        this.progress.set(1 - Math.pow(1 - t, 3));
        if (t < 1) frame = requestAnimationFrame(tick);
      };

      frame = requestAnimationFrame(tick);
      destroyRef.onDestroy(() => cancelAnimationFrame(frame));
    });
  }

  protected styleOf(id: string): KpiStyle {
    return KPI_STYLES[id] ?? KPI_STYLES['students'];
  }

  protected key(id: string, part: 'LABEL' | 'UNIT' | 'UP' | 'DOWN'): string {
    return `ASSISTANT.DASHBOARD.KPI.${id.toUpperCase()}.${part}`;
  }

  protected fmt(n: number): string {
    return this.nf.format(Math.abs(n));
  }
}