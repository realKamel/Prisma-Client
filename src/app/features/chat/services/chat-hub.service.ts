import { Service, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import {
  ChatConnectionState,
  ChatMessage,
  MessageReadReceipt,
  PresenceChange,
  TypingIndicator,
  UnreadCount,
} from '../models/chat.models';

/** A hub call was attempted while the socket was not connected. */
export class ChatHubOfflineError extends Error {
  constructor(method: string) {
    super(`Chat hub call '${method}' was attempted while offline.`);
    this.name = 'ChatHubOfflineError';
  }
}

/**
 * Transport-only wrapper around the `/hubs/chat` SignalR hub.
 *
 * Server contract (`IChatHubClient`):
 *   ReceiveMessage · MessageRead · UserTyping · UnreadCountUpdated · UserPresenceChanged
 * Client methods (`ChatHub`):
 *   JoinConversation · LeaveConversation · SendMessage · MarkAsRead · SendTypingIndicator
 * `SendMessage` takes a client-generated idempotency key and returns the stored
 * message, so a retry after a lost response never creates a duplicate.
 *
 * Authentication rides on the HttpOnly access-token cookie, so no
 * `accessTokenFactory` is required — the WebSocket handshake carries it.
 */
@Service()
export class ChatHubService {
  // Connection lifecycle exposed as a signal for the UI badges.
  public readonly state = signal<ChatConnectionState>('disconnected');

  private readonly messageSubject = new Subject<ChatMessage>();
  private readonly readReceiptSubject = new Subject<MessageReadReceipt>();
  private readonly typingSubject = new Subject<TypingIndicator>();
  private readonly unreadCountSubject = new Subject<UnreadCount>();
  private readonly presenceSubject = new Subject<PresenceChange>();
  private readonly reconnectedSubject = new Subject<void>();

  public readonly messages$: Observable<ChatMessage> = this.messageSubject.asObservable();
  public readonly readReceipts$: Observable<MessageReadReceipt> =
    this.readReceiptSubject.asObservable();
  public readonly typing$: Observable<TypingIndicator> = this.typingSubject.asObservable();
  public readonly unreadCounts$: Observable<UnreadCount> = this.unreadCountSubject.asObservable();
  public readonly presence$: Observable<PresenceChange> = this.presenceSubject.asObservable();
  public readonly reconnected$: Observable<void> = this.reconnectedSubject.asObservable();

  private connection: HubConnection | null = null;
  private startPromise: Promise<void> | null = null;

  public get isConnected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  // Opens the connection. Safe to call repeatedly — concurrent calls share one attempt.
  public connect(): Promise<void> {
    if (this.isConnected) return Promise.resolve();
    if (this.startPromise) return this.startPromise;

    this.state.set('connecting');

    const connection = this.buildConnection();

    this.connection = connection;

    this.startPromise = connection
      .start()
      .then(() => {
        // A disconnect() may have happened while the handshake was in flight.
        if (this.connection === connection) {
          this.state.set('connected');
        }
      })
      .catch((error: unknown) => {
        if (this.connection === connection) {
          this.connection = null;
          this.state.set('disconnected');
        }
        throw error;
      })
      .finally(() => {
        this.startPromise = null;
      });

    return this.startPromise;
  }

  // Closes the connection and forgets it, so the next `connect()` starts clean.
  public async disconnect(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    this.startPromise = null;
    this.state.set('disconnected');

    if (!connection) return;

    try {
      await connection.stop();
    } catch {
      // Stopping an already-dead socket throws; the state is already reset.
    }
  }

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

  private async invoke<T = void>(method: string, ...args: unknown[]): Promise<T> {
    const connection = this.connection;

    if (!connection || connection.state !== HubConnectionState.Connected) {
      throw new ChatHubOfflineError(method);
    }

    return (await connection.invoke(method, ...args)) as T;
  }

  private buildConnection(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl('/api/hubs/chat', { withCredentials: true })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (context) => {
          if (context.previousRetryCount >= 8) return null;
          return Math.min(1_000 * 2 ** context.previousRetryCount, 20_000);
        },
      })
      .configureLogging(LogLevel.Warning)
      .build();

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

    connection.onreconnecting(() => {
      this.state.set('reconnecting');
    });

    connection.onreconnected(() => {
      this.state.set('connected');
      this.reconnectedSubject.next();
    });

    connection.onclose(() => {
      if (this.connection !== connection) {
        return;
      }

      this.state.set('disconnected');
      this.connection = null;
    });

    return connection;
  }
}
