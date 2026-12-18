import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { of, Subject } from 'rxjs';
import { AuthStoreService } from '../../../core/services/auth/auth-store.service';
import { LanguageService } from '../../../core/services/language/language';
import { ChatMessage, ConversationSummary, ConversationType } from '../models/chat.models';
import { ChatApiService } from './chat-api.service';
import { ChatDirectoryService } from './chat-directory.service';
import { ChatHubService } from './chat-hub.service';
import { ChatStoreService } from './chat-store.service';

const conversation: ConversationSummary = {
  id: 'c1',
  type: ConversationType.Direct,
  title: null,
  createdAt: '2026-01-01T00:00:00Z',
  lastMessageAt: '2026-01-01T00:00:00Z',
  lastMessageContent: 'hi',
  lastMessageSenderId: 'other',
  unreadCount: 0,
  memberUserIds: ['me', 'other'],
};

const first: ChatMessage = {
  id: 'm1',
  conversationId: 'c1',
  senderId: 'other',
  content: 'one',
  sentAt: '2026-01-01T00:00:01Z',
};

const second: ChatMessage = {
  id: 'm2',
  conversationId: 'c1',
  senderId: 'other',
  content: 'two',
  sentAt: '2026-01-01T00:00:02Z',
};

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('ChatStoreService', () => {
  const messages$ = new Subject<ChatMessage>();
  const markAsReadCalls: string[] = [];
  let resolveMarkRead: (() => void) | null = null;

  const hub = {
    state: signal('connected'),
    isConnected: true,
    messages$,
    readReceipts$: new Subject(),
    typing$: new Subject(),
    unreadCounts$: new Subject(),
    presence$: new Subject(),
    reconnected$: new Subject(),
    connect: () => Promise.resolve(),
    disconnect: () => Promise.resolve(),
    joinConversation: () => Promise.resolve(),
    markAsRead: (_conversationId: string, messageId: string) => {
      markAsReadCalls.push(messageId);
      return new Promise<void>((resolve) => (resolveMarkRead = resolve));
    },
  };

  beforeEach(() => {
    markAsReadCalls.length = 0;
    resolveMarkRead = null;

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ChatApiService,
          useValue: {
            getConversations: () => of([conversation]),
            getMessages: () => of({ items: [first], nextCursor: null, hasMore: false }),
            markAsRead: () => of(void 0),
            sendMessage: () => of(first),
          },
        },
        { provide: ChatHubService, useValue: hub },
        {
          provide: ChatDirectoryService,
          useValue: {
            contacts: signal(new Map()),
            ensureLoaded: () => Promise.resolve(),
            resolve: () => Promise.resolve(),
            reset: () => undefined,
          },
        },
        {
          provide: AuthStoreService,
          useValue: {
            isAuthChecked: signal(true),
            isLoggedIn: signal(true),
            user: signal({ id: 'me' }),
            role: signal('teacher'),
          },
        },
        { provide: LanguageService, useValue: { lang: signal('en') } },
        { provide: TranslateService, useValue: { instant: (key: string) => key } },
      ],
    });
  });

  it('marks a message that arrived while the previous read was in flight', async () => {
    const store = TestBed.inject(ChatStoreService);

    await store.refreshConversations();
    await store.openConversation('c1');
    expect(markAsReadCalls).toEqual(['m1']);

    messages$.next(second);
    await flush();
    expect(markAsReadCalls).toEqual(['m1']);

    resolveMarkRead!();
    await flush();

    expect(markAsReadCalls).toEqual(['m1', 'm2']);
  });
});
