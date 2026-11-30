import {
  LessonPublishSnapshot,
  buildLessonStatus,
  isLessonReadyToPublish,
} from './lesson-publish-status.model';

function snapshot(patch: Partial<LessonPublishSnapshot> = {}): LessonPublishSnapshot {
  return {
    lessonId: 'lesson-guid',
    title: 'درس تجريبي',
    coverFileName: 'cover.jpg',
    coverUploaded: true,
    assignmentEnabled: false,
    assignmentFileName: null,
    assignmentUploaded: false,
    materials: [{ name: 'slides.pdf', uploaded: true }],
    chapters: [{ name: 'الفصل الأول', fileName: 'chapter-1.mp4', uploaded: true }],
    updatedAt: '2026-11-24T10:00:00.000Z',
    ...patch,
  };
}

describe('lesson publish status', () => {
  it('treats a lesson with a cover and uploaded chapters as ready', () => {
    expect(isLessonReadyToPublish(snapshot())).toBe(true);
  });

  it('is not ready while the cover or a chapter video is missing', () => {
    expect(isLessonReadyToPublish(snapshot({ coverUploaded: false }))).toBe(false);

    const missingChapter = snapshot({
      chapters: [{ name: 'الفصل الأول', fileName: null, uploaded: false }],
    });

    expect(isLessonReadyToPublish(missingChapter)).toBe(false);

    const chapters = buildLessonStatus(missingChapter).find((group) => group.key === 'chapters');
    expect(chapters?.items[0].state).toBe('pending');
    expect(chapters?.items[0].detail).toBe('لم يُرفع فيديو هذا الفصل بعد.');
  });

  it('reports an enabled but not uploaded assignment as pending, and a disabled one as info', () => {
    const pendingAssignment = buildLessonStatus(
      snapshot({ assignmentEnabled: true, assignmentFileName: 'answers.pdf' }),
    )
      .find((group) => group.key === 'files')
      ?.items.find((item) => item.key === 'assignment');

    expect(pendingAssignment?.state).toBe('pending');
    expect(pendingAssignment?.detail).toBe('answers.pdf');

    const disabledAssignment = buildLessonStatus(snapshot())
      .find((group) => group.key === 'files')
      ?.items.find((item) => item.key === 'assignment');

    expect(disabledAssignment?.state).toBe('info');
  });

  it('requires at least one chapter before the lesson can be published', () => {
    expect(isLessonReadyToPublish(snapshot({ chapters: [] }))).toBe(false);
  });
});
