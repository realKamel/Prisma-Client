import { Service } from '@angular/core';
import { HubConnection } from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import { SignalRHub } from '../../../core/services/realtime/signalr-hub';
import {
  ChatMessage,
  MessageReadReceipt,
  PresenceChange,
  TypingIndicator,
  UnreadCount,
} from '../models/chat.models';

/**
 * Transport-only wrapper around the `/api/hubs/chat` SignalR hub. Connection
 * lifecycle, reconnects and the guarded `invoke` come from {@link SignalRHub}.
 *
 * Server contract (`IChatHubClient`):
 *   ReceiveMessage · MessageRead · UserTyping · UnreadCountUpdated · UserPresenceChanged
 * Client methods (`ChatHub`):
 *   JoinConversation · LeaveConversation · SendMessage · MarkAsRead · SendTypingIndicator
 * `SendMessage` takes a client-generated idempotency key and returns the stored
 * message, so a retry after a lost response never creates a duplicate.
 */
@Service()
export class ChatHubService extends SignalRHub {
  protected readonly hubUrl = '/api/hubs/chat';

  private readonly messageSubject = new Subject<ChatMessage>();
  private readonly readReceiptSubject = new Subject<MessageReadReceipt>();
  private readonly typingSubject = new Subject<TypingIndicator>();
  private readonly unreadCountSubject = new Subject<UnreadCount>();
  private readonly presenceSubject = new Subject<PresenceChange>();

  public readonly messages$: Observable<ChatMessage> = this.messageSubject.asObservable();
  public readonly readReceipts$: Observable<MessageReadReceipt> =
    this.readReceiptSubject.asObservable();
  public readonly typing$: Observable<TypingIndicator> = this.typingSubject.asObservable();
  public readonly unreadCounts$: Observable<UnreadCount> = this.unreadCountSubject.asObservable();
  public readonly presence$: Observable<PresenceChange> = this.presenceSubject.asObservable();

  public async joinConversation(conversationId: string): Promise<void> {
    await this.invoke('JoinConversation', conversationId);
  }

  public async leaveConversation(conversationId: string): Promise<void> {
    await this.invoke('LeaveConversation', conversationId);
  }

  public async sendMessage(
    conversationId: string,
    content: string,
    clientMessageId: string,
  ): Promise<ChatMessage> {
    return this.invoke<ChatMessage>('SendMessage', conversationId, content, clientMessageId);
  }

  public async markAsRead(conversationId: string, lastMessageId: string): Promise<void> {
    await this.invoke('MarkAsRead', conversationId, lastMessageId);
  }

  public async sendTyping(conversationId: string, isTyping: boolean): Promise<void> {
    await this.invoke('SendTypingIndicator', conversationId, isTyping);
  }

  protected registerHandlers(connection: HubConnection): void {
    connection.on('ReceiveMessage', (message: ChatMessage) => this.messageSubject.next(message));
    connection.on('MessageRead', (receipt: MessageReadReceipt) =>
      this.readReceiptSubject.next(receipt),
    );
    connection.on('UserTyping', (indicator: TypingIndicator) => this.typingSubject.next(indicator));
    connection.on('UnreadCountUpdated', (update: UnreadCount) =>
      this.unreadCountSubject.next(update),
    );
    connection.on('UserPresenceChanged', (presence: PresenceChange) =>
      this.presenceSubject.next(presence),
    );
  }
}
