/** How one row of the publish status reads once it is resolved. */
export type LessonStatusItemState = 'done' | 'pending' | 'info';

export interface LessonStatusItem {
  key: string;
  label: string;
  detail: string | null;
  state: LessonStatusItemState;
}

export interface LessonStatusGroup {
  key: string;
  title: string;
  items: LessonStatusItem[];
}

export interface LessonPublishMaterialSnapshot {
  name: string;
  uploaded: boolean;
}

export interface LessonPublishChapterSnapshot {
  name: string;
  fileName: string | null;
  uploaded: boolean;
}

/**
 * What the creation wizard knows about a lesson after its uploads ran. The API does not expose
 * these states yet, so the snapshot is what the publish step and the lesson status page render.
 */
export interface LessonPublishSnapshot {
  lessonId: string;
  title: string;
  coverFileName: string | null;
  coverUploaded: boolean;
  assignmentEnabled: boolean;
  assignmentFileName: string | null;
  assignmentUploaded: boolean;
  materials: LessonPublishMaterialSnapshot[];
  chapters: LessonPublishChapterSnapshot[];
  updatedAt: string;
}

/** True once every required piece of a lesson exists on the server. */
export function isLessonReadyToPublish(snapshot: LessonPublishSnapshot): boolean {
  const chaptersUploaded =
    snapshot.chapters.length > 0 && snapshot.chapters.every((chapter) => chapter.uploaded);
  const assignmentUploaded = !snapshot.assignmentEnabled || snapshot.assignmentUploaded;
  const materialsUploaded = snapshot.materials.every((material) => material.uploaded);

  return snapshot.coverUploaded && assignmentUploaded && materialsUploaded && chaptersUploaded;
}

/** Turns a snapshot into the checklist shared by the publish step and the lesson status page. */
export function buildLessonStatus(snapshot: LessonPublishSnapshot): LessonStatusGroup[] {
  const uploadedMaterials = snapshot.materials.filter((material) => material.uploaded).length;
  const uploadedChapters = snapshot.chapters.filter((chapter) => chapter.uploaded).length;

  return [
    {
      key: 'content',
      title: 'بيانات الدرس',
      items: [
        {
          key: 'info',
          label: 'البيانات الأساسية',
          detail: snapshot.title,
          state: 'done',
        },
      ],
    },
    {
      key: 'files',
      title: 'الملفات',
      items: [
        {
          key: 'cover',
          label: 'صورة الغلاف',
          detail: snapshot.coverUploaded
            ? snapshot.coverFileName
            : 'لم تُرفع صورة غلاف لهذا الدرس بعد.',
          state: snapshot.coverUploaded ? 'done' : 'pending',
        },
        {
          key: 'assignment',
          label: 'الواجب',
          detail: !snapshot.assignmentEnabled
            ? 'الواجب غير مفعّل لهذا الدرس.'
            : (snapshot.assignmentFileName ?? 'لم يُرفع ملف الواجب بعد.'),
          state: !snapshot.assignmentEnabled
            ? 'info'
            : snapshot.assignmentUploaded
              ? 'done'
              : 'pending',
        },
        {
          key: 'materials',
          label: 'المواد الإضافية',
          detail:
            snapshot.materials.length === 0
              ? 'لا توجد مواد إضافية.'
              : `تم رفع ${uploadedMaterials} من ${snapshot.materials.length}.`,
          state:
            snapshot.materials.length === 0
              ? 'info'
              : uploadedMaterials === snapshot.materials.length
                ? 'done'
                : 'pending',
        },
      ],
    },
    {
      key: 'chapters',
      title: 'الفصول والفيديوهات',
      items:
        snapshot.chapters.length === 0
          ? [
              {
                key: 'no-chapters',
                label: 'الفصول',
                detail: 'لم تُضف فصولًا لهذا الدرس بعد.',
                state: 'pending',
              },
            ]
          : snapshot.chapters.map((chapter, index) => ({
              key: `chapter-${index}`,
              label: chapter.name || `الفصل ${index + 1}`,
              detail: chapter.uploaded
                ? (chapter.fileName ?? 'تم رفع الفيديو.')
                : 'لم يُرفع فيديو هذا الفصل بعد.',
              state: chapter.uploaded ? 'done' : 'pending',
            })),
    },
    {
      key: 'publish',
      title: 'معالجة الفيديو',
      items: [
        {
          key: 'encoding',
          label: 'معالجة الفيديو على Bunny',
          detail:
            uploadedChapters === 0
              ? 'تبدأ المعالجة بعد رفع الفيديوهات.'
              : 'تبدأ المعالجة تلقائيًا بعد اكتمال رفع كل فيديو، وتظهر نتيجتها عند وصول تحديث المعالجة.',
          state: 'info',
        },
      ],
    },
  ];
}
