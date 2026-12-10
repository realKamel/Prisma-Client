import { computed, DestroyRef, effect, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toast } from 'ngx-sonner';
import { firstValueFrom } from 'rxjs';
import { AuthStoreService } from '../../../core/services/auth/auth-store.service';
import { NotificationDto, NotificationsQueryCursor } from '../models/notifications.models';
import { NotificationsApiService } from '../services/notifications-api/notifications-api.service';
import { NotificationsHubService } from '../services/notifications-hub/notifications-hub.service';

const PAGE_SIZE = 20;

/**
 * Root store for the notification feature.
 *
 * The SignalR connection follows the session: it opens once the user is
 * authenticated and closes on logout. Incoming batches are merged into the list,
 * bump the unread badge and surface a toast. Read receipts are the one local-first
 * mutation — the badge updates immediately and the server state wins again on the
 * next resync if the call fails.
 */
@Service()
export class NotificationStore {
  private readonly api = inject(NotificationsApiService);
  private readonly hub = inject(NotificationsHubService);
  private readonly auth = inject(AuthStoreService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly itemsState = signal<readonly NotificationDto[]>([]);
  private readonly unreadState = signal(0);
  private readonly loadingState = signal(false);
  private readonly loadingMoreState = signal(false);
  private readonly hasMoreState = signal(false);

  private nextCursor: NotificationsQueryCursor | null = null;
  /** Bumped on logout; responses that land for a previous session are dropped. */
  private sessionGeneration = 0;
  private started = false;
  private connectAttempt: Promise<void> | null = null;

  public readonly items = this.itemsState.asReadonly();
  public readonly unreadCount = this.unreadState.asReadonly();
  public readonly hasUnread = computed(() => this.unreadState() > 0);
  public readonly isLoading = this.loadingState.asReadonly();
  public readonly isLoadingMore = this.loadingMoreState.asReadonly();
  public readonly hasMore = this.hasMoreState.asReadonly();

  constructor() {
    // Follow the session: connect after login/refresh, tear down on logout.
    effect(() => {
      const ready = this.auth.isAuthChecked() && this.auth.isLoggedIn() && !!this.auth.user();

      if (ready) {
        void this.start();
      } else {
        void this.stop();
      }
    });

    this.hub.received$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((batch) => this.handleIncoming(batch));

    this.hub.reconnected$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.resync());
  }

  /** Hydrates the newest page. Safe to call repeatedly. */
  public async refresh(): Promise<void> {
    if (!this.started) return;

    const generation = this.sessionGeneration;
    this.loadingState.set(true);

    try {
      const page = await firstValueFrom(this.api.getNotifications(null, PAGE_SIZE));

      if (generation !== this.sessionGeneration) return;

      this.itemsState.set(page.items);
      this.nextCursor = page.nextCursor;
      this.hasMoreState.set(page.hasMore);
    } catch {
      // Notifications are an enhancement: the badge simply stays as it was and the
      // next reconnect retries. Failures here must never surface as page errors.
    } finally {
      if (generation === this.sessionGeneration) {
        this.loadingState.set(false);
      }
    }
  }

  /** Appends the next cursor page (oldest loaded first when the panel scrolls). */
  public async loadMore(): Promise<void> {
    if (!this.started || this.loadingMoreState() || !this.hasMoreState() || !this.nextCursor) {
      return;
    }

    const generation = this.sessionGeneration;
    this.loadingMoreState.set(true);

    try {
      const page = await firstValueFrom(this.api.getNotifications(this.nextCursor, PAGE_SIZE));

      if (generation !== this.sessionGeneration) return;

      const known = new Set(this.itemsState().map((item) => item.id));
      const older = page.items.filter((item) => !known.has(item.id));

      this.itemsState.update((items) => [...items, ...older]);
      this.nextCursor = page.nextCursor;
      this.hasMoreState.set(page.hasMore);
    } catch {
      // Keep the cursor so the next attempt picks up where this one stopped.
    } finally {
      if (generation === this.sessionGeneration) {
        this.loadingMoreState.set(false);
      }
    }
  }

  /** Marks one notification read. The badge moves before the request settles. */
  public async markAsRead(id: string): Promise<void> {
    const target = this.itemsState().find((item) => item.id === id);

    if (!target || target.readAt) return;

    this.applyLocally(id);

    try {
      await firstValueFrom(this.api.markAsRead(id));
    } catch {
      await this.refreshUnreadCount();
    }
  }

  /** Marks every unread notification read. */
  public async markAllAsRead(): Promise<void> {
    if (!this.hasUnread()) return;

    const readAt = new Date().toISOString();

    this.itemsState.update((items) =>
      items.map((item) => (item.readAt ? item : { ...item, readAt })),
    );
    this.unreadState.set(0);

    try {
      await firstValueFrom(this.api.markAllAsRead());
    } catch {
      await this.resync();
    }
  }

  private async start(): Promise<void> {
    if (this.started) return;

    this.started = true;

    const attempt =
      this.connectAttempt ??
      (this.connectAttempt = this.hub.connect().finally(() => {
        this.connectAttempt = null;
      }));

    try {
      await attempt;
    } catch {
      // Realtime is optional: the list and badge still hydrate over REST.
    }

    await Promise.all([this.refresh(), this.refreshUnreadCount()]);
  }

  private async stop(): Promise<void> {
    const wasStarted = this.started;

    this.started = false;
    this.sessionGeneration += 1;
    this.itemsState.set([]);
    this.unreadState.set(0);
    this.hasMoreState.set(false);
    this.loadingState.set(false);
    this.loadingMoreState.set(false);
    this.nextCursor = null;

    if (wasStarted) {
      await this.hub.disconnect();
    }
  }

  private async resync(): Promise<void> {
    if (!this.started) return;

    await Promise.all([this.refresh(), this.refreshUnreadCount()]);
  }

  private async refreshUnreadCount(): Promise<void> {
    const generation = this.sessionGeneration;

    try {
      const count = await firstValueFrom(this.api.getUnreadCount());

      if (generation === this.sessionGeneration) {
        this.unreadState.set(count);
      }
    } catch {
      // The badge keeps its last known value; the next reconnect retries.
    }
  }

  private handleIncoming(batch: readonly NotificationDto[]): void {
    if (batch.length === 0) return;

    const known = new Set(this.itemsState().map((item) => item.id));
    const fresh = batch.filter((item) => !known.has(item.id));

    if (fresh.length === 0) return;

    const unread = fresh.filter((item) => !item.readAt).length;

    if (unread > 0) {
      this.unreadState.update((count) => count + unread);
    }

    this.itemsState.update((items) =>
      [...fresh, ...items].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    );

    const latest = fresh[0];

    toast(latest.title, {
      description: latest.message,
      duration: 6_000,
    });
  }

  private applyLocally(id: string): void {
    const readAt = new Date().toISOString();

    this.itemsState.update((items) =>
      items.map((item) => (item.id === id ? { ...item, readAt } : item)),
    );
    this.unreadState.update((count) => Math.max(0, count - 1));
  }
}
