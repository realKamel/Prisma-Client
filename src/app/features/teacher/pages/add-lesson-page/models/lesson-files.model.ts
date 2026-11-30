// Upload lifecycle of one file uploaded inside the "cover and files" step.

export type LessonFileStatus = 'idle' | 'uploading' | 'done' | 'error';

export interface LessonFileState {
  fileName: string | null;
  status: LessonFileStatus;
  progress: number;
  error: string | null;
}

export const createLessonFileState = (): LessonFileState => ({
  fileName: null,
  status: 'idle',
  progress: 0,
  error: null,
});

// One queued material of the lesson: the local file plus the API round-trip it went through.
export interface LessonMaterialRow {
  key: string;
  file: File;
  status: LessonFileStatus;
  progress: number;
  // Set once the API registered the material; the file is uploaded to its presigned link.
  materialId: number | null;
  // Presigned link returned with the registration, reused when an upload is retried.
  uploadUrl: string | null;
  error: string | null;
}

export const createLessonMaterialRow = (file: File): LessonMaterialRow => ({
  key: crypto.randomUUID(),
  file,
  status: 'idle',
  progress: 0,
  materialId: null,
  uploadUrl: null,
  error: null,
});
