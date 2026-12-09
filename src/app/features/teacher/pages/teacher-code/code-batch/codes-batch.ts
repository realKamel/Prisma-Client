import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  bootstrapArrowRight,
  bootstrapBook,
  bootstrapCheckLg,
  bootstrapClipboard,
  bootstrapExclamationTriangle,
  bootstrapInbox,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Subscription, merge } from 'rxjs';
import { PaginatorComponent } from '../../../../../shared/components/paginator/paginator';
import { SearchInputComponent } from '../../../../../shared/components/search-input/search-input.component';
import {
  SelectComponent,
  SelectOption,
} from '../../../../../shared/components/select/select';
import { CodeBatch } from '../../../models/teacher-codes.module';
import { CodesService } from '../services/codes.service';

const K = 'TEACHER.CODES_BATCH';
type StatusFilter = 'all' | 'used' | 'available';

@Component({
  selector: 'app-codes-batch',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    DatePipe,
    NgmMotionDirective,
    SearchInputComponent,
    SelectComponent,
    PaginatorComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './codes-batch.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRight,
      bootstrapBook,
      bootstrapCheckLg,
      bootstrapClipboard,
      bootstrapExclamationTriangle,
      bootstrapInbox,
    }),
  ],
})
export class CodesBatchComponent {
  private readonly codesService = inject(CodesService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  // Route param (:id) bound via withComponentInputBinding()
  public readonly id = input<string>('');

  protected readonly batch = signal<CodeBatch | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = 8;

  protected readonly copiedCode = signal<string | null>(null);
  protected readonly copiedAll = signal(false);

  protected readonly skeletonRows = [1, 2, 3, 4, 5];
  protected readonly skeletonTiles = [1, 2, 3, 4];

  // Ticks when the language or translations change, so translated option labels recompute.
  private readonly langTick = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange),
    { initialValue: null },
  );

  constructor() {
    // Re-runs when the route param changes (same instance is reused).
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });

    this.destroyRef.onDestroy(() => {
      this.loadSub?.unsubscribe();
      this.timers.forEach((t) => clearTimeout(t));
    });
  }

  protected retry() {
    this.load(this.id());
  }

  private load(id: string) {
    this.loadSub?.unsubscribe();
    this.batch.set(null);
    this.failed.set(false);
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.currentPage.set(1);

    const numeric = Number(id);
    if (!numeric) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.loadSub = this.codesService.getBatch(numeric).subscribe({
      next: (res) => {
        // The service falls back to mock data when the server is unreachable. Treat that as a failure.
        if (res.fromFallback) {
          this.failed.set(true);
        } else {
          this.batch.set(res.data ?? null);
        }
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Derived state ──────────────────────────────────────────────────────────

  protected readonly statusOptions = computed<SelectOption[]>(() => {
    this.langTick();
    return [
      { value: 'all', label: this.translate.instant(`${K}.TOOLBAR.STATUS_ALL`) },
      { value: 'used', label: this.translate.instant(`${K}.TOOLBAR.STATUS_USED`) },
      { value: 'available', label: this.translate.instant(`${K}.TOOLBAR.STATUS_AVAILABLE`) },
    ];
  });

  protected readonly filteredCodes = computed(() => {
    const b = this.batch();
    if (!b) return [];

    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();

    return (b.codes ?? []).filter((c) => {
      const matchQ =
        !q || c.code.toLowerCase().includes(q) || (c.usedBy ?? '').toLowerCase().includes(q);
      const matchStatus = status === 'all' || c.status === status;
      return matchQ && matchStatus;
    });
  });

  protected readonly paginatedCodes = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredCodes().slice(start, start + this.pageSize);
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredCodes().length / this.pageSize)),
  );

  protected readonly availableCount = computed(() => {
    const b = this.batch();
    return b ? Math.max(0, b.totalCodes - b.usedCodes) : 0;
  });

  protected readonly usageRate = computed(() => {
    const b = this.batch();
    if (!b || b.totalCodes === 0) return 0;
    return Math.min(100, Math.round((b.usedCodes / b.totalCodes) * 100));
  });

  protected readonly metaKey = computed(() =>
    this.batch()?.totalCodes === 1 ? `${K}.HEADER.META_ONE` : `${K}.HEADER.META_MANY`,
  );

  // ── Filters + paging ───────────────────────────────────────────────────────

  protected onSearch(value: string | undefined) {
    this.searchQuery.set(value ?? '');
    this.currentPage.set(1);
  }

  protected onStatus(value: string) {
    this.statusFilter.set(value as StatusFilter);
    this.currentPage.set(1);
  }

  protected changePage(p: number) {
    if (p < 1 || p > this.totalPages()) return;
    this.currentPage.set(p);
  }

  // ── Copy ───────────────────────────────────────────────────────────────────

  protected async copyCode(code: string) {
    if (await this.write(code)) {
      this.copiedCode.set(code);
      this.later(() => this.copiedCode.set(null));
    }
  }

  protected async copyAll() {
    const codes = this.filteredCodes()
      .map((c) => c.code)
      .join('\n');
    if (!codes) return;
    if (await this.write(codes)) {
      this.copiedAll.set(true);
      this.later(() => this.copiedAll.set(false));
    }
  }

  private async write(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      toast.error(this.translate.instant(`${K}.TOAST.COPY_FAILED`));
      return false;
    }
  }

  private later(fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, 1800);
    this.timers.add(t);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected getInitials(name: string | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0][0];
  }

  protected delay(i: number): number {
    return Math.min(i, 8) * 0.04;
  }
}