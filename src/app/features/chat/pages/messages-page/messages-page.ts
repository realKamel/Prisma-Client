import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, DestroyRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';

import { LanguageService } from '../../../../core/services/language/language';
import { BELOW_MD_QUERY } from '../../../../shared/breakpoints';
import { ChatThreadComponent } from '../../components/chat-thread/chat-thread';
import { ConversationListComponent } from '../../components/conversation-list/conversation-list';
import { NewChatDialogComponent } from '../../components/new-chat-dialog/new-chat-dialog';
import { ChatContact, ChatMessage, MessageDelivery, ThreadItem } from '../../models/chat.models';
import { dayKey, isToday, isYesterday } from '../../services/chat-day';
import { ChatDirectoryService } from '../../services/chat-directory.service';
import { ChatStoreService } from '../../services/chat-store.service';

/** The pane's leave runs for `duration-200`; the extra margin covers the frame. */
const PANE_LEAVE_MS = 260;

@Component({
  selector: 'app-messages-page',
  imports: [ConversationListComponent, ChatThreadComponent, NewChatDialogComponent, TranslatePipe],
  templateUrl: './messages-page.html',
  host: { class: 'block' },
})
export class MessagesPageComponent implements OnInit {
  private readonly store = inject(ChatStoreService);
  private readonly directory = inject(ChatDirectoryService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly thread = viewChild(ChatThreadComponent);

  protected readonly conversations = this.store.conversations;
  protected readonly activeConversation = this.store.activeConversation;
  protected readonly activeConversationId = this.store.activeConversationId;
  protected readonly isLoadingConversations = this.store.isLoadingConversations;
  protected readonly hasLoadedConversations = this.store.hasLoadedConversations;
  protected readonly totalUnread = this.store.totalUnread;
  protected readonly isLoadingMessages = this.store.isLoadingMessages;
  protected readonly isLoadingOlder = this.store.isLoadingOlder;
  protected readonly hasOlderMessages = this.store.hasOlderMessages;
  protected readonly connectionState = this.store.connectionState;

  protected readonly isNewChatOpen = signal(false);

  /**
   * Below Tailwind's `md` the messenger shows one pane at a time (list or open
   * thread); from `md` up the two panes share the frame. The template renders the
   * panes with `@if` so `animate.enter` / `animate.leave` can run the swap.
   */
  protected readonly isSinglePane = toSignal(
    this.breakpoints.observe(BELOW_MD_QUERY).pipe(map((state) => state.matches)),
    {
      initialValue:
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          ? window.matchMedia(BELOW_MD_QUERY).matches
          : false,
    },
  );

  /**
   * Phone pane state. It leads the store on close on purpose: the thread pane
   * keeps its content while `animate.leave` slides it out, and the store drops
   * the conversation only once the animation has finished.
   */
  private readonly isPhoneThreadOpen = signal(false);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly isThreadOpen = computed(
    () => !!this.activeConversation() && (!this.isSinglePane() || this.isPhoneThreadOpen()),
  );

  /** Messages flattened into virtual-scroll rows (day dividers + bubbles). */
  protected readonly threadItems = computed<ThreadItem[]>(() => this.buildThreadItems());

  /** Display names of the people typing in the open thread. */
  protected readonly typingNames = computed(() =>
    this.store
      .activeTyping()
      .map((indicator) => this.directory.find(indicator.userId)?.name ?? '')
      .filter((name): name is string => name.length > 0),
  );

  public ngOnInit(): void {
    void this.directory.ensureLoaded();

    if (this.store.connectionState() !== 'connected') {
      void this.store.ensureConnected();
    }

    this.destroyRef.onDestroy(() => {
      this.clearCloseTimer();

      // Leaving the page must not leave a thread open: the store would keep
      // marking incoming messages as read while nobody is looking at them.
      this.store.closeConversation();
    });
  }

  protected async selectConversation(conversationId: string): Promise<void> {
    if (this.store.activeConversationId() === conversationId) return;

    this.clearCloseTimer();
    this.isPhoneThreadOpen.set(true);
    await this.store.openConversation(conversationId);
  }

  protected closeThread(): void {
    this.clearCloseTimer();
    this.isPhoneThreadOpen.set(false);

    if (!this.isSinglePane()) {
      this.store.closeConversation();
      return;
    }

    // Let the pane finish its leave animation with the conversation still open,
    // then drop it. Closing immediately would swap the thread for the empty
    // state halfway through the slide.
    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      this.store.closeConversation();
    }, PANE_LEAVE_MS);
  }

  private clearCloseTimer(): void {
    if (this.closeTimer === null) return;

    clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  protected async loadOlderMessages(): Promise<void> {
    const thread = this.thread();
    const anchor = thread?.beginHistoryLoad() ?? null;
    const added = await this.store.loadOlderMessages();

    // Restore even when nothing was added, so the measuring window always closes.
    if (anchor) {
      thread?.restoreScrollAnchor(anchor);
    } else if (added > 0) {
      thread?.scrollToEnd();
    }
  }

  protected async sendMessage(content: string): Promise<void> {
    await this.store.sendMessage(content);
    this.thread()?.scrollToEnd();
  }

  protected retryMessage(localId: string): void {
    void this.store.retryMessage(localId);
  }

  protected onTyping(isTyping: boolean): void {
    this.store.sendTyping(isTyping);
  }

  protected reconnect(): void {
    void this.store.ensureConnected();
  }

  protected openNewChat(): void {
    this.isNewChatOpen.set(true);
  }

  protected closeNewChat(): void {
    this.isNewChatOpen.set(false);
  }

  protected async startConversation(userId: string): Promise<void> {
    this.isNewChatOpen.set(false);
    this.clearCloseTimer();
    this.isPhoneThreadOpen.set(true);
    await this.store.startDirectConversation(userId);
  }

  private buildThreadItems(): ThreadItem[] {
    const me = this.store.currentUserId();
    const conversation = this.activeConversation();
    const pending = this.store.activePending();
    const readAt = this.store.activeReadAt();
    const contacts = this.directory.contacts();

    // Delivered messages first, then the outbox — pending rows are always the
    // newest thing the viewer wrote.
    const outgoing: { message: ChatMessage; delivery: MessageDelivery }[] = [
      ...this.store.activeMessages().map((message) => ({
        message,
        delivery: 'sent' as const,
      })),
      ...pending.map((entry) => ({
        message: {
          id: entry.id,
          conversationId: entry.conversationId,
          senderId: entry.senderId,
          content: entry.content,
          sentAt: entry.sentAt,
        },
        delivery: entry.delivery,
      })),
    ];

    // Translation lookup is not reactive: reading the language signal makes the
    // computed re-run after a locale switch.
    this.language.lang();

    const unknownContact = this.translate.instant('CHAT.UNKNOWN_CONTACT');
    const items: ThreadItem[] = [];
    let currentDay = '';
    let previousSender = '';

    outgoing.forEach(({ message, delivery }) => {
      const day = dayKey(message.sentAt);

      if (day !== currentDay) {
        items.push({
          kind: 'date',
          id: `day-${day}`,
          at: message.sentAt,
          labelKey: isToday(message.sentAt)
            ? 'CHAT.TODAY'
            : isYesterday(message.sentAt)
              ? 'CHAT.YESTERDAY'
              : null,
        });
        currentDay = day;
        previousSender = '';
      }

      items.push(
        this.toMessageItem(message, {
          me,
          contacts,
          readAt,
          unknownContact,
          isGroup: !!conversation?.isGroup,
          previousSender,
          delivery,
        }),
      );

      previousSender = message.senderId;
    });

    return items;
  }

  private toMessageItem(
    message: ChatMessage,
    context: {
      me: string | null;
      contacts: ReadonlyMap<string, ChatContact>;
      readAt: number;
      unknownContact: string;
      isGroup: boolean;
      previousSender: string;
      delivery: MessageDelivery;
    },
  ): ThreadItem {
    const isMine = message.senderId === context.me;
    const authorName = context.contacts.get(message.senderId)?.name ?? context.unknownContact;
    const sentAt = new Date(message.sentAt).getTime();

    const isRead = context.delivery === 'sent' && isMine && sentAt <= context.readAt;

    return {
      kind: 'message',
      id: message.id,
      message,
      isMine,
      authorName,
      showAuthor: context.isGroup && !isMine && context.previousSender !== message.senderId,
      isRead,
      delivery: context.delivery,
    };
  }
}
