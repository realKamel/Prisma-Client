import type { CursorPage } from '../../../shared/models/cursor-page.model';

/**
 * Mirrors `Prisma.Domain.Aggregates.NotificationAggregate.NotificationType`.
 * The API serializes enums as camelCase strings over both REST and SignalR,
 * so the values below are the wire contract.
 */
export enum NotificationType {
  None = 'none',

  // Shared
  MessageReceived = 'messageReceived',

  // Manual
  Announcement = 'announcement',

  // Staff
  EnrollmentCreated = 'enrollmentCreated',
  EnrollmentCompleted = 'enrollmentCompleted',
  StudentAssignmentSubmitted = 'studentAssignmentSubmitted',
  VideoProcessingCompleted = 'videoProcessingCompleted',
  VideoProcessingFailed = 'videoProcessingFailed',

  // Student
  LessonPublished = 'lessonPublished',
  LessonUpdated = 'lessonUpdated',
  ExamPublished = 'examPublished',
  ExamScorePublished = 'examScorePublished',
  AssignmentGraded = 'assignmentGraded',
}

/**
 * `NotificationDto` — both a REST list item and the `NotificationsReceived`
 * SignalR payload. `readAt` is the single source of truth for the unread state.
 */
export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string | null;
  readAt: string | null;
}

/** One cursor page of the notification history. */
export interface NotificationsQueryCursor {
  createdAt: string;
  notificationId: string;
}

/** One cursor page of the notification history. */
export type NotificationPage = CursorPage<NotificationDto, NotificationsQueryCursor>;
