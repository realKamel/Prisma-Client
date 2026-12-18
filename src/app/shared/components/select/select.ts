import { CdkListbox, ListboxValueChangeEvent, CdkOption } from '@angular/cdk/listbox';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, ElementRef, computed, forwardRef, inject, input, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { bootstrapCheckLg, bootstrapChevronDown } from '@ng-icons/bootstrap-icons';
import { NgmMotionDirective } from '@scripttype/ng-motion';

export type SelectValue = string | number;

export interface SelectOption {
  value: SelectValue;
  label: string;
}

@Component({
  selector: 'app-select',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, CdkListbox, CdkOption, NgIcon, NgmMotionDirective],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
  viewProviders: [provideIcons({ bootstrapCheckLg, bootstrapChevronDown })],
  host: { class: 'relative block min-w-0' },
  template: `
    <button
      #trigger
      type="button"
      cdkOverlayOrigin
      #origin="cdkOverlayOrigin"
      [attr.id]="inputId()"
      [disabled]="formDisabled()"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="ariaLabel()"
      (click)="toggle()"
      (keydown.arrowdown)="onTriggerArrow($event)"
      class="bg-surface-subtle text-ink focus-visible:border-border-focus flex h-12 w-full items-center gap-2 border-2 ps-4 pe-4 text-start text-base font-semibold transition-colors focus-visible:shadow-[0_0_0_4px_rgba(var(--color-primary-rgb),0.10)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      [class]="triggerClass()"
    >
      <span
        class="min-w-0 flex-1 truncate"
        [class.text-muted]="!selected()"
      >
        {{ selected()?.label ?? placeholder() }}
      </span>
      <ng-icon
        name="bootstrapChevronDown"
        class="text-muted shrink-0 transition-transform"
        [class.rotate-180]="open()"
      />
    </button>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayWidth]="width()"
      (overlayOutsideClick)="onOutsideClick($event)"
      (overlayKeydown)="onOverlayKey($event)"
      (attach)="onAttach()"
      (detach)="close(true)"
    >
      <ul
        cdkListbox
        [cdkListboxValue]="selectedList()"
        (cdkListboxValueChange)="onPick($event)"
        [attr.aria-label]="ariaLabel()"
        class="bg-surface border-border rounded-card max-h-60 overflow-y-auto border p-1 shadow-xl outline-none"
        ngmMotion
        [initial]="{ opacity: 0, y: -6 }"
        [animate]="{ opacity: 1, y: 0 }"
        [transition]="{ type: 'spring', stiffness: 420, damping: 32 }"
      >
        @for (o of allOptions(); track o.value) {
          <li
            cdkOption
            [cdkOption]="o.value"
            (click)="close(true)"
            class="text-ink hover:bg-surface-subtle focus:bg-surface-subtle aria-selected:text-primary-light flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold outline-none aria-selected:font-bold"
          >
            <span class="min-w-0 break-words">{{ o.label }}</span>
            @if (o.value === value()) {
              <ng-icon
                name="bootstrapCheckLg"
                class="shrink-0"
              />
            }
          </li>
        }
      </ul>
    </ng-template>
  `,
})
export class SelectComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly listbox = viewChild(CdkListbox, { read: ElementRef });

  public readonly options = input<SelectOption[]>([]);
  /** Optional first row, e.g. "All lessons". */
  public readonly defaultOption = input<SelectOption | null>(null);
  public readonly placeholder = input('');
  public readonly ariaLabel = input<string | null>(null);
  /** Extra classes for the trigger: radius and border color. */
  public readonly triggerClass = input('');
  /** Put on the trigger so a <label for> can target it. */
  public readonly inputId = input<string | null>(null);

  protected readonly open = signal(false);
  protected readonly width = signal(0);
  protected readonly value = signal<SelectValue | null>(null);
  protected readonly formDisabled = signal(false);

  protected readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  ];

  protected readonly allOptions = computed(() => {
    const first = this.defaultOption();
    return first ? [first, ...this.options()] : this.options();
  });

  protected readonly selected = computed(
    () => this.allOptions().find((o) => o.value === this.value()) ?? null,
  );

  protected readonly selectedList = computed<SelectValue[]>(() => {
    const v = this.value();
    return v === null ? [] : [v];
  });

  private onChange: (v: SelectValue | null) => void = () => {};
  private onTouched: () => void = () => {};

  // ── ControlValueAccessor ───────────────────────────────────────────────────

  public writeValue(v: SelectValue | null | undefined) {
    this.value.set(v ?? null);
  }

  public registerOnChange(fn: (v: SelectValue | null) => void) {
    this.onChange = fn;
  }

  public registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  public setDisabledState(disabled: boolean) {
    this.formDisabled.set(disabled);
    if (disabled) this.open.set(false);
  }

  // ── Open / close ───────────────────────────────────────────────────────────

  protected toggle() {
    if (this.open()) this.close(true);
    else this.openPanel();
  }

  protected onTriggerArrow(e: Event) {
    e.preventDefault();
    this.openPanel();
  }

  private openPanel() {
    if (this.formDisabled()) return;
    this.width.set(this.host.nativeElement.offsetWidth);
    this.open.set(true);
  }

  protected close(refocus = false) {
    if (!this.open()) return;
    this.open.set(false);
    this.onTouched();
    if (refocus) this.trigger().nativeElement.focus();
  }

  protected onAttach() {
    queueMicrotask(() => this.listbox()?.nativeElement.focus());
  }

  protected onOutsideClick(e: MouseEvent) {
    if (this.host.nativeElement.contains(e.target as Node)) return;
    this.close();
  }

  protected onOverlayKey(e: KeyboardEvent) {
    if (e.key === 'Tab') this.close(true);
  }

  protected onPick(e: ListboxValueChangeEvent<SelectValue>) {
    const next = e.value[0] ?? null;
    if (next !== this.value()) {
      this.value.set(next);
      this.onChange(next);
    }
    this.close(true);
  }
}