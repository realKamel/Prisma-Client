import { CdkStepperModule } from '@angular/cdk/stepper';
import {
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  bootstrapArrowLeft,
  bootstrapArrowRight,
  bootstrapBook,
  bootstrapCameraVideo,
  bootstrapCheckCircleFill,
  bootstrapExclamationTriangleFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFileStack } from '@ng-icons/lucide';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { firstValueFrom } from 'rxjs';
import { AppRole } from '../../../../core/enums/role-enum';
import { CanComponentDeactivate } from '../../../../core/guards/navigation/pending-changes-guard';
import { AuthService } from '../../../../core/services/auth/auth';
import {
  LessonPublishSave,
  LessonPublishSnapshot,
} from '../../../../domain/lessons/models/lesson-publish-status.model';
import {
  AddLessonRequest,
  LessonFileMetadata,
  SectionVideoUploadLink,
} from '../../../../domain/lessons/models/lesson.model';
import { LessonPublishStateService } from '../../../../domain/lessons/services/lesson-publish-state.service';
import { LessonService } from '../../../../domain/lessons/services/lesson.service';
import { FileUploadService } from '../../../../domain/services/file-upload/file-upload.service';
import { VideosTusUploadService } from '../../../../domain/services/videos-service/video-tus-upload.service';
import {
  TusVideoUploadCredentials,
  VideoUploadStatus,
} from '../../../../domain/services/videos-service/videos.models';
import { DeleteModalService } from '../../../../shared/components/delete-modal/delete-modal.service';
import { SubmitButtonComponent } from '../../../../shared/components/submit-button/submit-button.component';
import { describeError } from '../../../../utils/http-error';
import { TeachersService } from '../../services/teachers.service';
import { AcademicYearsComponent } from '../lesson-editor-page-component/component/academic-years/academic-years';
import { LessonInfoSectionComponent } from '../lesson-editor-page-component/component/lesson-info-section-component/lesson-info-section-component';
import { OutcomesEdit } from '../lesson-editor-page-component/component/outcomes-edit/outcomes-edit';
import { requiredText } from '../lesson-editor-page-component/component/utils/form-errors';
import { LessonStatusOverviewComponent } from '../lesson-status-page/components/lesson-status-overview/lesson-status-overview';
import { ChapterVideosStepComponent } from './components/chapter-videos-step/chapter-videos-step';
import { LessonFilesStepComponent } from './components/lesson-files-step/lesson-files-step';
import { LessonStepperComponent } from './components/lesson-stepper/lesson-stepper';
import { SuccessModalService } from './components/success-modal/success-modal.service';
import { ChapterRow, createChapterRow } from './models/chapter-row.model';
import {
  ChapterVideoStatus,
  ChapterVideoUpload,
  createChapterVideoUpload,
} from './models/chapter-video-upload.model';
import {
  LessonFileState,
  LessonMaterialRow,
  createLessonFileState,
  createLessonMaterialRow,
} from './models/lesson-files.model';
import { readVideoDuration } from './utils/video-duration';

/**
 * Four-step lesson creation. Step one creates the lesson and yields the id every later endpoint
 * needs, step two uploads the cover, the assignment and the materials, step three creates the
 * sections and their videos, and step four reports what is still missing before the lesson can
 * go live (video processing on Bunny finishes asynchronously).
 */
