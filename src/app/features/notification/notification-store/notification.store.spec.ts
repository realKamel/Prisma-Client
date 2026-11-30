import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { AuthStoreService } from '../../../core/services/auth/auth-store.service';
import {
  NotificationDto,
  NotificationPage,
  NotificationType,
} from '../models/notifications.models';
import { NotificationsApiService } from '../services/notifications-api/notifications-api.service';
import { NotificationsHubService } from '../services/notifications-hub/notifications-hub.service';
import { NotificationStore } from './notification.store';

vi.mock('ngx-sonner', () => ({ toast: vi.fn() }));

const notification = (
  id: string,
  createdAt: string,
  readAt: string | null = null,
): NotificationDto => ({
  id,
  type: NotificationType.Announcement,
  title: `Title ${id}`,
  message: `Message ${id}`,
  createdAt,
  readAt,
});

const page = (items: NotificationDto[], nextCursor: string | null = null): NotificationPage => ({
  items,
  nextCursor,
  hasMore: nextCursor !== null,
});

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('NotificationStore', () => {
  let received$: Subject<readonly NotificationDto[]>;
  let serverItems: NotificationDto[];
  let unreadOnServer: number;
  let markAsReadCalls: string[];
  let markAllAsReadCalls: number;

  beforeEach(() => {
    received$ = new Subject();
    serverItems = [notification('n0', '2026-01-01T00:00:00Z')];
    unreadOnServer = 1;
    markAsReadCalls = [];
    markAllAsReadCalls = 0;

    TestBed.configureTestingModule({
      providers: [
        {
          provide: NotificationsApiService,
          useValue: {
            getNotifications: () => of(page(serverItems)),
            getUnreadCount: () => of(unreadOnServer),
            markAsRead: (id: string) => {
              markAsReadCalls.push(id);
              return of(void 0);
            },
            markAllAsRead: () => {
              markAllAsReadCalls += 1;
              return of(void 0);
            },
          },
        },
        {
          provide: NotificationsHubService,
          useValue: {
            state: signal('connected'),
            received$,
            reconnected$: new Subject<void>(),
            connect: () => Promise.resolve(),
            disconnect: () => Promise.resolve(),
          },
        },
        {
          provide: AuthStoreService,
          useValue: {
            isAuthChecked: signal(true),
            isLoggedIn: signal(true),
            user: signal({ id: 'me' }),
          },
        },
      ],
    });
  });

  it('merges pushed notifications, bumps the badge and ignores duplicates', async () => {
    const store = TestBed.inject(NotificationStore);

    TestBed.tick();
    await flush();

    expect(store.items().map((item) => item.id)).toEqual(['n0']);
    expect(store.unreadCount()).toBe(1);

    received$.next([
      notification('n2', '2026-01-01T00:00:02Z'),
      notification('n1', '2026-01-01T00:00:01Z'),
    ]);
    received$.next([notification('n1', '2026-01-01T00:00:01Z')]);

    expect(store.items().map((item) => item.id)).toEqual(['n2', 'n1', 'n0']);
    expect(store.unreadCount()).toBe(3);
  });

  it('marks everything read locally and tells the server', async () => {
    const store = TestBed.inject(NotificationStore);

    TestBed.tick();
    await flush();
    received$.next([notification('n1', '2026-01-01T00:00:01Z')]);

    await store.markAllAsRead();

    expect(store.unreadCount()).toBe(0);
    expect(store.hasUnread()).toBe(false);
    expect(store.items().every((item) => item.readAt !== null)).toBe(true);
    expect(markAllAsReadCalls).toBe(1);
  });

  it('moves the badge before the read request settles', async () => {
    const store = TestBed.inject(NotificationStore);

    TestBed.tick();
    await flush();
    received$.next([notification('n1', '2026-01-01T00:00:01Z')]);

    const read = store.markAsRead('n1');

    expect(store.unreadCount()).toBe(1);

    await read;

    expect(markAsReadCalls).toEqual(['n1']);
    expect(store.items().find((item) => item.id === 'n1')?.readAt).not.toBeNull();
  });
});
