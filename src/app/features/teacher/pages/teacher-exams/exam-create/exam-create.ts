import {
  Component,
  DestroyRef,
  OnChanges,
  SimpleChanges,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DecimalPipe } from '@angular/common';
import { bootstrapX } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { QuestionType } from '../../../../../core/enums/question-type';
import { QuizScope } from '../../../../../core/enums/quiz-scope';
import { IProblemDetails } from '../../../../../shared/models/problem-details';
import {
  AcademicYear,
  Lesson,
  QuestionChoice,
  QuestionDraft,
  QuestionSource,
  QuizCreatePayload,
} from '../../../models/teacher-exams-model';
import { AiExamExtractorService } from '../../../services/ai-exam-extractor.service';

let questionIdCounter = 0;

@Component({
  selector: 'app-exam-create',
  imports: [FormsModule, DecimalPipe, NgIcon, TranslatePipe],
  templateUrl: './exam-create.html',
  viewProviders: [provideIcons({ bootstrapX })],
})
export class ExamCreateComponent implements OnChanges {
  readonly show = input(false);
  readonly scope = input<string>('ComprehensiveExam');
  readonly lessons = input<Lesson[]>([]);
  academicYears = input<AcademicYear[]>([]);

  readonly close = output<void>();
  readonly created = output<QuizCreatePayload>();

  private readonly aiService = inject(AiExamExtractorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translate = inject(TranslateService);
  readonly QuestionType = QuestionType;

  protected readonly questionTypes = [
    { key: QuestionType.MCQ, labelKey: 'TEACHER.QUIZZES.CREATE.QUESTIONS.TYPES.MCQ' },
    { key: QuestionType.TrueFalse, labelKey: 'TEACHER.QUIZZES.CREATE.QUESTIONS.TYPES.TRUE_FALSE' },
    { key: QuestionType.Written, labelKey: 'TEACHER.QUIZZES.CREATE.QUESTIONS.TYPES.WRITTEN' },
  ];

  protected choiceLetter(index: number): string {
    const letters = this.translate.instant('TEACHER.QUIZZES.CREATE.QUESTIONS.CHOICE_LETTERS');
    return Array.isArray(letters) ? (letters[index] ?? '') : '';
  }

  // ═══════════════════════════════════════════════════════
  // Form State
  // ═══════════════════════════════════════════════════════
  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly academicYearId = signal<number | null>(null);
  protected readonly lessonId = signal<number | null>(null);
  protected readonly availableFrom = signal('');
  protected readonly dueDate = signal('');
  protected readonly durationMinutes = signal(30);
  protected readonly questionSource = signal<QuestionSource>('manual');
  protected readonly questions = signal<QuestionDraft[]>([]);
  protected readonly uploadedFileName = signal<string | null>(null);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly showUploadConfirm = signal(false);
  protected readonly titleError = signal(false);
  protected readonly submitting = signal(false);

  // ═══════════════════════════════════════════════════════
  // AI Extraction State
  // ═══════════════════════════════════════════════════════
  protected readonly extractionState = signal<'idle' | 'extracting' | 'completed' | 'error'>(
    'idle',
  );
  protected readonly extractionProgress = signal(0);
  protected readonly extractionPhase = signal<string>('');
  protected readonly extractedQuestionsBuffer = signal<ExtractedQuestion[]>([]);
  protected readonly currentExtractingQuestion = signal<ExtractedQuestion | null>(null);
  protected readonly isExtracting = signal(false);

  // ═══════════════════════════════════════════════════════
  // Lifecycle
  // ═══════════════════════════════════════════════════════
  public ngOnChanges(changes: SimpleChanges): void {
    if (changes['show'] && this.show()) {
      this.resetForm();
    }
  }

  constructor() {
    effect(() => {
      const years = this.academicYears();
      if (years.length && !this.academicYearId()) {
        this.academicYearId.set(years[0].id);
      }
    });
  }

  private resetForm(): void {
    this.title.set('');
    this.description.set('');
    this.academicYearId.set(this.academicYears()[this.academicYears.length - 1]?.id ?? null);
    this.lessonId.set(this.lessons()[0]?.lessonId ?? null);
    this.availableFrom.set('');
    this.dueDate.set('');
    this.durationMinutes.set(30);
    this.questionSource.set('manual');
    this.uploadedFileName.set(null);
    this.selectedFile.set(null);
    this.showUploadConfirm.set(false);
    this.titleError.set(false);
    this.submitting.set(false);
    this.questions.set([this.makeQuestion(), this.makeQuestion()]);

    // Reset extraction
    this.extractionState.set('idle');
    this.extractionProgress.set(0);
    this.extractionPhase.set('');
    this.extractedQuestionsBuffer.set([]);
    this.currentExtractingQuestion.set(null);
    this.isExtracting.set(false);
  }

  private makeQuestion(overrides?: Partial<QuestionDraft>): QuestionDraft {
    questionIdCounter++;
    return {
      id: questionIdCounter,
      text: '',
      type: QuestionType.MCQ,
      degree: 10,
      choices: this.buildChoices(QuestionType.MCQ),
      modelAnswer: '',
      ...overrides,
    };
  }

  /** Builds the correct choices array for each question type */
  private buildChoices(type: QuestionType): QuestionChoice[] {
    if (type === QuestionType.MCQ) {
      return [
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
      ];
    }
    if (type === QuestionType.TrueFalse) {
      return [
        { text: 'صح', isCorrect: false },
        { text: 'غلط', isCorrect: false },
      ];
    }
    return []; // written
  }

  // ═══════════════════════════════════════════════════════
  // Question Management
  // ═══════════════════════════════════════════════════════
  addQuestion(): void {
    this.questions.update((list) => [...list, this.makeQuestion()]);
  }

  removeQuestion(id: number): void {
    this.questions.update((list) => list.filter((q) => q.id !== id));
  }

  setQuestionType(q: QuestionDraft, type: QuestionType): void {
    this.questions.update((list) =>
      list.map((item) => {
        if (item.id !== q.id) return item;
        return {
          ...item,
          type,
          choices: this.buildChoices(type),
          modelAnswer: '',
        };
      }),
    );
  }

  updateQuestionText(q: QuestionDraft, value: string): void {
    this.questions.update((list) =>
      list.map((item) => (item.id === q.id ? { ...item, text: value } : item)),
    );
  }

  updateChoiceText(q: QuestionDraft, idx: number, value: string): void {
    this.questions.update((list) =>
      list.map((item) => {
        if (item.id !== q.id) return item;
        const choices = item.choices.map((c, i) => (i === idx ? { ...c, text: value } : c));
        return { ...item, choices };
      }),
    );
  }

  /** MCQ: only one choice can be correct */
  setMcqCorrect(q: QuestionDraft, idx: number): void {
    this.questions.update((list) =>
      list.map((item) => {
        if (item.id !== q.id) return item;
        const choices = item.choices.map((c, i) => ({ ...c, isCorrect: i === idx }));
        return { ...item, choices };
      }),
    );
  }

  /** TF: index 0 = صح, index 1 = غلط */
  setTfCorrect(q: QuestionDraft, idx: number): void {
    this.questions.update((list) =>
      list.map((item) => {
        if (item.id !== q.id) return item;
        const choices = item.choices.map((c, i) => ({ ...c, isCorrect: i === idx }));
        return { ...item, choices };
      }),
    );
  }

  updateModelAnswer(q: QuestionDraft, value: string): void {
    this.questions.update((list) =>
      list.map((item) => (item.id === q.id ? { ...item, modelAnswer: value } : item)),
    );
  }

  updateDegree(q: QuestionDraft, value: number): void {
    this.questions.update((list) =>
      list.map((item) => (item.id === q.id ? { ...item, degree: Number(value) || 0 } : item)),
    );
  }

  totalDegree(): number {
    return this.questions().reduce((sum, q) => sum + (Number(q.degree) || 0), 0);
  }

  // ═══════════════════════════════════════════════════════
  // File Handling
  // ═══════════════════════════════════════════════════════
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedFile.set(file);
    this.uploadedFileName.set(file.name);
    this.showUploadConfirm.set(true);
    setTimeout(() => this.showUploadConfirm.set(false), 3500);
  }

