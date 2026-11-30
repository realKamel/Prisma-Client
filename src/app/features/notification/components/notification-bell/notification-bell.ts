import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import {
  bootstrapAwardFill,
  bootstrapBell,
  bootstrapChatDotsFill,
  bootstrapCheck2All,
  bootstrapInbox,
  bootstrapJournalText,
  bootstrapMegaphoneFill,
  bootstrapPersonPlusFill,
  bootstrapPlayCircleFill,
  bootstrapXCircleFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { RelativeTimePipe } from '../../../../shared/pipes/relative-time/relative-time.pipe';
import { NotificationDto, NotificationType } from '../../models/notifications.models';
import { NotificationStore } from '../../notification-store/notification.store';

/** Glyph shown next to a notification, bucketed by what the notification is about. */
const ICON_BY_TYPE: Readonly<Record<string, string>> = {
  [NotificationType.MessageReceived]: 'bootstrapChatDotsFill',
  [NotificationType.Announcement]: 'bootstrapMegaphoneFill',
  [NotificationType.EnrollmentCreated]: 'bootstrapPersonPlusFill',
  [NotificationType.EnrollmentCompleted]: 'bootstrapPersonPlusFill',
  [NotificationType.StudentAssignmentSubmitted]: 'bootstrapJournalText',
  [NotificationType.VideoProcessingCompleted]: 'bootstrapPlayCircleFill',
  [NotificationType.VideoProcessingFailed]: 'bootstrapXCircleFill',
  [NotificationType.LessonPublished]: 'bootstrapJournalText',
  [NotificationType.LessonUpdated]: 'bootstrapJournalText',
  [NotificationType.ExamPublished]: 'bootstrapJournalText',
  [NotificationType.ExamScorePublished]: 'bootstrapAwardFill',
  [NotificationType.AssignmentGraded]: 'bootstrapAwardFill',
};

/**
 * Header bell for both shells (navbar and staff rail): unread badge plus a panel
 * of the newest notifications. All state lives in {@link NotificationStore}, so
 * the same instance also feeds toasts and any surface that wants the count.
 */
@Component({
  selector: 'app-notification-bell',
  imports: [CdkConnectedOverlay, NgIcon, TranslatePipe, RelativeTimePipe],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css',
  viewProviders: [
    provideIcons({
      bootstrapAwardFill,
      bootstrapBell,
      bootstrapChatDotsFill,
      bootstrapCheck2All,
      bootstrapInbox,
      bootstrapJournalText,
      bootstrapMegaphoneFill,
      bootstrapPersonPlusFill,
      bootstrapPlayCircleFill,
      bootstrapXCircleFill,
    }),
  ],
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class NotificationBellComponent {
  private readonly store = inject(NotificationStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly isOpen = signal(false);
  protected readonly items = this.store.items;
  protected readonly unreadCount = this.store.unreadCount;
  protected readonly hasUnread = this.store.hasUnread;
  protected readonly isLoading = this.store.isLoading;
  protected readonly isLoadingMore = this.store.isLoadingMore;
  protected readonly hasMore = this.store.hasMore;

  /**
   * The panel lives in a CDK overlay, not next to the button: the navbar and the
   * staff drawer both clip in-flow popups (`overflow: hidden` / `auto`), and the
   * overlay keeps one placement behaviour for both hosts.
   */
  protected readonly overlayPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 12 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -12 },
  ];

  protected readonly badgeLabel = computed(() => {
    const count = this.unreadCount();
    return count > 99 ? '99+' : String(count);
  });

  protected toggle(): void {
    const open = !this.isOpen();

    this.isOpen.set(open);

    // The store hydrates on login; refresh on demand if that attempt was lost.
    if (open && this.items().length === 0 && !this.isLoading()) {
      void this.store.refresh();
    }
  }

  protected close(): void {
    this.isOpen.set(false);
  }

  protected select(item: NotificationDto): void {
    void this.store.markAsRead(item.id);
  }

  protected markAll(): void {
    void this.store.markAllAsRead();
  }

  protected loadMore(): void {
    void this.store.loadMore();
  }

  protected iconFor(type: NotificationType): string {
    return ICON_BY_TYPE[type] ?? 'bootstrapBell';
  }

  protected onOutsideClick(event: MouseEvent): void {
    // The trigger's own click toggles the panel; every other outside click closes it.
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }
}
