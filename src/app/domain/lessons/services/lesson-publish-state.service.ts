import { Service, signal } from '@angular/core';
import { LessonPublishSnapshot } from '../models/lesson-publish-status.model';

const STORAGE_PREFIX = 'lessonPublishState:';

/**
 * Keeps the last known upload/publish state of every lesson the wizard worked on, so the publish
 * step and the lesson status page can show it without re-deriving it from the API.
 */
@Service()
export class LessonPublishStateService {
  private readonly snapshots = signal<ReadonlyMap<string, LessonPublishSnapshot>>(new Map());

  public save(snapshot: LessonPublishSnapshot): void {
    this.snapshots.update((snapshots) => new Map(snapshots).set(snapshot.lessonId, snapshot));
    this.write(snapshot.lessonId, snapshot);
  }

  public get(lessonId: string): LessonPublishSnapshot | null {
    // Read-only on purpose: `get` runs inside computed signals, where writing signals is illegal.
    return this.snapshots().get(lessonId) ?? this.read(lessonId);
  }

  public remove(lessonId: string): void {
    this.snapshots.update((snapshots) => {
      const next = new Map(snapshots);
      next.delete(lessonId);
      return next;
    });

    try {
      sessionStorage.removeItem(STORAGE_PREFIX + lessonId);
    } catch {
      // Persisting the snapshot is a nicety; the in-memory copy stays authoritative.
    }
  }

  private read(lessonId: string): LessonPublishSnapshot | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_PREFIX + lessonId);
      return raw ? (JSON.parse(raw) as LessonPublishSnapshot) : null;
    } catch {
      return null;
    }
  }

  private write(lessonId: string, snapshot: LessonPublishSnapshot): void {
    try {
      sessionStorage.setItem(STORAGE_PREFIX + lessonId, JSON.stringify(snapshot));
    } catch {
      // Storage can be unavailable (private mode, tests); the in-memory copy is enough.
    }
  }
}
