import { Component, computed, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

export interface SwitchOption<T extends string = string> {
  value: T;
  /** Translation key (or plain text) used as the accessible name. */
  ariaLabel: string;
  /** Visible text. Ignored when `icon` is set. */
  label?: string;
  icon?: string;
}

/**
 * Compact two-or-more way switch with a sliding thumb. Fixed segment width
 * (2.25rem) on purpose: it never stretches or shrinks, so it looks the same in
 * the bar, the dropdown and the phone menu. The thumb direction follows `dir`.
 *
 * The thumb takes its colour from `--nav-accent` (set on the navbar), falling
 * back to the primary colour where that variable is absent (CDK overlays).
 */
@Component({
  selector: 'app-segmented-switch',
  imports: [NgIcon, TranslatePipe],
  host: { class: 'inline-flex' },
  template: `
    <div
      role="group"
      [attr.aria-label]="label()"
      class="border-border bg-surface-subtle relative inline-flex rounded-full border p-0.5"
    >
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0.5 inset-s-0.5 w-9 translate-x-[calc(var(--i)*100%)] rounded-full bg-[color-mix(in_srgb,var(--nav-accent,var(--color-primary))_26%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--nav-accent,var(--color-primary))_55%,transparent)] transition-transform duration-[450ms] ease-[cubic-bezier(0.34,1.3,0.5,1)] motion-reduce:transition-none rtl:translate-x-[calc(var(--i)*-100%)]"
        [style.--i]="index()"
      ></span>

      @for (option of options(); track option.value) {
        <button
          type="button"
          class="relative grid h-7 w-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-xs font-bold transition-colors duration-300"
          [class.text-ink]="option.value === value()"
          [class.text-muted]="option.value !== value()"
          [attr.aria-pressed]="option.value === value()"
          [attr.aria-label]="option.ariaLabel | translate"
          (click)="value.set(option.value)"
        >
          @if (option.icon) {
            <ng-icon
              [name]="option.icon"
              class="text-[0.95rem]"
              aria-hidden="true"
            />
          } @else {
            {{ option.label }}
          }
        </button>
      }
    </div>
  `,
})
export class SegmentedSwitchComponent<T extends string = string> {
  public readonly options = input.required<SwitchOption<T>[]>();
  public readonly value = model.required<T>();
  public readonly label = input('');

  protected readonly index = computed(() =>
    Math.max(
      0,
      this.options().findIndex((o) => o.value === this.value()),
    ),
  );
}