@Component({
  selector: 'app-add-lesson-page',
  imports: [
    ReactiveFormsModule,
    CdkStepperModule,
    NgIcon,
    NgmMotionDirective,
    LessonStepperComponent,
    LessonFilesStepComponent,
    ChapterVideosStepComponent,
    LessonStatusOverviewComponent,
    LessonInfoSectionComponent,
    AcademicYearsComponent,
    OutcomesEdit,
    SubmitButtonComponent,
  ],
  templateUrl: './add-lesson-page.component.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowLeft,
      bootstrapArrowRight,
      bootstrapBook,
      bootstrapCameraVideo,
      bootstrapCheckCircleFill,
      bootstrapExclamationTriangleFill,
      lucideFileStack,
    }),
  ],
})
export class AddLessonPageComponent implements OnInit, CanComponentDeactivate, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly lessonService = inject(LessonService);
  private readonly teacherService = inject(TeachersService);
  private readonly videosService = inject(VideosTusUploadService);
  private readonly successModal = inject(SuccessModalService);
  private readonly fileUploadService = inject(FileUploadService);
  private readonly deleteModal = inject(DeleteModalService);
  private readonly publishState = inject(LessonPublishStateService);
  private readonly auth = inject(AuthService);

  private readonly stepper = viewChild.required(LessonStepperComponent);

  /** Step 1: the main info, i.e. everything the lesson needs to exist on the server. */
  protected readonly detailsForm: FormGroup = this.fb.group({
    info: this.fb.group({
      title: ['', [requiredText, Validators.minLength(5)]],
      description: [''],
      price: [null as number | null, [Validators.required, Validators.min(0)]],
      currency: ['EGP' as string | null, [Validators.required]],
      prerequisiteLessonId: [null as number | null],
      validityDurationInSeconds: [null as number | null, [Validators.required, Validators.min(0)]],
    }),
    outcomes: this.fb.array([this.createOutcomeControl()], Validators.required),
    academicYearIds: this.fb.array([], Validators.required),
  });

  /** Step 2: the assignment metadata; its file is uploaded to the presigned link the API returns. */
  protected readonly assignmentForm: FormGroup = this.fb.group({
    assignmentEnabled: [false],
    assignmentDueDate: [null as string | null],
    assignmentGrade: [null as number | null, Validators.min(1)],
    assignmentFileName: [null as string | null],
  });

  protected readonly savingDetails = signal(false);
  protected readonly savingLesson = signal(false);
  /** Creates the sections and uploads the chapter videos; publishing is a separate save call. */
  protected readonly uploadingVideos = signal(false);
  /** Whether the API should publish the lesson by itself once every part is processed. */
  protected readonly autoPublish = signal(true);
  /** Last successful `POST /Lessons/{id}/save`, mirrored into the snapshot for the status views. */
  private readonly lastSave = signal<LessonPublishSave | null>(null);
  protected readonly prerequisitesOptions = signal<{ id: number; name: string }[]>([]);
  protected readonly allAcademicYears = signal<{ id: number; name: string }[]>([]);
  protected readonly chapterRows = signal<ChapterRow[]>([createChapterRow()]);
  /** Turns on the per-row title errors after a publish attempt with empty titles. */
  protected readonly showChapterErrors = signal(false);
  /** Index of the chapter whose TUS upload feeds the progress signals right now. */
  protected readonly activeUploadIndex = signal<number | null>(null);
  /** Row whose section is being created (one request at a time). */
  protected readonly creatingSectionIndex = signal<number | null>(null);
  /** Row whose section is being deleted on the server right now. */
  protected readonly deletingSectionIndex = signal<number | null>(null);
  /** Row whose video upload the teacher explicitly started. */
  protected readonly uploadingRowIndex = signal<number | null>(null);

  /** Step 2 state: the cover, the assignment file and every material of the lesson. */
  protected readonly cover = signal<LessonFileState>(createLessonFileState());
  protected readonly assignment = signal<LessonFileState>(createLessonFileState());
  protected readonly materials = signal<LessonMaterialRow[]>([]);

  /** Set by step 1; every endpoint of the later steps needs this lesson id. */
  private readonly lessonId = signal<string | null>(null);
  protected readonly lessonCreated = computed(() => this.lessonId() !== null);
  /** Mirrors the form values the status view needs, so it reacts to the signals only. */
  private readonly lessonTitle = signal('');
  protected readonly assignmentEnabled = signal(false);
  /** The publish state store is the single owner of the snapshot both status views read. */
  protected readonly statusSnapshot = computed(() => {
    const lessonId = this.lessonId();
    return lessonId ? this.publishState.get(lessonId) : null;
  });

  private readonly hasUnsavedChanges = signal(true);
  /** Signature of the details the API last accepted, so an unchanged step 1 skips the update. */
  private savedDetailsSignature: string | null = null;

  private assignmentFile: File | null =
    null; /** True once the assignment metadata was attached, so replacing it de-attaches first. */
  private assignmentAttached = false;

  protected readonly filesBusy = computed(
    () =>
      this.cover().status === 'uploading' ||
      this.assignment().status === 'uploading' ||
      this.materials().some((material) => material.status === 'uploading'),
  );

  /** Any long-running server work: saving details, uploading a file or a chapter video. */
  protected readonly busy = computed(
    () =>
      this.savingDetails() ||
      this.savingLesson() ||
      this.uploadingVideos() ||
      this.filesBusy() ||
      this.uploadingRowIndex() !== null ||
      this.creatingSectionIndex() !== null ||
      this.deletingSectionIndex() !== null,
  );

  protected readonly busyMessage = computed(() => {
    if (this.savingDetails()) return 'جاري حفظ بيانات الدرس...';

    if (this.savingLesson()) return 'جاري حفظ حالة النشر...';

    if (this.uploadingVideos()) return 'جاري إنشاء الفصول ورفع الفيديوهات... لا تغلق الصفحة.';

    if (this.cover().status === 'uploading') return 'جاري رفع صورة الغلاف...';
    if (this.assignment().status === 'uploading') return 'جاري رفع ملف الواجب...';

    const material = this.materials().find((row) => row.status === 'uploading');
    if (material) return `جاري رفع الملف ${material.file.name}...`;

    const uploading = this.uploadingRowIndex();
    if (uploading !== null) {
      return `جاري رفع فيديو الفصل ${uploading + 1}... لا تغلق الصفحة.`;
    }

    const creating = this.creatingSectionIndex();
    if (creating !== null) return `جاري إنشاء الفصل${creating + 1} وتجهيز رابط رفع الفيديو...`;

    const deleting = this.deletingSectionIndex();
    if (deleting !== null) return `جاري حذف الفصل${deleting + 1}...`;

    return '';
  });

  private readonly normalizedRole = this.auth.role()?.toString().toLowerCase() as
    AppRole | undefined;

  constructor() {
    this.assignmentForm
      .get('assignmentEnabled')!
      .valueChanges.pipe(takeUntilDestroyed())
      .subscribe((enabled: boolean) => {
        this.assignmentEnabled.set(!!enabled);
        this.applyAssignmentValidators(!!enabled);
      });

    // Mirrors the single active TUS upload into the row it belongs to. The row write must stay
    // untracked: an effect that reads back the signal it writes re-triggers itself forever.
    effect(() => {
      const index = this.activeUploadIndex();
      if (index === null) return;

      const status = this.toChapterStatus(this.videosService.status());
      const serviceError = this.videosService.error();
      const patch: Partial<ChapterVideoUpload> = {
        progress: this.videosService.progress(),
        bytesUploaded: this.videosService.bytesUploaded(),
        bytesTotal: this.videosService.bytesTotal(),
        status,
        error: status === 'error' ? (serviceError ?? 'تعذّر رفع الفيديو.') : null,
      };

      untracked(() => this.patchUpload(index, patch));
    });
  }

  canDeactivate(): boolean {
    return !this.hasUnsavedChanges();
  }

  protected get outcomes(): FormArray {
    return this.detailsForm.get('outcomes') as FormArray;
  }

  protected get academicYearIds(): FormArray {
    return this.detailsForm.get('academicYearIds') as FormArray;
  }

  public ngOnInit(): void {
    this.lessonService.getLessonFormOptions().subscribe({
      next: (res) => this.prerequisitesOptions.set(res.prerequisitesOptions),
    });

    this.teacherService.getTeacherAcademicYears().subscribe({
      next: (res) => this.allAcademicYears.set(res),
    });
  }

  public ngOnDestroy(): void {
    // Never leave a TUS upload running once the page is gone.
    this.videosService.reset();
  }

  // ─────────────────────────── form helpers ───────────────────────────

  private createOutcomeControl(value = ''): FormControl<string | null> {
    return this.fb.control(value, requiredText);
  }

  private applyAssignmentValidators(enabled: boolean): void {
    for (const name of ['assignmentDueDate', 'assignmentFileName']) {
      const control = this.assignmentForm.get(name)!;
      if (enabled) {
        control.setValidators(Validators.required);
      } else {
        control.clearValidators();
      }
      control.updateValueAndValidity();
    }

    // The grade is optional while the assignment is off, but must be a positive number once it is on.
    const grade = this.assignmentForm.get('assignmentGrade')!;
    grade.setValidators(enabled ? [Validators.required, Validators.min(1)] : [Validators.min(1)]);
    grade.updateValueAndValidity();
  }

  protected addOutcome(): void {
    this.outcomes.push(this.createOutcomeControl());
  }

  protected removeOutcome(index: number): void {
    this.outcomes.removeAt(index);
  }

  // ─────────────────────────── step 1: lesson info ───────────────────────────

  /** Saves the lesson first: its id is what makes step two's endpoints callable. */
  protected async goToFiles(): Promise<void> {
    if (this.busy()) return;

    if (!this.detailsForm.valid) {
      this.detailsForm.markAllAsTouched();
      toast.error('يرجى استكمال بيانات الدرس بشكل صحيح للمتابعة.');
      return;
    }

    this.savingDetails.set(true);
    try {
      await this.saveLessonDetails();
    } catch (error) {
      toast.error(`تعذّر حفظ الدرس: ${describeError(error)}`);
      return;
    } finally {
      this.savingDetails.set(false);
    }

    this.stepper().next();
  }

  /**
   * Creates the lesson on the first pass, then persists later edits of the same fields. A rejected
   * edit is reported without blocking the rest of the wizard.
   */
  private async saveLessonDetails(): Promise<void> {
    const request = this.buildAddLessonRequest();
    const signature = JSON.stringify(request);
    const existing = this.lessonId();

    if (!existing) {
      const created = await firstValueFrom(this.lessonService.addLessonV2(request));
      this.lessonId.set(created.lessonId);
      this.lessonTitle.set(request.title);
      this.savedDetailsSignature = signature;
      this.persistSnapshot();
      return;
    }

    if (signature === this.savedDetailsSignature) return;

    try {
      await firstValueFrom(this.lessonService.updateLessonInfo(existing, request));
      this.lessonTitle.set(request.title);
      this.savedDetailsSignature = signature;
      this.persistSnapshot();
    } catch (error) {
      toast.warning(`لم تُحفظ تعديلات بيانات الدرس: ${describeError(error)}`);
    }
  }

  // ─────────────────────────── step 2: cover, assignment, materials ───────────────────────────

  protected onCoverSelected(file: File | null): void {
    if (this.busy()) return;

    const lessonId = this.lessonId();
    if (!lessonId) {
      toast.error('احفظ بيانات الدرس أولًا ثم ارفع صورة الغلاف.');
      return;
    }

    if (!file) {
      this.cover.set(createLessonFileState());
      this.persistSnapshot();
      return;
    }

    void this.uploadCover(lessonId, file);
  }

  private async uploadCover(lessonId: string, file: File): Promise<void> {
    this.cover.set({ fileName: file.name, status: 'uploading', progress: 0, error: null });

    try {
      await firstValueFrom(this.lessonService.updateLessonCover(lessonId, file));
      this.cover.set({ fileName: file.name, status: 'done', progress: 100, error: null });
      toast.success('تم رفع صورة الغلاف.');
    } catch (error) {
      this.cover.set({
        fileName: file.name,
        status: 'error',
        progress: 0,
        error: describeError(error),
      });
    } finally {
      this.persistSnapshot();
    }
  }

  protected onAssignmentToggle(): void {
    const control = this.assignmentForm.get('assignmentEnabled')!;
    control.setValue(!control.value);
  }

  protected onAssignmentFileSelected(file: File | null): void {
    const control = this.assignmentForm.get('assignmentFileName')!;
    control.setValue(file ? file.name : null);
    control.markAsTouched(); // the file input isn't bound to the control, so nothing else touches it

    this.assignmentFile = file;
    this.assignmentAttached = false;

    this.assignment.set(
      file
        ? { fileName: file.name, status: 'idle', progress: 0, error: null }
        : createLessonFileState(),
    );
    this.persistSnapshot();
  }

  protected async uploadAssignment(): Promise<void> {
    if (this.busy()) return;

    const lessonId = this.lessonId();
    const file = this.assignmentFile;

    if (!lessonId) {
      toast.error('احفظ بيانات الدرس أولًا ثم ارفع الواجب.');
      return;
    }

    if (!file) {
      toast.error('اختر ملف الواجب أولًا.');
      return;
    }

    if (this.assignmentForm.invalid) {
      this.assignmentForm.markAllAsTouched();
      toast.error('أكمل بيانات الواجب قبل رفعه.');
      return;
    }

    this.assignment.set({ fileName: file.name, status: 'uploading', progress: 0, error: null });

    try {
      await this.attachAssignmentFile(lessonId, file);
      this.assignment.set({ fileName: file.name, status: 'done', progress: 100, error: null });
      toast.success('تم رفع ملف الواجب.');
    } catch (error) {
      this.assignment.set({
        fileName: file.name,
        status: 'error',
        progress: 0,
        error: describeError(error),
      });
    } finally {
      this.persistSnapshot();
    }
  }

  /** Attaches the assignment metadata, then puts the file on the returned presigned link. */
  private async attachAssignmentFile(lessonId: string, file: File): Promise<void> {
    // A lesson holds a single assignment, so a replacement has to remove the previous one first.
    if (this.assignmentAttached) {
      await firstValueFrom(this.lessonService.deattachLessonAssignment(lessonId));
      this.assignmentAttached = false;
    }

    const { assignmentGrade, assignmentDueDate } = this.assignmentForm.getRawValue();

    const link = await firstValueFrom(
      this.lessonService.attachLessonAssignment(lessonId, {
        totalMarks: Number(assignmentGrade ?? 0),
        assignmentDueDate: assignmentDueDate ? new Date(assignmentDueDate).toISOString() : null,
        file: this.toFileMetadata(file),
      }),
    );

    this.assignmentAttached = true;

    await this.uploadToLink(link.assignmentUploadLink, file, (progress) =>
      this.assignment.update((state) => ({ ...state, progress })),
    );

    await firstValueFrom(this.lessonService.confirmLessonAssignmentUploaded(lessonId));
  }

  protected onMaterialsSelected(files: File[]): void {
    if (this.busy()) return;

    const lessonId = this.lessonId();
    if (!lessonId) {
      toast.error('احفظ بيانات الدرس أولًا ثم ارفع المواد.');
      return;
    }

    const rows = files.map((file) => createLessonMaterialRow(file));
    this.materials.update((current) => [...current, ...rows]);
    void this.uploadMaterials(lessonId, rows);
  }

  /** Registers and uploads the rows one after the other, so one slow file doesn't stall the rest. */
  private async uploadMaterials(lessonId: string, rows: LessonMaterialRow[]): Promise<void> {
    for (const row of rows) {
      await this.uploadMaterial(lessonId, row);
    }

    this.persistSnapshot();
  }

  protected onRetryMaterial(key: string): void {
    const lessonId = this.lessonId();
    const row = this.materials().find((material) => material.key === key);
    if (!lessonId || !row || this.busy()) return;

    void this.uploadMaterial(lessonId, row).then(() => this.persistSnapshot());
  }

  /** One material: register it, upload the file to its presigned link, then confirm the upload. */
  private async uploadMaterial(lessonId: string, row: LessonMaterialRow): Promise<void> {
    this.patchMaterial(row.key, { status: 'uploading', progress: 0, error: null });

    try {
      let { materialId, uploadUrl } = row;

      if (materialId === null || !uploadUrl) {
        const created = await firstValueFrom(
          this.lessonService.addLessonMaterial(lessonId, this.toFileMetadata(row.file)),
        );

        materialId = created.materialId;
        uploadUrl = created.presignedUploadUrl;
        this.patchMaterial(row.key, { materialId, uploadUrl });
      }

      await this.uploadToLink(uploadUrl, row.file, (progress) =>
        this.patchMaterial(row.key, { progress }),
      );

      await firstValueFrom(this.lessonService.confirmLessonMaterialUploaded(lessonId, materialId));
      this.patchMaterial(row.key, { status: 'done', progress: 100 });
    } catch (error) {
      this.patchMaterial(row.key, { status: 'error', error: describeError(error) });
    }
  }

  protected async onRemoveMaterial(key: string): Promise<void> {
    const row = this.materials().find((material) => material.key === key);
    if (!row || this.busy()) return;

    const lessonId = this.lessonId();

    if (row.materialId !== null && lessonId) {
      try {
        await firstValueFrom(this.lessonService.deleteLessonMaterial(lessonId, row.materialId));
      } catch (error) {
        toast.error(`تعذّر حذف الملف: ${describeError(error)}`);
        return;
      }
    }

    this.materials.update((rows) => rows.filter((material) => material.key !== key));
    this.persistSnapshot();
  }

  private async uploadToLink(
    url: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    const task = this.fileUploadService.upload(url, file, onProgress);
    await this.fileUploadService.waitForCompletion(task);
  }

  private toFileMetadata(file: File): LessonFileMetadata {
    return {
      fileName: file.name,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
    };
  }

  private patchMaterial(key: string, patch: Partial<LessonMaterialRow>): void {
    untracked(() =>
      this.materials.update((rows) =>
        rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
      ),
    );
  }

  // ─────────────────────────── navigation ───────────────────────────

  protected async goToVideos(): Promise<void> {
    if (this.busy()) return;

    if (!this.lessonId()) {
      toast.error('احفظ بيانات الدرس أولًا للمتابعة.');
      this.stepper().selectedIndex = 0;
      return;
    }

    if (this.assignmentForm.invalid) {
      this.assignmentForm.markAllAsTouched();
      toast.error('يرجى استكمال بيانات الواجب بشكل صحيح للمتابعة.');
      return;
    }

    if (this.assignmentEnabled() && this.assignment().status !== 'done') {
      toast.error('ارفع ملف الواجب قبل المتابعة، أو أوقف تفعيل الواجب.');
      return;
    }

    this.stepper().next();
  }

  /** Shared by steps 2-4: moving back is always allowed unless a request is running. */
  protected goPrevious(): void {
    if (this.busy()) return;
    this.stepper().previous();
  }

  protected cancel(): void {
    if (this.busy()) return;
    this.navigateToMyLessons();
  }

  private navigateToMyLessons(): void {
    if (this.normalizedRole === AppRole.ASSISTANT) {
      void this.router.navigate(['/dashboard/lessons']);
    } else if (this.normalizedRole === AppRole.TEACHER || this.normalizedRole === AppRole.ADMIN) {
      void this.router.navigate(['/dashboard/mylessons']);
    }
  }

  // ─────────────────────────── step 3: sections and videos ───────────────────────────

  protected addChapter(): void {
    if (this.busy()) return;
    this.chapterRows.update((rows) => [...rows, createChapterRow()]);
  }

  /**
   * Removes one chapter. When its section already exists on the server, that section (and its
   * video) is deleted first so the two stay in sync; the row is only dropped once the API agrees.
   */
  protected onRemoveChapter(index: number): void {
    const row = this.chapterRows()[index];
    if (!row || this.busy() || this.chapterRows().length <= 1) return;

    const lessonId = this.lessonId();
    if (!row.sectionId || !lessonId) {
      this.dropChapter(index);
      this.persistSnapshot();
      return;
    }

    this.deleteModal
      .confirmDelete(
        row.name.trim() || `الفصل ${index + 1}`,
        'سيتم حذف الفصل وفيديو هذا الفصل نهائيًا. لا يمكن التراجع عن هذا الإجراء.',
      )
      .closed.subscribe((confirmed) => {
        if (!confirmed) return;
        void this.deleteSection(index, lessonId, row.sectionId!);
      });
  }

  private async deleteSection(index: number, lessonId: string, sectionId: string): Promise<void> {
    this.deletingSectionIndex.set(index);

    try {
      await firstValueFrom(this.lessonService.removeLessonSection(lessonId, sectionId));
      this.dropChapter(index);
      toast.success(`تم حذف الفصل${index + 1}.`);
    } catch (error) {
      toast.error(`تعذّر حذف الفصل${index + 1}: ${describeError(error)}`);
    } finally {
      this.deletingSectionIndex.set(null);
      this.persistSnapshot();
    }
  }

  private dropChapter(index: number): void {
    this.chapterRows.update((rows) => rows.filter((_, i) => i !== index));
  }

  protected onChapterRenamed(event: { index: number; name: string }): void {
    this.patchChapter(event.index, { name: event.name });
  }

  protected async onChapterFileSelected(event: { index: number; file: File }): Promise<void> {
    const { index, file } = event;

    if (!file.type.startsWith('video/')) {
      toast.error('الملف المختار ليس فيديو.');
      return;
    }

    const durationSeconds = await readVideoDuration(file);
    this.patchUpload(index, {
      file,
      durationSeconds,
      status: 'ready',
      progress: 0,
      bytesUploaded: 0,
      bytesTotal: file.size,
      error: null,
    });
  }

  protected onChapterFileCleared(index: number): void {
    const row = this.chapterRows()[index];
    if (!row || row.upload.status === 'done') return;
    // Keep the signed link of the section's video so the new file uploads to the same video.
    this.patchUpload(index, {
      ...createChapterVideoUpload(),
      credentials: row.upload.credentials,
    });
  }

  // video uploads

  protected startVideoUploads(): void {
    if (this.uploadingVideos()) return;

    const videosProblem = this.validateVideos();
    if (videosProblem) {
      this.showChapterErrors.set(true);
      this.stepper().selectedIndex = 2;
      toast.error(videosProblem);
      return;
    }

    this.showChapterErrors.set(false);
    this.stepper().selectedIndex = 2;
    void this.runVideoUploadPipeline();
  }

  /**
   * Creates each chapter's section (which also creates its video and upload link) and uploads its
   * file through TUS, then moves on to the step where the lesson is saved and published.
   */
  private async runVideoUploadPipeline(): Promise<void> {
    if (!this.lessonId()) {
      toast.error('احفظ بيانات الدرس أولًا قبل رفع الفيديوهات.');
      this.stepper().selectedIndex = 0;
      return;
    }

    this.uploadingVideos.set(true);

    try {
      for (let index = 0; index < this.chapterRows().length; index++) {
        await this.ensureSection(index);
        await this.uploadRow(index);
      }
    } catch (error) {
      this.activeUploadIndex.set(null);
      this.uploadingRowIndex.set(null);
      this.uploadingVideos.set(false);
      toast.error(describeError(error));
      return;
    }

    this.finishVideoUploads();
  }

  /** Creates the section of one chapter, uploading the video only when the teacher asks for it. */
  protected async onCreateSection(index: number): Promise<void> {
    const row = this.chapterRows()[index];
    if (!row || row.sectionId !== null) return;
    if (this.uploadingVideos() || this.creatingSectionIndex() !== null) return;

    // The backend assigns `sectionSortOrder` in creation order, so chapters must be created in order.
    if (
      this.chapterRows()
        .slice(0, index)
        .some((previous) => previous.sectionId === null)
    ) {
      toast.error('أنشئ أقسام الفصول السابقة أولًا للحفاظ على ترتيب الفصول.');
      return;
    }

    if (!row.name.trim()) {
      this.showChapterErrors.set(true);
      toast.error(`اكتب عنوانًا للفصل ${index + 1} أولًا.`);
      return;
    }

    this.creatingSectionIndex.set(index);

    try {
      await this.ensureSection(index);
      toast.success(`تم إنشاء الفصل${index + 1}، يمكنك الآن رفع الفيديو.`);
    } catch (error) {
      toast.error(describeError(error));
    } finally {
      this.creatingSectionIndex.set(null);
      this.persistSnapshot();
    }
  }

  /** Starts the upload of one chapter video on demand (the TUS service runs a single upload). */
  protected async onStartRowUpload(index: number): Promise<void> {
    const row = this.chapterRows()[index];
    if (!row?.upload.file || row.upload.status === 'done') return;
    if (this.uploadingVideos() || this.uploadingRowIndex() !== null) return;

    if (this.videosService.isActive()) {
      toast.error('هناك فيديو آخر قيد الرفع، أوقفه مؤقتًا أو انتظر انتهاءه.');
      return;
    }

    this.uploadingRowIndex.set(index);

    try {
      await this.ensureSection(index);
      await this.uploadRow(index);
    } catch (error) {
      toast.error(describeError(error));
      return;
    } finally {
      this.uploadingRowIndex.set(null);
      this.persistSnapshot();
    }
  }

  protected onPauseUpload(index: number): void {
    if (this.activeUploadIndex() !== index) return;
    void this.videosService.pause();
  }

  protected onResumeUpload(index: number): void {
    if (this.activeUploadIndex() !== index) return;
    this.videosService.resume();
  }

  protected async onCancelUpload(index: number): Promise<void> {
    if (this.activeUploadIndex() !== index) return;

    await this.videosService.cancel();
    this.activeUploadIndex.set(null);
    this.patchUpload(index, { status: 'ready', progress: 0, error: null });
  }

  /** Everything is uploaded, so the wizard moves to the step that saves and reports the status. */
  private finishVideoUploads(): void {
    this.activeUploadIndex.set(null);
    this.uploadingRowIndex.set(null);
    this.creatingSectionIndex.set(null);
    this.videosService.reset();
    this.uploadingVideos.set(false);
    this.persistSnapshot();
    this.stepper().selectedIndex = 3;
  }

  // ─────────────────────────── step 4: save & publish status ───────────────────────────

  protected onAutoPublishChange(event: Event): void {
    this.autoPublish.set((event.target as HTMLInputElement).checked);
  }

  /**
   * Persists the auto-publish preference with `POST /Lessons/{id}/save`. With the toggle on, the
   * API publishes the lesson by itself as soon as every video and file finished processing;
   * otherwise it stays a draft the teacher publishes later from the lesson status page.
   */
  protected async saveLesson(): Promise<void> {
    if (this.busy()) return;

    const lessonId = this.lessonId();
    if (!lessonId) {
      toast.error('احفظ بيانات الدرس أولًا قبل حفظ حالة النشر.');
      this.stepper().selectedIndex = 0;
      return;
    }

    const autoPublish = this.autoPublish();
    this.savingLesson.set(true);

    try {
      await firstValueFrom(this.lessonService.saveLesson(lessonId, autoPublish));

      this.lastSave.set({ autoPublish, savedAt: new Date().toISOString(), publishedAt: null });
      this.persistSnapshot();

      toast.success(
        autoPublish
          ? 'تم حفظ الدرس، وسيُنشر تلقائيًا بعد اكتمال معالجة كل الملفات والفيديوهات.'
          : 'تم حفظ الدرس كمسودة. يمكنك نشره يدويًا من صفحة حالة الدرس بعد اكتمال المعالجة.',
      );
    } catch (error) {
      toast.error(`تعذّر حفظ حالة النشر: ${describeError(error)}`);
    } finally {
      this.savingLesson.set(false);
    }
  }

  protected openStatusPage(): void {
    const lessonId = this.lessonId();
    if (!lessonId || this.busy()) return;

    this.hasUnsavedChanges.set(false);
    void this.router.navigate(['/dashboard/mylessons', lessonId, 'status']);
  }

  protected finish(): void {
    if (this.busy()) return;

    if (!this.lessonId()) {
      toast.error('احفظ بيانات الدرس أولًا قبل الإنهاء.');
      this.stepper().selectedIndex = 0;
      return;
    }

    this.hasUnsavedChanges.set(false);

    const save = this.lastSave();
    const message = !save
      ? 'رُفعت ملفات الدرس وفيديوهاته، لكن حالة النشر لم تُحفظ بعد. استخدم زر حفظ الدرس قبل الإنهاء.'
      : save.autoPublish
        ? 'حُفظ الدرس وسيُنشر تلقائيًا بعد اكتمال معالجة كل الملفات والفيديوهات.'
        : 'حُفظ الدرس كمسودة. يمكنك نشره يدويًا من صفحة حالة الدرس بعد اكتمال المعالجة.';

    this.successModal
      .openPublishSuccess({ title: save ? 'تم حفظ الدرس!' : 'تم رفع محتوى الدرس!', message })
      .closed.subscribe(() => this.navigateToMyLessons());
  }

  private persistSnapshot(): void {
    const snapshot = this.buildSnapshot();
    if (!snapshot.lessonId) return;

    this.publishState.save(snapshot);
  }

  private buildSnapshot(): LessonPublishSnapshot {
    return {
      lessonId: this.lessonId() ?? '',
      title: this.lessonTitle(),
      coverFileName: this.cover().fileName,
      coverUploaded: this.cover().status === 'done',
      assignmentEnabled: this.assignmentEnabled(),
      assignmentFileName: this.assignment().fileName,
      assignmentUploaded: this.assignment().status === 'done',
      materials: this.materials().map((material) => ({
        name: material.file.name,
        uploaded: material.status === 'done',
      })),
      chapters: this.chapterRows().map((row, index) => ({
        name: row.name.trim() || `الفصل ${index + 1}`,
        fileName: row.upload.file?.name ?? null,
        uploaded: row.upload.status === 'done',
      })),
      save: this.lastSave(),
      updatedAt: new Date().toISOString(),
    };
  }

  // ─────────────────────────── sections and videos helpers ───────────────────────────

  private requireLessonId(): string {
    const lessonId = this.lessonId();
    if (!lessonId) throw new Error('لم تُحفظ بيانات الدرس بعد، تعذّر تنفيذ العملية.');
    return lessonId;
  }

  /**
   * Creates the section of one chapter together with its video and upload link. The returned
   * credentials are the only way to upload the file, so they are kept on the row.
   */
  private async ensureSection(index: number): Promise<string> {
    const row = this.chapterRows()[index];
    if (!row) throw new Error(`الفصل ${index + 1} غير موجود.`);
    if (row.sectionId !== null) return row.sectionId;

    const lessonId = this.requireLessonId();

    try {
      const created = await firstValueFrom(
        this.lessonService.createLessonSection(lessonId, {
          title: this.chapterTitle(index),
          // The API stores a whole number of seconds, while the browser reports a float.
          videoDurationInSeconds: Math.round(row.upload.durationSeconds),
          isPreviewable: false,
        }),
      );

      this.patchChapter(index, { sectionId: created.sectionId, videoId: created.videoId });
      this.patchUpload(index, { credentials: this.toUploadCredentials(created) });

      return created.sectionId;
    } catch (error) {
      throw new Error(`تعذّر إنشاء الفصل${index + 1}: ${describeError(error)}`, {
        cause: error,
      });
    }
  }

  /**
   * Credentials for the row's video, renewing the signed link when it expired — which is what
   * makes retrying an upload (or resuming it later) possible.
   */
  private async resolveUploadCredentials(index: number): Promise<TusVideoUploadCredentials> {
    const row = this.chapterRows()[index];
    if (!row?.sectionId || !row.videoId) {
      throw new Error(`لم يتم إنشاء الفصل${index + 1} بعد، تعذّر رفع الفيديو.`);
    }

    const current = row.upload.credentials;
    // Retrying after a failed attempt renews too: an expired signature surfaces as that failure.
    const canReuse =
      current !== null &&
      current.videoId === row.videoId &&
      row.upload.status !== 'error' &&
      !this.isUploadLinkExpired(current.expirationTime);

    if (canReuse) return current;

    const lessonId = this.requireLessonId();

    try {
      const renewed = await firstValueFrom(
        this.lessonService.renewSectionVideoUploadLink(lessonId, row.sectionId, row.videoId),
      );

      const credentials = this.toUploadCredentials(renewed);
      this.patchUpload(index, { credentials });

      return credentials;
    } catch (error) {
      throw new Error(`تعذّر تجديد رابط رفع فيديو الفصل ${index + 1}: ${describeError(error)}`, {
        cause: error,
      });
    }
  }

  private toUploadCredentials(link: SectionVideoUploadLink): TusVideoUploadCredentials {
    return {
      videoId: link.videoId,
      libraryId: link.libraryId,
      expirationTime: link.expirationTime,
      signature: link.signature,
    };
  }

  /** Bunny signatures expire, so anything close to expiry is renewed before it can fail an upload. */
  private isUploadLinkExpired(expirationTimeSeconds: number): boolean {
    return expirationTimeSeconds * 1000 - Date.now() < 60_000;
  }

  private validateVideos(): string | null {
    const rows = this.chapterRows();
    if (rows.length === 0) return 'أضف فصلًا واحدًا على الأقل.';

    const missingTitle = rows.findIndex((row) => !row.name.trim());
    if (missingTitle !== -1) return `اكتب عنوانًا للفصل ${missingTitle + 1}.`;

    const missingVideo = rows.findIndex((row) => !row.upload.file && row.upload.status !== 'done');
    if (missingVideo !== -1) return `اختر فيديو للفصل ${missingVideo + 1}.`;

    return null;
  }

  /** Uploads one chapter video through TUS; the video is already attached to its section. */
  private async uploadRow(index: number): Promise<void> {
    const row = this.chapterRows()[index];
    if (!row?.upload.file || row.upload.status === 'done') return;

    await this.ensureSection(index);
    const credentials = await this.resolveUploadCredentials(index);
    const file = this.chapterRows()[index]?.upload.file;
    if (!file) return;

    this.activeUploadIndex.set(index);
    this.patchUpload(index, { status: 'uploading', progress: 0, error: null });

    try {
      await this.videosService.uploadVideo(file, credentials, {
        title: this.chapterTitle(index),
      });
    } catch (error) {
      this.activeUploadIndex.set(null);
      this.patchUpload(index, { status: 'error', error: this.describeUploadError(error) });
      throw error;
    }

    this.activeUploadIndex.set(null);
    this.patchUpload(index, {
      status: 'done',
      progress: 100,
      bytesUploaded: file.size,
      error: null,
    });
  }

  private patchUpload(index: number, patch: Partial<ChapterVideoUpload>): void {
    // Read inside `untracked` so callers that are themselves reactive (the upload effect) do not
    // start depending on the rows they write.
    untracked(() => {
      const row = this.chapterRows()[index];
      if (!row) return;

      this.patchChapter(index, { upload: { ...row.upload, ...patch } });
    });
  }

  private patchChapter(index: number, patch: Partial<ChapterRow>): void {
    // `untracked` keeps the progress effect from depending on the signal it writes.
    untracked(() =>
      this.chapterRows.update((rows) =>
        rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
      ),
    );
  }

  private toChapterStatus(status: VideoUploadStatus): ChapterVideoStatus {
    switch (status) {
      case 'paused':
        return 'paused';
      case 'error':
      case 'cancelled':
        return 'error';
      case 'idle':
      case 'preparing':
        return 'ready';
      default:
        return 'uploading';
    }
  }

  private chapterTitle(index: number): string {
    return this.chapterRows()[index]?.name.trim() || `الفصل ${index + 1}`;
  }

  private describeUploadError(error: unknown): string {
    const message = error instanceof Error ? error.message : '';

    if (!message || message === 'Upload cancelled.') return 'تم إلغاء رفع الفيديو.';
    if (message.includes('not supported'))
      return 'المتصفح لا يدعم رفع الفيديوهات القابل للاستكمال.';

    return `تعذّر رفع الفيديو: ${message}`;
  }

  private buildAddLessonRequest(): AddLessonRequest {
    const { info } = this.detailsForm.getRawValue();

    return {
      title: (info.title ?? '').trim(),
      description: (info.description ?? '').trim() || null,
      price: Number(info.price ?? 0),
      currency: info.currency ?? '',
      prerequisiteLessonId: info.prerequisiteLessonId ?? null,
      // TODO(api): the options endpoint still returns numeric ids; send them as Guid strings once
      // it exposes AcademicYear.PublicId.
      academicYearIds: this.academicYearIds.value,
      outcomes: (this.outcomes.value as (string | null)[])
        .map((outcome) => (outcome ?? '').trim())
        .filter((outcome) => outcome.length > 0),
      validityDurationInSeconds: Number(info.validityDurationInSeconds ?? 0),
    };
  }
}
