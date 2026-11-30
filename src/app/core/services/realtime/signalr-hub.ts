import { signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';

/** Lifecycle of a SignalR connection, surfaced as a signal for the UI. */
export type HubStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

/** A hub call was attempted while the socket was not connected. */
export class HubOfflineError extends Error {
  constructor(method: string) {
    super(`Hub call '${method}' was attempted while the socket was not connected.`);
    this.name = 'HubOfflineError';
  }
}

/**
 * Transport plumbing shared by every SignalR hub in the app: one connection per hub,
 * capped exponential auto-reconnect, an observable `state` signal, a guarded `invoke`,
 * and a `reconnected$` pulse consumers use to re-hydrate whatever the gap missed.
 *
 * Subclasses provide their endpoint (`hubUrl`) and wire the server-to-client handlers
 * (`registerHandlers`); the message streams stay on the subclass, typed per hub contract.
 *
 * Authentication rides on the HttpOnly access-token cookie, so no `accessTokenFactory`
 * is required — the WebSocket handshake carries it.
 */
export abstract class SignalRHub {
  public readonly state = signal<HubStatus>('disconnected');

  private readonly reconnectedSubject = new Subject<void>();
  /** Emits after the socket recovered; consumers re-hydrate whatever the gap missed. */
  public readonly reconnected$: Observable<void> = this.reconnectedSubject.asObservable();

  private connection: HubConnection | null = null;
  private startPromise: Promise<void> | null = null;

  protected abstract readonly hubUrl: string;

  protected abstract registerHandlers(connection: HubConnection): void;

  public get isConnected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  /** Opens the connection. Safe to call repeatedly — concurrent calls share one attempt. */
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

  /** Closes the connection and forgets it, so the next `connect()` starts clean. */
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

  protected async invoke<T = void>(method: string, ...args: unknown[]): Promise<T> {
    const connection = this.connection;

    if (!connection || connection.state !== HubConnectionState.Connected) {
      throw new HubOfflineError(method);
    }

    return (await connection.invoke(method, ...args)) as T;
  }

  private buildConnection(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(this.hubUrl, { withCredentials: true })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (context) => {
          if (context.previousRetryCount >= 8) return null;
          return Math.min(1_000 * 2 ** context.previousRetryCount, 20_000);
        },
      })
      .configureLogging(LogLevel.Warning)
      .build();

    this.registerHandlers(connection);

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
