import {
  afterNextRender,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  OnChanges,
  signal,
} from '@angular/core';

/**
 * Animates a block between 0 and its natural height.
 *
 * The host's FIRST child element must wrap the content. Height is measured with
 * a ResizeObserver, so it needs no knowledge of the content and works in every
 * browser (animating `grid-template-rows` does not on older Safari).
 *
 * Open/close animates. Content that resizes while open (a nested collapse, a
 * language change) follows instantly instead, so nested collapses never chase
 * each other.
 */
@Directive({
  selector: '[appCollapse]',
  host: {
    class:
      'block overflow-hidden duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-0',
    '[style.height]': 'height()',
    '[style.transition-property]': 'following() ? "none" : "height"',
    '[attr.inert]': 'open() ? null : ""',
  },
})
export class CollapseDirective implements OnChanges {
  public readonly open = input.required<boolean>({ alias: 'appCollapse' });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly measured = signal<number | null>(null);

  /** True while the content is resizing on its own (not because `open` flipped). */
  protected readonly following = signal(false);

  protected readonly height = computed(() => {
    if (!this.open()) return '0px';
    const px = this.measured();
    return px === null ? 'auto' : `${px}px`;
  });

  constructor() {
    afterNextRender(() => {
      const content = this.host.nativeElement.firstElementChild;
      if (!content) return;

      const observer = new ResizeObserver(() => {
        this.measured.set(Math.ceil(content.getBoundingClientRect().height));
        if (this.open()) this.following.set(true);
      });
      observer.observe(content);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  public ngOnChanges(): void {
    // `open` flipped: restore the transition before the new height is applied.
    this.following.set(false);
  }
}