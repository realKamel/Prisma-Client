import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { NotificationStore } from '../../notification-store/notification.store';
import { NotificationBellComponent } from './notification-bell';

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('NotificationBellComponent', () => {
  const store = {
    items: signal([]),
    unreadCount: signal(1),
    hasUnread: signal(true),
    isLoading: signal(false),
    isLoadingMore: signal(false),
    hasMore: signal(false),
    refresh: () => Promise.resolve(),
    markAsRead: () => Promise.resolve(),
    markAllAsRead: () => Promise.resolve(),
    loadMore: () => Promise.resolve(),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: NotificationStore, useValue: store },
        {
          provide: TranslateService,
          useValue: {
            translate: (key: string) => () => key,
            instant: (key: string) => key,
          },
        },
      ],
    });
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((node) => node.remove());
  });

  // The panel lives in a CDK overlay so the navbar and the staff drawer cannot clip it.
  it('opens its panel in an overlay and closes when the trigger is clicked again', async () => {
    const fixture = TestBed.createComponent(NotificationBellComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    expect(document.querySelector('#notification-panel')).toBeNull();

    trigger.click();
    fixture.detectChanges();
    await flush();

    const panel = document.querySelector('#notification-panel');

    expect(panel).not.toBeNull();
    expect(panel?.closest('.cdk-overlay-container')).not.toBeNull();

    trigger.click();
    fixture.detectChanges();
    await flush();

    expect(document.querySelector('#notification-panel')).toBeNull();
  });
});
