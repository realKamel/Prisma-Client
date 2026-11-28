import { booleanAttribute, computed, Directive, effect, input, signal } from '@angular/core';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Add `appImagePlaceholder` to any <img> and keep using a normal src.
 *
 *   <img appImagePlaceholder [src]="url" alt="" class="w-64 aspect-video object-cover" />
 *
 * - loading        -> translucent pulsing skeleton with the Wasla logo (the image is not shown yet)
 * - done           -> the image, shown all at once
 * - error / no url -> the same skeleton and logo, still (no pulse), instead of a broken image
 *
 * Needs image-placeholder.css in your global styles and the two wasla-ph-*.svg files in /assets/logo/.
 *
 * Optional: eager -> disable lazy loading
 */
@Directive({
  selector: 'img[appImagePlaceholder]',
  standalone: true,
  host: {
    '[attr.src]': 'currentSrc()',
    '[attr.loading]': 'eager() ? "eager" : "lazy"',
    '[attr.fetchpriority]': 'eager() ? "high" : null',
    '[attr.aria-busy]': 'state() === "loading" ? "true" : null',
    decoding: 'async',
    '[class]': 'stateClasses()',
  },
})
export class ImagePlaceholderDirective {
  /** The image's own src (static or bound). */
  readonly src = input<string | null | undefined>(null);
  readonly eager = input(false, { transform: booleanAttribute });

  // Outcome of the last download, tracked by URL so it resets whenever src changes.
  private readonly result = signal<{ url: string; ok: boolean } | null>(null);

  constructor() {
    // Download the image off-screen; it is only shown once fully loaded.
    effect((onCleanup) => {
      const url = this.src();
      if (!url || typeof Image === 'undefined') return;

      let stale = false;
      onCleanup(() => (stale = true));

      const probe = new Image();
      probe.onload = () => !stale && this.result.set({ url, ok: true });
      probe.onerror = () => !stale && this.result.set({ url, ok: false });
      probe.src = url;
    });
  }

  protected readonly state = computed<'empty' | 'loading' | 'loaded' | 'error'>(() => {
    const url = this.src();
    if (!url) return 'empty';
    const r = this.result();
    if (!r || r.url !== url) return 'loading';
    return r.ok ? 'loaded' : 'error';
  });

  // Only a fully loaded image is shown; every other state shows the blank pixel + placeholder.
  protected readonly currentSrc = computed(() => (this.state() === 'loaded' ? this.src() : BLANK));

  protected readonly stateClasses = computed(() => {
    switch (this.state()) {
      case 'loaded':
        return '';
      case 'loading':
        return 'app-img-ph animate-pulse bg-black/5 dark:bg-white/10';
      default: // 'empty' | 'error'
        return 'app-img-ph app-img-ph-fallback';
    }
  });
}