  removeUploadedFile(): void {
    this.selectedFile.set(null);
    this.uploadedFileName.set(null);
    this.showUploadConfirm.set(false);

    if (this.extractionState() === 'extracting') {
      this.cancelExtraction();
    }
  }

  // ═══════════════════════════════════════════════════════
  // AI Extraction
  // ═══════════════════════════════════════════════════════
  async startAiExtraction(): Promise<void> {
    const file = this.selectedFile();
    if (!file) return;

    this.extractionState.set('extracting');
    this.isExtracting.set(true);
    this.extractionProgress.set(10);
    this.extractionPhase.set(this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.UPLOADING'));

    try {
      const formData = new FormData();
      formData.append('file', file);

      // The backend handler runs the full extraction synchronously before
      // responding, so when this resolves the questions are already stored
      // and the jobId is valid — no polling or second status fetch needed.
      const response = await fetch('/api/v1/teacher/quizzes/extract/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      console.log('Upload result:', result);

      if (!response.ok) {
        this.extractionState.set('error');
        const problem = result as IProblemDetails | undefined;
        this.extractionPhase.set(
          problem?.detail ??
            problem?.title ??
            this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.FAILED'),
        );
        return;
      }

      // Fix 5: The upload endpoint already completed extraction synchronously.
      // Previously a second fetch to the status endpoint was made here which
      // was both redundant and risky (race-condition if the DB write had not
      // committed yet).  We now read the questions directly from the upload
      // response's jobId via a single status call, which is guaranteed to be
      // readable because SaveChangesAsync has already returned on the server.
      const jobId: number = result.jobId;
      if (!jobId) {
        this.extractionState.set('error');
        this.extractionPhase.set(
          this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.NO_JOB_ID'),
        );
        return;
      }

      this.extractionProgress.set(80);
      this.extractionPhase.set(this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.FETCHING'));

      const statusResponse = await fetch(`/api/v1/teacher/quizzes/extract/status/${jobId}`);
      const statusResult = await statusResponse.json();
      console.log('Status result:', statusResult);

      if (statusResult.completedQuestions?.length) {
        this.extractionProgress.set(100);
        this.extractionPhase.set(this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.DONE'));
        this.extractionState.set('completed');

        // Map backend DTOs → local ExtractedQuestion shape.
        // NOTE: `type` is already numeric on the wire (System.Text.Json has
        // no JsonStringEnumConverter registered), and it matches the
        // frontend QuestionType enum 1:1 (MCQ=1, TrueFalse=2, Written=3).
        // No string translation needed — passing it through directly used
        // to break because the old mapBackendType() converted it to a
        // string ('mcq'), which then never matched QuestionType.MCQ (1) in
        // convertExtractedToQuestions() below.
        this.extractedQuestionsBuffer.set(
          statusResult.completedQuestions.map((q: any) => ({
            text: q.text,
            type: q.type,
            options: q.choices?.map((c: any) => c.text) ?? [],
            correctIndex: q.choices != null ? q.choices.findIndex((c: any) => c.isCorrect) : null,
            correctBool: q.isCorrect ?? null,
            modelAnswer: q.modelAnswer ?? '',
            score: q.degree,
          })),
        );

        this.convertExtractedToQuestions();
      } else {
        // Extraction completed on the server but returned no questions —
        // treat as an error so the user gets clear feedback.
        this.extractionState.set('error');
        this.extractionPhase.set(
          statusResult.completedQuestions?.length === 0
            ? this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.NO_QUESTIONS')
            : !statusResponse.ok
              ? ((statusResult as IProblemDetails)?.detail ??
                this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.FETCH_FAILED'))
              : statusResult.error ||
                this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.FETCH_FAILED'),
        );
      }
    } catch (error) {
      console.error('Extraction error:', error);
      this.extractionState.set('error');
      this.extractionPhase.set(
        this.translate.instant('TEACHER.QUIZZES.CREATE.AI.PHASES.CONNECTION_ERROR'),
      );
    } finally {
      this.isExtracting.set(false);
    }
  }

  cancelExtraction(): void {
    this.aiService.cancelExtraction();
    this.extractionState.set('idle');
    this.isExtracting.set(false);
    this.extractionProgress.set(0);
    this.extractionPhase.set('');
    this.currentExtractingQuestion.set(null);
  }

  private convertExtractedToQuestions(): void {
    const extracted = this.extractedQuestionsBuffer();
    if (extracted.length === 0) return;

    const converted: QuestionDraft[] = extracted.map((eq) => {
      questionIdCounter++;
      return {
        id: questionIdCounter,
        text: eq.text,
        type: eq.type,
        degree: eq.score || 10,
        choices:
          eq.type === QuestionType.MCQ
            ? (eq.options ?? []).map((text, i) => ({ text, isCorrect: i === eq.correctIndex }))
            : eq.type === QuestionType.TrueFalse
              ? [
                  { text: 'صح', isCorrect: eq.correctBool === true },
                  { text: 'غلط', isCorrect: eq.correctBool === false },
                ]
              : [],
        modelAnswer: eq.modelAnswer ?? '',
      };
    });

    this.questions.set(converted);
    this.questionSource.set('manual');
  }

  // ═══════════════════════════════════════════════════════
  // Submit
  // ═══════════════════════════════════════════════════════
  onSubmit(): void {
    if (!this.title().trim()) {
      this.titleError.set(true);
      return;
    }

    // Prevent submit if still in file mode and extraction not done yet
    if (this.questionSource() === 'file' && this.extractionState() !== 'completed') return;

    this.titleError.set(false);
    this.submitting.set(true);

    const toUtcIso = (local: string): string => {
      if (!local) return '';
      return new Date(local).toISOString();
    };

    const payload: QuizCreatePayload = {
      title: this.title().trim(),
      description: this.description().trim(),
      scope:
        this.scope() === 'ComprehensiveExam' ? QuizScope.ComprehensiveExam : QuizScope.LessonQuiz,
      lessonId: this.scope() === 'LessonQuiz' ? this.lessonId() : null,
      academicYearId: this.scope() === 'ComprehensiveExam' ? this.academicYearId() : null,
      durationMinutes: this.durationMinutes(),
      availableFrom: this.scope() === 'ComprehensiveExam' ? toUtcIso(this.availableFrom()) : null,

      dueDate: this.scope() === 'ComprehensiveExam' ? toUtcIso(this.dueDate()) : null,
      questions: this.questions().map(({ id, ...rest }) => rest),
    };

    this.created.emit(payload);
    this.submitting.set(false);
  }
}
// ═══════════════════════════════════════════════════════
// Internal Types for AI Extraction
// ═══════════════════════════════════════════════════════
interface ExtractedQuestion {
  text: string;
  type: QuestionType;
  options: string[];
  correctIndex: number | null;
  correctBool: boolean | null;
  modelAnswer: string;
  score: number;
}
