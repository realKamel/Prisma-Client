import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { VideosTusUploadService } from '../../../../domain/services/videos-service/video-tus-upload.service';
import { VideoUploadState } from '../../../../domain/services/videos-service/videos.models';
import { DeleteModalService } from '../../../../shared/components/delete-modal/delete-modal.service';
import { AddLessonPageComponent } from './add-lesson-page.component';
import { LessonStepperComponent } from './components/lesson-stepper/lesson-stepper';
import { ChapterRow } from './models/chapter-row.model';
import { createChapterVideoUpload } from './models/chapter-video-upload.model';
import { LessonFileState, LessonMaterialRow } from './models/lesson-files.model';

/** The auth store writes to `localStorage`, which the Node test environment does not provide. */
function createStorageMock(): Storage {
  const items = new Map<string, string>();

  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

/** Presigned uploads go through `XMLHttpRequest`, which the Node environment does not provide. */
class FakeXhr {
  public upload: { onprogress?: (event: ProgressEvent) => void } = {};
  public status = 200;
  public onload: (() => void) | null = null;
  public onerror: (() => void) | null = null;

  public open(): void {}
  public setRequestHeader(): void {}

  public send(): void {
    this.upload.onprogress?.({
      lengthComputable: true,
      loaded: 100,
      total: 100,
    } as ProgressEvent);
    this.onload?.();
  }

  public abort(): void {}
}

describe('AddLessonPageComponent', () => {
  let component: AddLessonPageComponent;
  let fixture: ComponentFixture<AddLessonPageComponent>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', createStorageMock());
    vi.stubGlobal('XMLHttpRequest', FakeXhr);

    await TestBed.configureTestingModule({
      imports: [AddLessonPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // The confirmation dialog is the app-wide one; tests accept it without opening a dialog.
        { provide: DeleteModalService, useValue: { confirmDelete: () => ({ closed: of(true) }) } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(AddLessonPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    // Page options fetched on init.
    httpTesting
      .match((request) => request.url.endsWith('/Lessons/options'))
      .forEach((request) =>
        request.flush({ prerequisitesOptions: [], allAcademicYearsOptions: [] }),
      );
    httpTesting
      .match((request) => request.url.includes('academic-year-options'))
      .forEach((request) => request.flush([]));
  });

  afterEach(() => {
    httpTesting.verify();
    vi.unstubAllGlobals();
  });

  type Internals = {
    detailsForm: FormGroup;
    assignmentForm: FormGroup;
    lessonId: WritableSignal<string | null>;
    chapterRows: WritableSignal<ChapterRow[]>;
    activeUploadIndex: WritableSignal<number | null>;
    cover: WritableSignal<LessonFileState>;
    assignment: WritableSignal<LessonFileState>;
    materials: WritableSignal<LessonMaterialRow[]>;
    onCoverSelected: (file: File | null) => void;
    onAssignmentFileSelected: (file: File | null) => void;
    uploadAssignment: () => Promise<void>;
    onMaterialsSelected: (files: File[]) => void;
  };

  function internals(): Internals {
    return component as unknown as Internals;
  }

  function stepper(): LessonStepperComponent {
    return fixture.debugElement.query(By.directive(LessonStepperComponent))
      .componentInstance as LessonStepperComponent;
  }

  function buttonByText(text: string): HTMLButtonElement {
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    const button = buttons.find((element) => element.textContent?.includes(text));
    if (!button) throw new Error(`No button containing "${text}"`);
    return button;
  }

  function chapterRows(): ChapterRow[] {
    return internals().chapterRows();
  }

  function setRow(index: number, patch: Partial<ChapterRow>): void {
    internals().chapterRows.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    fixture.detectChanges();
  }

  function fillValidDetails(): void {
    const form = internals().detailsForm;
    (form.get('outcomes') as FormArray).at(0).setValue('نتيجة تعلّم');
    (form.get('academicYearIds') as FormArray).push(new FormControl(1));
    form.patchValue({
      info: {
        title: 'درس تجريبي عن الكهرباء',
        price: 100,
        currency: 'EGP',
        validityDurationInSeconds: 3600,
      },
    });
  }

  /** Walks steps 1 and 2, creating the lesson on the way, and stops on the videos step. */
  async function goToVideosStep(lessonId = 'lesson-guid'): Promise<void> {
    fillValidDetails();
    fixture.detectChanges();
    buttonByText('التالي: الغلاف').click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/Lessons/v2').flush({ lessonId });
    await tick();
    fixture.detectChanges();

    buttonByText('التالي: الفيديوهات').click();
    fixture.detectChanges();
    await tick();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the four step headers', () => {
    expect(fixture.nativeElement.querySelectorAll('nav button').length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('بيانات الدرس');
    expect(fixture.nativeElement.textContent).toContain('الغلاف والملفات');
    expect(fixture.nativeElement.textContent).toContain('حالة النشر');
  });

  it('does not create the lesson while the details are invalid', () => {
    buttonByText('التالي: الغلاف').click();
    fixture.detectChanges();

    httpTesting.expectNone('/api/v1/Lessons/v2');
    expect(stepper().selectedIndex).toBe(0);
  });

  it('binds the details section to the nested info group', () => {
    const title = fixture.nativeElement.querySelector('#title') as HTMLInputElement;

    title.value = 'درس جديد عن الكهرباء';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(internals().detailsForm.get('info.title')?.value).toBe('درس جديد عن الكهرباء');
    expect(internals().detailsForm.get('title')).toBeNull();
  });

  it('creates the lesson before showing the files step', async () => {
    fillValidDetails();
    fixture.detectChanges();
    buttonByText('التالي: الغلاف').click();
    fixture.detectChanges();

    const create = httpTesting.expectOne('/api/v1/Lessons/v2');
    expect(create.request.body).toMatchObject({
      title: 'درس تجريبي عن الكهرباء',
      price: 100,
      currency: 'EGP',
      // Passed through exactly as the academic-year options provide it.
      academicYearIds: [1],
      outcomes: ['نتيجة تعلّم'],
      validityDurationInSeconds: 3600,
    });
    // The assignment is attached by its own endpoint, so it is not part of the lesson body.
    expect(create.request.body).not.toHaveProperty('assignmentEnabled');

    create.flush({ lessonId: 'lesson-guid' });
    await tick();
    fixture.detectChanges();

    expect(internals().lessonId()).toBe('lesson-guid');
    expect(stepper().selectedIndex).toBe(1);
  });

  it('never creates a second lesson when step 1 is revisited', async () => {
    await goToVideosStep();

    stepper().selectedIndex = 0;
    fixture.detectChanges();

    buttonByText('التالي: الغلاف').click();
    fixture.detectChanges();
    await tick();

    httpTesting.expectNone('/api/v1/Lessons/v2');
    expect(stepper().selectedIndex).toBe(1);
  });

  it('uploads the cover to the API cover endpoint', async () => {
    await goToVideosStep();

    const file = new File(['cover'], 'cover.jpg', { type: 'image/jpeg' });
    internals().onCoverSelected(file);
    fixture.detectChanges();

    const upload = httpTesting.expectOne('/api/v1/Lessons/lesson-guid/cover');
    expect(upload.request.method).toBe('PUT');
    expect(upload.request.body).toBeInstanceOf(FormData);

    // The API binds the cover from a form field named `content`.
    const sent = (upload.request.body as FormData).get('content') as File;
    expect(sent.name).toBe('cover.jpg');
    expect(sent.size).toBe(file.size);

    upload.flush(null);
    await tick();
    fixture.detectChanges();

    expect(internals().cover().status).toBe('done');
  });

  it('attaches the assignment then uploads its file to the returned link', async () => {
    await goToVideosStep();

    internals().assignmentForm.patchValue({
      assignmentEnabled: true,
      assignmentDueDate: '2026-11-01',
      assignmentGrade: 10,
    });
    internals().onAssignmentFileSelected(
      new File(['answers'], 'answers.pdf', { type: 'application/pdf' }),
    );

    const upload = internals().uploadAssignment();
    fixture.detectChanges();

    const attach = httpTesting.expectOne('/api/v1/Lessons/lesson-guid/assignment');
    expect(attach.request.method).toBe('PUT');
    expect(attach.request.body).toMatchObject({
      totalMarks: 10,
      file: { fileName: 'answers.pdf', contentType: 'application/pdf', size: 7 },
    });
    expect(attach.request.body.assignmentDueDate).toContain('2026-11-01');

    attach.flush({ assignmentUploadLink: 'https://storage.test/assignment' });
    await upload;
    await tick();
    fixture.detectChanges();

    expect(internals().assignment().status).toBe('done');
  });

  it('registers a material, uploads its file and confirms the upload', async () => {
    await goToVideosStep();

    internals().onMaterialsSelected([
      new File(['slides'], 'slides.pdf', { type: 'application/pdf' }),
    ]);
    fixture.detectChanges();

    const register = httpTesting.expectOne('/api/v1/Lessons/lesson-guid/materials');
    expect(register.request.method).toBe('POST');
    expect(register.request.body).toBeInstanceOf(FormData);

    register.flush({ materialId: 7, presignedUploadUrl: 'https://storage.test/material' });
    await tick();
    fixture.detectChanges();

    const confirm = httpTesting.expectOne(
      '/api/v1/Lessons/lesson-guid/materials/7/confirm-uploaded',
    );
    expect(confirm.request.method).toBe('PATCH');

    confirm.flush(null);
    await tick();
    fixture.detectChanges();

    expect(internals().materials()[0].status).toBe('done');
  });

  it('requires a grade while the assignment is enabled', () => {
    const assignment = internals().assignmentForm;

    assignment.get('assignmentEnabled')!.setValue(true);
    assignment.patchValue({
      assignmentDueDate: '2026-11-01',
      assignmentFileName: 'assignment.pdf',
    });

    expect(assignment.get('assignmentGrade')?.valid).toBe(false);

    assignment.get('assignmentGrade')!.setValue(10);
    expect(assignment.get('assignmentGrade')?.valid).toBe(true);
  });

  it('blocks the videos step while the assignment is enabled without an uploaded file', async () => {
    await goToVideosStep();

    stepper().selectedIndex = 1;
    internals().assignmentForm.patchValue({
      assignmentEnabled: true,
      assignmentDueDate: '2026-11-01',
      assignmentGrade: 10,
      assignmentFileName: 'answers.pdf',
    });
    fixture.detectChanges();

    internals().assignment.set({
      fileName: 'answers.pdf',
      status: 'idle',
      progress: 0,
      error: null,
    });

    buttonByText('التالي: الفيديوهات').click();
    fixture.detectChanges();

    expect(stepper().selectedIndex).toBe(1);
  });

  it('creates one section per chapter on publish and opens the status step', async () => {
    await goToVideosStep();

    // A completed row needs no real upload, so the pipeline runs without TUS.
    internals().chapterRows.set([
      {
        key: 'chapter-1',
        name: 'الفصل الأول',
        sectionId: null,
        videoId: null,
        upload: { ...createChapterVideoUpload(), status: 'done' },
      },
    ]);
    fixture.detectChanges();

    buttonByText('نشر الدرس').click();
    fixture.detectChanges();

    const sections = httpTesting.expectOne('/api/v1/Lessons/lesson-guid/sections');
    expect(sections.request.body).toEqual({
      title: 'الفصل الأول',
      videoDurationInSeconds: 0,
      isPreviewable: false,
    });
    sections.flush({
      sectionId: 'section-1',
      videoId: 'video-1',
      sectionSortOrder: 1,
      libraryId: 42,
      expirationTime: Math.floor(Date.now() / 1000) + 3600,
      signature: 'signature',
    });

    await tick();
    fixture.detectChanges();

    expect(stepper().selectedIndex).toBe(3);
  });

  it('creates a single section on demand for a chapter', async () => {
    await goToVideosStep();
    setRow(0, { name: 'الفصل الأول' });

    buttonByText('إنشاء القسم').click();
    fixture.detectChanges();

    const sections = httpTesting.expectOne('/api/v1/Lessons/lesson-guid/sections');
    expect(sections.request.body).toEqual({
      title: 'الفصل الأول',
      videoDurationInSeconds: 0,
      isPreviewable: false,
    });
    sections.flush({
      sectionId: 'section-guid',
      videoId: 'video-guid',
      sectionSortOrder: 1,
      libraryId: 42,
      expirationTime: Math.floor(Date.now() / 1000) + 3600,
      signature: 'signature',
    });

    await tick();
    fixture.detectChanges();

    expect(chapterRows()[0].sectionId).toBe('section-guid');
    expect(chapterRows()[0].videoId).toBe('video-guid');
    expect(chapterRows()[0].upload.credentials).toEqual({
      videoId: 'video-guid',
      libraryId: 42,
      expirationTime: expect.any(Number),
      signature: 'signature',
    });
  });

  it('renews an expired upload link for the video already attached to a section', async () => {
    await goToVideosStep();
    setRow(0, {
      name: 'الفصل الأول',
      sectionId: 'section-guid',
      videoId: 'video-guid',
      upload: {
        ...createChapterVideoUpload(),
        credentials: {
          videoId: 'video-guid',
          libraryId: 42,
          expirationTime: Math.floor(Date.now() / 1000) - 10,
          signature: 'expired',
        },
      },
    });

    const resolve = (
      component as unknown as {
        resolveUploadCredentials(index: number): Promise<{ signature: string }>;
      }
    ).resolveUploadCredentials(0);

    const renew = httpTesting.expectOne('/api/v1/lessons/lesson-guid/sections/section-guid');
    expect(renew.request.method).toBe('PATCH');
    expect(renew.request.body).toEqual({ videoId: 'video-guid' });
    renew.flush({
      sectionId: 'section-guid',
      videoId: 'video-guid',
      libraryId: 42,
      expirationTime: Math.floor(Date.now() / 1000) + 3600,
      signature: 'renewed',
    });

    await expect(resolve).resolves.toMatchObject({ signature: 'renewed' });
    expect(chapterRows()[0].upload.credentials?.signature).toBe('renewed');
  });

  it('blocks creating a section before the earlier chapters have one', async () => {
    await goToVideosStep();
    internals().chapterRows.set([
      {
        key: 'chapter-1',
        name: 'الفصل الأول',
        sectionId: null,
        videoId: null,
        upload: createChapterVideoUpload(),
      },
      {
        key: 'chapter-2',
        name: 'الفصل الثاني',
        sectionId: null,
        videoId: null,
        upload: createChapterVideoUpload(),
      },
    ]);
    fixture.detectChanges();

    const createButtons = [...fixture.nativeElement.querySelectorAll('button')].filter(
      (button: HTMLButtonElement) => button.textContent?.includes('إنشاء القسم'),
    ) as HTMLButtonElement[];

    expect(createButtons).toHaveLength(2);
    expect(createButtons[0].disabled).toBe(false);
    expect(createButtons[1].disabled).toBe(true);

    createButtons[1].click();
    fixture.detectChanges();

    // The page guard rejects the out-of-order request as well.
    httpTesting.expectNone('/api/v1/Lessons/lesson-guid/sections');
  });

  it('deletes a chapter section on the server before dropping its row', async () => {
    await goToVideosStep();
    internals().chapterRows.set([
      {
        key: 'chapter-1',
        name: 'الفصل الأول',
        sectionId: 'section-1',
        videoId: 'video-1',
        upload: createChapterVideoUpload(),
      },
      {
        key: 'chapter-2',
        name: 'الفصل الثاني',
        sectionId: 'section-2',
        videoId: 'video-2',
        upload: createChapterVideoUpload(),
      },
    ]);
    fixture.detectChanges();

    const removeButton = fixture.nativeElement.querySelector(
      '[aria-label="حذف الفصل 1"]',
    ) as HTMLButtonElement;
    removeButton.click();
    fixture.detectChanges();

    const remove = httpTesting.expectOne('/api/v1/lessons/lesson-guid/sections/section-1');
    expect(remove.request.method).toBe('DELETE');
    // The row stays on screen until the API confirms the delete.
    expect(chapterRows()).toHaveLength(2);

    remove.flush(null);
    await tick();
    fixture.detectChanges();

    expect(chapterRows()).toHaveLength(1);
    expect(chapterRows()[0].sectionId).toBe('section-2');
  });

  it('removes a chapter whose section was never created without calling the API', async () => {
    await goToVideosStep();
    internals().chapterRows.set([
      {
        key: 'chapter-1',
        name: 'الفصل الأول',
        sectionId: null,
        videoId: null,
        upload: createChapterVideoUpload(),
      },
      {
        key: 'chapter-2',
        name: 'الفصل الثاني',
        sectionId: null,
        videoId: null,
        upload: createChapterVideoUpload(),
      },
    ]);
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector('[aria-label="حذف الفصل 1"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    httpTesting.expectNone((request) => request.method === 'DELETE');
    expect(chapterRows()).toHaveLength(1);
    expect(chapterRows()[0].name).toBe('الفصل الثاني');
  });

  it('mirrors the active TUS upload into its row with a single write per change', async () => {
    await goToVideosStep();
    setRow(0, {
      name: 'الفصل الأول',
      sectionId: 'section-guid',
      videoId: 'video-guid',
      upload: {
        ...createChapterVideoUpload(),
        file: new File(['x'], 'v.mp4', { type: 'video/mp4' }),
      },
    });

    const service = TestBed.inject(VideosTusUploadService) as unknown as {
      state: WritableSignal<VideoUploadState>;
    };
    const write = vi.spyOn(internals().chapterRows, 'update');

    internals().activeUploadIndex.set(0);
    service.state.set({
      status: 'uploading',
      bytesUploaded: 512,
      bytesTotal: 1024,
      progress: 50,
      videoId: 'video-guid',
      error: null,
    });
    fixture.detectChanges();

    // One write per change: the effect reads the rows it writes, which would loop forever.
    expect(write).toHaveBeenCalledTimes(1);
    expect(chapterRows()[0].upload.progress).toBe(50);
    expect(chapterRows()[0].upload.status).toBe('uploading');
    expect(chapterRows()[0].upload.bytesTotal).toBe(1024);
  });

  it('keeps the upload controls disabled until the section exists', async () => {
    await goToVideosStep();
    setRow(0, {
      name: 'الفصل الأول',
      upload: {
        ...createChapterVideoUpload(),
        file: new File(['x'], 'v.mp4', { type: 'video/mp4' }),
      },
    });

    expect(buttonByText('بدء الرفع').disabled).toBe(true);
    expect(buttonByText('إيقاف مؤقت').disabled).toBe(true);
    expect(buttonByText('متابعة الرفع').disabled).toBe(true);

    setRow(0, { sectionId: 'section-guid', videoId: 'video-guid' });

    expect(buttonByText('بدء الرفع').disabled).toBe(false);
  });
});

/** Lets pending promise chains (creation, uploads) settle. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
