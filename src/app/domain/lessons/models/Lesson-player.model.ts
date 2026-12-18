import { TimeDuration } from '../../value-objects/time-duration.model';

// Response of `GET /Lessons/{id}/watch`.
export interface LessonPlayerResult {
  id: string; // Guid maps to string in TS
  title: string;
  category: string;
  subject: string;
  enrollmentId: string; // Guid maps to string in TS
  description: string;
  teacher: string;
  validityDays: number;
  // Lesson cover thumbnail, or null when the teacher attached none.
  videoPoster: string | null;
  sections: Section[];
  outcomes: string[];
  isEnrollmentCompleted: boolean;
}

export interface Material {
  title: string;
  type: string;
  downloadUrl: string;
}

export interface Quiz {
  id: number;
  questionsCount: number;
  durationMinutes: number;
  passingScore: number;
  isAttempted: boolean;
}

/** Response of `GET /Lessons/{id}/assignment`; the API answers 404 when the lesson has none. */
export interface Assignment {
  id: number;
  contentURL: string | null;
  dueDate: string | null; // DateTimeOffset
  /** Title of the student's own submission, not the assignment file name. */
  fileName: string | null;
  submissionGrade: number | null;
  submissionNotes: string | null;
}

/** One lecture chapter inside `LessonPlayerResult.sections`. */
export interface Section {
  /** Sort position of the chapter inside the lesson. */
  id: number;
  /** Database id used by the progress endpoints. */
  sectionId: number;
  title: string | null;
  thumbnailUrl: string | null;
  duration: TimeDuration; // Reuses TimeDurationDto
  isCompleted: boolean;
  // Legacy playback URL, only set for chapters uploaded before the CDN switch.
  contentUrl: string | null;
  // Signed CDN playback URL, set once the chapter video finished processing.
  playbackUrls: string | null;
  progress: number;
  watchedSeconds: number;
}

export interface AssignmentSubmission {
  title: string;
  fileUrl: string;
  submittedAt: string;
  score: number | null;
  notes: string | null;
}
