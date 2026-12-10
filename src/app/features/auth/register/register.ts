import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRight,
  lucideCheck,
  lucideEye,
  lucideEyeOff,
  lucideGraduationCap,
  lucideLock,
  lucideMail,
  lucideRocket,
  lucideSmartphone,
  lucideUser,
  lucideUsers,
} from '@ng-icons/lucide';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective, type TargetAndTransition } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { map, merge } from 'rxjs';
import { StudentRegister } from '../../../core/models/auth/student-register';
import { AuthService } from '../../../core/services/auth/auth';
import {
  loginCardEntrance,
  loginCardEntranceTransition,
  loginCardInitial,
} from '../../../shared/animations/login.animations';
import {
  invalidFieldRest,
  invalidFieldShake,
  invalidFieldTransition,
} from '../../../shared/animations/motion.animations';
import { IProblemDetails } from '../../../shared/models/problem-details';
import {
  AppValidators,
  isNameWord,
  nameWords,
  splitFullName,
  toE164,
} from '../../../shared/validators/phone-number-validator';

// ── Wizard layout ─────────────────────────────────────────────────────────────
const STEP_GRADE = 0;
const STEP_PHONES = 2;
const STEP_ACCOUNT = 3;
const STEP_VERIFY = 4;
const STEP_SUCCESS = 5;

/** Which form controls each step owns. Verify and success own none. */
const STEP_FIELDS: readonly (readonly string[])[] = [
  ['grade'],
  ['fullName'],
  ['mobile', 'parentMobile'],
  ['email', 'password', 'confirmPassword'],
];

/** API validation keys (lower-cased) → form control, so a server error can send the student back to the right step. */
const SERVER_FIELD_MAP: Record<string, string> = {
  // The four name parts all live in the one full-name box now.
  firstname: 'fullName',
  secondname: 'fullName',
  thirdname: 'fullName',
  lastname: 'fullName',
  phonenumber: 'mobile',
  mobile: 'mobile',
  parentphonenumber: 'parentMobile',
  parentmobile: 'parentMobile',
  email: 'email',
  emailaddress: 'email',
  password: 'password',
  confirmpassword: 'confirmPassword',
  academicyear: 'grade',
  grade: 'grade',
};

const CODE_LENGTH = 6;

// ── Draft: keeps progress when the browser reloads the page (e.g. after switching apps for the code) ──
const DRAFT_KEY = 'register-wizard-draft';
const DRAFT_MAX_AGE_MS = 30 * 60 * 1000;

/** Only these are kept. Passwords and the code are never stored anywhere. */
const DRAFT_FIELDS = ['grade', 'fullName', 'mobile', 'parentMobile', 'email'] as const;

interface WizardDraft {
  savedAt: number;
  step: number;
  values: Partial<Record<(typeof DRAFT_FIELDS)[number], string>>;
  /** Present once the code has been sent: all the code step needs. */
  verify?: { email: string; resendAt: number };
}
const DEFAULT_RESEND_SECONDS = 60;
const SUCCESS_REDIRECT_MS = 3800;

interface GradeOption {
  value: string;
  key: string;
}

interface GradeStage {
  labelKey: string;
  accent: string;
  items: GradeOption[];
}

interface FieldMessage {
  raw?: string;
  key?: string;
}

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterModule,
    NgIcon,
    NgTemplateOutlet,
    TranslatePipe,
    NgmMotionDirective,
  ],
  templateUrl: './register.html',
  styleUrls: ['./register.css'],
  viewProviders: [
    provideIcons({
      lucideArrowRight,
      lucideCheck,
      lucideEye,
      lucideEyeOff,
      lucideGraduationCap,
      lucideLock,
      lucideMail,
      lucideRocket,
      lucideSmartphone,
      lucideUser,
      lucideUsers,
    }),
  ],
})
export class RegisterComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  // ── Form (same controls and validators as the one-page form) ────────────────
  protected readonly registerForm: FormGroup = this.fb.group(
    {
      fullName: ['', [Validators.required, AppValidators.fullName]],
      mobile: ['', [Validators.required, AppValidators.egyptianPhoneNumber]],
      email: [
        '',
        [Validators.required, Validators.maxLength(254), AppValidators.gmailValidator],
      ],
      password: ['', [Validators.required, AppValidators.passwordValidator]],
      confirmPassword: ['', [Validators.required]],
      grade: ['', Validators.required],
      parentMobile: ['', [Validators.required, AppValidators.egyptianPhoneNumber]],
    },
    {
      validators: [
        AppValidators.passwordMatchValidator,
        AppValidators.phoneNumbersNotEqualValidator,
      ],
    },
  );

  /** Bumps on every value/status change so computed() can depend on the form. */
  private readonly tick = toSignal(
    merge(this.registerForm.valueChanges, this.registerForm.statusChanges).pipe(map(() => ({}))),
    { initialValue: {} },
  );

  // ── Wizard state ────────────────────────────────────────────────────────────
  protected readonly step = signal(STEP_GRADE);
  protected readonly direction = signal<1 | -1>(1);
  /** True after the student pressed "next" on an invalid step, so untouched fields show their errors. */
  protected readonly attempted = signal(false);
  protected readonly loading = signal(false);
  protected readonly generalError = signal('');
  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly serverMsg = signal<Record<string, string>>({});

  private readonly blurredControls = signal<Record<string, boolean>>({});
  private readonly shakeRequests = signal<Record<string, number>>({});

  // ── Verify state ────────────────────────────────────────────────────────────
  protected readonly digits = signal<string[]>(Array(CODE_LENGTH).fill(''));
  protected readonly codeStatus = signal<'idle' | 'checking' | 'error' | 'ok'>('idle');
  protected readonly codeError = signal('');
  protected readonly lastEmail = signal('');
  protected readonly resending = signal(false);
  protected readonly codeBoxes = viewChildren<ElementRef<HTMLInputElement>>('codeBox');

  private readonly now = signal(Date.now());
  private readonly resendAt = signal(0);
  protected readonly resendIn = computed(() =>
    Math.max(0, Math.ceil((this.resendAt() - this.now()) / 1000)),
  );
  private ticker: ReturnType<typeof setInterval> | null = null;
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;
  /** Payload of the last successful register call, so going back and forth doesn't send a second code. */
  private lastRegisteredSig = '';

  // ── Static view data ────────────────────────────────────────────────────────
  protected readonly stages: GradeStage[] = [
    {
      labelKey: 'AUTH.GRADE_STAGE_PREP',
      accent: 'text-star',
      items: [
        { value: '1', key: 'AUTH.GRADE_PREP_1' },
        { value: '2', key: 'AUTH.GRADE_PREP_2' },
        { value: '3', key: 'AUTH.GRADE_PREP_3' },
      ],
    },
    {
      labelKey: 'AUTH.GRADE_STAGE_SECONDARY',
      accent: 'text-mint',
      items: [
        { value: '4', key: 'AUTH.GRADE_SEC_1' },
        { value: '5', key: 'AUTH.GRADE_SEC_2' },
        { value: '6', key: 'AUTH.GRADE_SEC_3' },
      ],
    },
  ];
  private readonly allGrades = this.stages.flatMap((s) => s.items);

  protected readonly cardInitial = loginCardInitial;
  protected readonly cardEntrance = loginCardEntrance;
  protected readonly cardEntranceOptions = loginCardEntranceTransition;
  protected readonly invalidFieldTransition = invalidFieldTransition;

  protected readonly inputBase =
    'bg-surface-subtle border-border text-ink placeholder-muted focus:border-border-focus h-12 w-full rounded-xl lg:h-14 border-2 px-4 pe-11 text-base font-semibold transition-all focus:shadow-[0_0_0_4px_rgba(var(--color-primary-rgb),0.10)] focus:outline-none';
  protected readonly labelCls = 'text-ink-subtle mb-2 block text-xs font-bold';

  /** The steps listed in the desktop side panel, in order. */
  protected readonly stepLabels = [
    'AUTH.GRADE',
    'AUTH.FULL_NAME',
    'AUTH.WIZARD.PHONES_TITLE',
    'AUTH.WIZARD.ACCOUNT_TITLE',
    'AUTH.WIZARD.VERIFY_TITLE',
  ] as const;
  protected readonly stepIcons = [
    'lucideGraduationCap',
    'lucideUser',
    'lucideSmartphone',
    'lucideLock',
    'lucideMail',
  ] as const;

  protected stepDotClass(i: number): string {
    if (this.step() > i) return 'bg-primary border-primary text-white';
    if (this.step() === i) return 'border-border-focus text-primary-light';
    return 'border-border text-muted';
  }

  private readonly nameSlotLabels = [
    'AUTH.FIRST_NAME',
    'AUTH.SECOND_NAME',
    'AUTH.THIRD_NAME',
    'AUTH.FAMILY_NAME',
  ] as const;

  /** The four parts as the API will get them, filling in while the student types. */
  protected readonly nameSlots = computed(() => {
    this.tick();
    const words = nameWords(this.registerForm.get('fullName')?.value);
    const texts = [words[0], words[1], words[2], words.slice(3).join(' ')];

    return this.nameSlotLabels.map((labelKey, i) => {
      const text = texts[i] ?? '';
      const ok = !!text && text.split(' ').every(isNameWord) && text.length <= 20;
      return { labelKey, text, ok };
    });
  });

  private static readonly PASSWORD_ERROR_KEYS: readonly (readonly [string, string])[] = [
    ['required', 'VALIDATION.PASSWORD_REQUIRED'],
    ['minlength', 'VALIDATION.PASSWORD_MIN_LENGTH'],
    ['maxlength', 'VALIDATION.PASSWORD_MAX_LENGTH'],
    ['hasSpaces', 'VALIDATION.PASSWORD_NO_SPACES'],
    ['missingUppercase', 'VALIDATION.PASSWORD_UPPERCASE'],
    ['missingLowercase', 'VALIDATION.PASSWORD_LOWERCASE'],
    ['missingDigit', 'VALIDATION.PASSWORD_DIGIT'],
    ['missingSpecial', 'VALIDATION.PASSWORD_SPECIAL'],
  ];

  // ── Derived state ───────────────────────────────────────────────────────────
  protected readonly selectedGrade = computed(() => {
    this.tick();
    const value = this.registerForm.get('grade')?.value;
    return this.allGrades.find((g) => g.value === value) ?? null;
  });

  /** The first name, as soon as it is typed and followed by a space. Drives the "hi" greeting. */
  protected readonly greetingName = computed(() => {
    this.tick();
    const raw = String(this.registerForm.get('fullName')?.value ?? '');
    const first = /^\s*(\S+)\s/.exec(raw)?.[1];
    return first && isNameWord(first) ? first : '';
  });

  protected readonly strength = computed(() => {
    this.tick();
    const pw: string = this.registerForm.get('password')?.value ?? '';
    return pw ? this.getPasswordStrength(pw) : null;
  });

  protected readonly strengthPct = computed(
    () => ({ weak: 33, medium: 66, strong: 100 })[this.strength() ?? 'weak'],
  );

  protected readonly stepValid = computed(() => {
    this.tick();
    this.serverMsg();
    return this.isStepValid(this.step());
  });

  protected readonly busy = computed(() => this.loading() || this.codeStatus() === 'checking');

  protected readonly ctaReady = computed(() => {
    if (this.step() === STEP_VERIFY) return this.digits().every(Boolean);
    if (this.step() === STEP_SUCCESS) return true;
    return this.stepValid();
  });

  protected readonly ctaKey = computed(() => {
    switch (this.step()) {
      case STEP_ACCOUNT:
        return 'AUTH.WIZARD.CREATE_ACCOUNT';
      case STEP_VERIFY:
        return 'AUTH.WIZARD.VERIFY';
      case STEP_SUCCESS:
        return 'AUTH.LOGIN_NOW';
      default:
        return 'AUTH.WIZARD.NEXT';
    }
  });

  constructor() {
    this.restoreDraft();

    // Save on every change. Runs after the restore above, so it never overwrites it with an empty form.
    effect(() => {
      this.tick();
      this.step();
      this.lastEmail();
      this.resendAt();
      untracked(() => this.saveDraft());
    });
  }

  // ── Draft (sessionStorage) ──────────────────────────────────────────────────
  // The server already holds the sign-up while the student waits for the code, so the code step only
  // needs the email and the resend time. The other answers are kept so "change email" still works.
  private restoreDraft(): void {
    const draft = this.readDraft();
    if (!draft) return;

    this.registerForm.patchValue(draft.values);

    if (draft.step === STEP_VERIFY && draft.verify) {
      this.lastEmail.set(draft.verify.email);
      this.resendAt.set(draft.verify.resendAt);
      this.now.set(Date.now());
      this.startTicker();
      this.step.set(STEP_VERIFY);
      this.focusSoon();
    } else if (draft.step > STEP_GRADE && draft.step < STEP_VERIFY) {
      this.step.set(draft.step);
    }
  }

  private readDraft(): WizardDraft | null {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw) as WizardDraft;
      return Date.now() - draft.savedAt < DRAFT_MAX_AGE_MS ? draft : null;
    } catch {
      return null;
    }
  }

  private saveDraft(): void {
    try {
      const step = this.step();
      if (step >= STEP_SUCCESS) {
        this.clearDraft();
        return;
      }

      const raw = this.registerForm.getRawValue();
      const values = Object.fromEntries(DRAFT_FIELDS.map((f) => [f, String(raw[f] ?? '')]));
      const draft: WizardDraft = {
        savedAt: Date.now(),
        step,
        values,
        verify:
          step === STEP_VERIFY
            ? { email: this.lastEmail(), resendAt: this.resendAt() }
            : undefined,
      };
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Storage unavailable (private mode, quota): the wizard simply works without a draft.
    }
  }

  private clearDraft(): void {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Storage unavailable: nothing to clear.
    }
  }

  public ngOnDestroy(): void {
    // Runs when the student leaves through the app (login link, back to the home page...), so the next
    // visit starts clean. A browser reload or discard does NOT run it, which is what keeps the draft then.
    this.clearDraft();

    if (this.ticker) clearInterval(this.ticker);
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
  }

  // ── Navigation ──────────────────────────────────────────────────────────────
  protected cta(): void {
    switch (this.step()) {
      case STEP_VERIFY:
        this.verify();
        break;
      case STEP_SUCCESS:
        this.navigateToLogin();
        break;
      default:
        this.next();
    }
  }

  protected onEnter(event: Event): void {
    const target = event.target as HTMLElement;
    if (target.tagName === 'BUTTON' || this.step() >= STEP_VERIFY) return;
    event.preventDefault();
    this.cta();
  }

  protected back(): void {
    if (this.step() > STEP_GRADE && this.step() < STEP_SUCCESS) this.goTo(this.step() - 1);
  }

  protected goTo(to: number): void {
    if (to === this.step()) return;
    this.direction.set(to > this.step() ? 1 : -1);
    this.attempted.set(false);
    this.generalError.set('');
    this.step.set(to);
    this.focusSoon();
  }

  private next(): void {
    if (this.busy() || this.step() >= STEP_VERIFY) return;

    if (!this.isStepValid(this.step())) {
      this.flagStep(this.step());
      return;
    }
    if (this.step() === STEP_ACCOUNT) {
      this.submitRegistration();
      return;
    }
    this.goTo(this.step() + 1);
  }

  private focusSoon(): void {
    setTimeout(() => {
      const el =
        this.step() === STEP_VERIFY
          ? this.codeBoxes()[0]?.nativeElement
          : this.host.nativeElement.querySelector<HTMLElement>('[data-autofocus]');
      el?.focus();
    }, 380);
  }

  // ── Step validity and messages ──────────────────────────────────────────────
  private isStepValid(step: number): boolean {
    const fields = STEP_FIELDS[step];
    if (!fields) return true;
    const form = this.registerForm;
    const server = this.serverMsg();

    if (!fields.every((f) => form.get(f)?.valid && !server[f])) return false;
    if (step === STEP_PHONES && form.errors?.['samePhoneNumbers']) return false;
    if (step === STEP_ACCOUNT && form.errors?.['passwordMismatch']) return false;
    return true;
  }

  /** Marks every control of the step as touched and shakes the invalid ones. */
  private flagStep(step: number): void {
    for (const name of STEP_FIELDS[step] ?? []) {
      const control = this.registerForm.get(name);
      control?.markAsTouched();
      control?.markAsDirty();
      this.blurredControls.update((b) => ({ ...b, [name]: true }));
      if (control?.invalid || this.serverMsg()[name]) {
        this.shakeRequests.update((r) => ({ ...r, [name]: (r[name] ?? 0) + 1 }));
      }
    }
    this.attempted.set(true);
  }

  protected msg(name: string): FieldMessage | null {
    const control = this.registerForm.get(name);
    if (!control || !(control.touched || this.attempted())) return null;

    const server = this.serverMsg()[name];
    if (server) return { raw: server };

    const key = this.errorKeyFor(name);
    return key ? { key } : null;
  }

  protected hasErr(name: string): boolean {
    return !!this.msg(name);
  }

  protected isOk(name: string): boolean {
    const control = this.registerForm.get(name);
    return !!control && (control.touched || this.attempted()) && control.valid && !this.msg(name);
  }

  private errorKeyFor(name: string): string | null {
    const form = this.registerForm;
    const errors = form.get(name)?.errors;

    switch (name) {
      case 'grade':
        return errors ? 'AUTH.GRADE_PLACEHOLDER' : null;
      case 'fullName':
        if (errors?.['invalidName']) return 'VALIDATION.NAME_LETTERS_ONLY';
        if (errors?.['namePartTooShort']) return 'VALIDATION.NAME_PART_MIN_LENGTH';
        if (errors?.['namePartTooLong']) return 'VALIDATION.NAME_PART_MAX_LENGTH';
        return errors ? 'VALIDATION.NAME_FOUR_PARTS' : null;
      case 'mobile':
        return errors ? 'VALIDATION.EGYPTIAN_MOBILE' : null;
      case 'parentMobile':
        if (errors) return 'VALIDATION.PARENT_WHATSAPP_INVALID';
        return form.errors?.['samePhoneNumbers'] ? 'VALIDATION.PHONE_SAME_AS_PARENT' : null;
      case 'email':
        if (errors?.['invalidGmail']) return 'VALIDATION.EMAIL_MUST_BE_GMAIL';
        if (errors?.['maxlength']) return 'VALIDATION.EMAIL_MAX_LENGTH';
        return errors ? 'VALIDATION.EMAIL_REQUIRED' : null;
      case 'password':
        return errors
          ? (RegisterComponent.PASSWORD_ERROR_KEYS.find(([k]) => errors[k])?.[1] ?? null)
          : null;
      case 'confirmPassword':
        if (errors?.['required']) return 'VALIDATION.PASSWORD_REQUIRED';
        return form.errors?.['passwordMismatch'] ? 'VALIDATION.PASSWORDS_MISMATCH' : null;
      default:
        return null;
    }
  }

  // ── Field helpers ───────────────────────────────────────────────────────────
  protected selectGrade(value: string): void {
    const control = this.registerForm.get('grade');
    control?.setValue(value);
    control?.markAsDirty();
    control?.markAsTouched();
    this.clearServer('grade');
  }

  protected onPhoneInput(event: Event, name: string): void {
    const input = event.target as HTMLInputElement;
    const control = this.registerForm.get(name);
    control?.setValue(this.onlyDigits(input.value));
    control?.markAsDirty();
    this.clearServer(name);
  }

  protected clearServer(name: string): void {
    if (!this.serverMsg()[name]) return;
    this.serverMsg.update(({ [name]: _removed, ...rest }) => rest);
  }

  protected markControlFocused(name: string): void {
    queueMicrotask(() => this.blurredControls.update((b) => ({ ...b, [name]: false })));
  }

  protected markControlBlurred(name: string): void {
    queueMicrotask(() => {
      this.blurredControls.update((b) => ({ ...b, [name]: true }));
      const control = this.registerForm.get(name);
      if (control?.dirty && control.invalid) {
        this.shakeRequests.update((r) => ({ ...r, [name]: (r[name] ?? 0) + 1 }));
      }
    });
  }

  protected fieldShake(name: string): TargetAndTransition {
    const control = this.registerForm.get(name);
    if (!control?.dirty || !control.invalid || !this.blurredControls()[name]) {
      return invalidFieldRest;
    }
    return { x: [...invalidFieldShake.x] };
  }

  /** Arabic-Indic digits (٠١٢…) are converted, everything else that isn't a digit is dropped. */
  private onlyDigits(value: string): string {
    return value
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[^0-9]/g, '');
  }

  // ── Register (end of step 4) ────────────────────────────────────────────────
  private buildPayload(): StudentRegister {
    // The one full-name box is chopped into the four parts the API has always received.
    const { fullName, ...v } = this.registerForm.getRawValue();
    return {
      ...v,
      ...splitFullName(fullName),
      email: String(v.email).trim().toLowerCase(),
      mobile: toE164(v.mobile) ?? v.mobile,
      parentMobile: toE164(v.parentMobile) ?? v.parentMobile,
    } as unknown as StudentRegister;
  }

  private submitRegistration(): void {
    const payload = this.buildPayload();
    const signature = JSON.stringify(payload);

    if (signature === this.lastRegisteredSig) {
      this.goTo(STEP_VERIFY);
      return;
    }

    this.loading.set(true);
    this.generalError.set('');

    this.authService.register(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.lastRegisteredSig = signature;
        this.lastEmail.set((payload as unknown as { email: string }).email);
        this.armResend((res as { resendAvailableAt?: string } | null)?.resendAvailableAt);
        this.goTo(STEP_VERIFY);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.handleRegisterError(err);
      },
    });
  }

  private handleRegisterError(err: HttpErrorResponse): void {
    if (this.applyServerFieldErrors(err)) return;

    if (err.status === 429) {
      this.generalError.set(this.translate.instant('AUTH.WIZARD.TOO_MANY'));
      return;
    }
    const problem = err.error as IProblemDetails | undefined;
    const fallback =
      problem?.detail ?? problem?.title ?? this.translate.instant('AUTH.REGISTER_FAILED');
    this.generalError.set(fallback);
    toast.error(fallback);
  }

  /**
   * Maps API field errors onto the form and sends the student to the step that owns the first one.
   * Used after register and after verify (the phone or email can be taken in between).
   * Returns false when the response had no field errors.
   */
  private applyServerFieldErrors(err: HttpErrorResponse): boolean {
    const problem = err.error as IProblemDetails | undefined;
    const messages: Record<string, string> = {};

    const entries = Object.entries((problem?.errors ?? {}) as Record<string, string[]>);
    for (const [key, list] of entries) {
      const control = SERVER_FIELD_MAP[key.toLowerCase()];
      const text = Array.isArray(list) ? list[0] : undefined;
      if (control && text && !messages[control]) messages[control] = text;
    }

    if (err.status === 409 && !messages['email']) {
      messages['email'] = this.translate.instant('AUTH.WIZARD.ACCOUNT_EXISTS');
    }

    const fields = Object.keys(messages);
    if (!fields.length) return false;

    this.serverMsg.set(messages);
    const target = STEP_FIELDS.findIndex((stepFields) => stepFields.some((f) => fields.includes(f)));
    if (target >= 0) {
      this.goTo(target);
      fields.forEach((f) => this.registerForm.get(f)?.markAsTouched());
      this.attempted.set(true);
    }
    return true;
  }

  // ── Email code ──────────────────────────────────────────────────────────────
  protected onDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const typed = this.onlyDigits(input.value);
    this.codeError.set('');

    // Several digits at once (autofill from SMS / keyboard suggestion).
    if (typed.length > 1 && !(this.digits()[index] && typed.length === 2)) {
      this.fillFrom(index, typed);
      return;
    }

    const digit = typed.slice(-1);
    this.setDigit(index, digit);
    input.value = digit;
    if (digit && index < CODE_LENGTH - 1) this.focusBox(index + 1);
    this.maybeVerify();
  }

  protected onDigitKeydown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.digits()[index] && index > 0) {
      event.preventDefault();
      this.setDigit(index - 1, '');
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  protected onDigitPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = this.onlyDigits(event.clipboardData?.getData('text') ?? '');
    if (text) this.fillFrom(0, text);
  }

  private setDigit(index: number, value: string): void {
    this.digits.update((all) => all.map((d, i) => (i === index ? value : d)));
  }

  private fillFrom(start: number, text: string): void {
    const chars = text.slice(0, CODE_LENGTH - start).split('');
    this.digits.update((all) =>
      all.map((d, i) => (i >= start && i < start + chars.length ? chars[i - start] : d)),
    );
    this.focusBox(Math.min(start + chars.length, CODE_LENGTH - 1));
    this.maybeVerify();
  }

  private focusBox(index: number): void {
    this.codeBoxes()[index]?.nativeElement.focus();
  }

  private maybeVerify(): void {
    if (this.digits().every(Boolean) && this.codeStatus() === 'idle') this.verify();
  }

  private verify(): void {
    const code = this.digits().join('');
    if (code.length !== CODE_LENGTH || this.codeStatus() === 'checking' || this.codeStatus() === 'ok') {
      return;
    }

    this.codeStatus.set('checking');
    this.codeError.set('');

    this.authService.verifyRegistration(this.lastEmail(), code).subscribe({
      next: () => {
        this.codeStatus.set('ok');
        // Let the boxes finish their green wave before the page changes.
        setTimeout(() => {
          this.goTo(STEP_SUCCESS);
          this.redirectTimer = setTimeout(() => this.navigateToLogin(), SUCCESS_REDIRECT_MS);
        }, 750);
      },
      error: (err: HttpErrorResponse) => {
        // The code was right but the phone or email got taken meanwhile: back to that step,
        // and the next "create account" re-registers (the server overwrites the pending row).
        if (this.applyServerFieldErrors(err)) {
          this.lastRegisteredSig = '';
          this.digits.set(Array(CODE_LENGTH).fill(''));
          this.codeStatus.set('idle');
          return;
        }

        this.codeStatus.set('error');
        this.codeError.set(err.status === 429 ? 'AUTH.WIZARD.TOO_MANY' : 'AUTH.WIZARD.CODE_INVALID');
        setTimeout(() => {
          this.digits.set(Array(CODE_LENGTH).fill(''));
          this.codeStatus.set('idle');
          this.focusBox(0);
        }, 650);
      },
    });
  }

  protected resend(): void {
    if (this.resendIn() > 0 || this.resending()) return;
    this.resending.set(true);

    this.authService.resendRegistrationCode(this.lastEmail()).subscribe({
      next: (res) => {
        this.resending.set(false);
        this.armResend((res as { resendAvailableAt?: string } | null)?.resendAvailableAt);
        toast.success(this.translate.instant('AUTH.WIZARD.CODE_SENT'));
      },
      error: (err: HttpErrorResponse) => {
        this.resending.set(false);
        const retryAfter = Number(err.headers?.get('Retry-After'));
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          this.resendAt.set(Date.now() + retryAfter * 1000);
          this.startTicker();
        }
        toast.error(this.translate.instant('AUTH.WIZARD.TOO_MANY'));
      },
    });
  }

  /** The server's timestamp wins, so a page refresh or a second tab can't dodge the cooldown. */
  private armResend(isoFromServer?: string): void {
    const at = isoFromServer ? Date.parse(isoFromServer) : NaN;
    this.resendAt.set(Number.isFinite(at) ? at : Date.now() + DEFAULT_RESEND_SECONDS * 1000);
    this.now.set(Date.now());
    this.startTicker();
  }

  private startTicker(): void {
    if (this.ticker) return;
    this.ticker = setInterval(() => this.now.set(Date.now()), 1000);
  }

  protected navigateToLogin(): void {
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
    void this.router.navigate(['/login']);
  }

  // ── Validators: everything lives in AppValidators ──────────────────────────
  protected getPasswordStrength(password: string): 'weak' | 'medium' | 'strong' {
    if (!password) return 'weak';
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[!@#$%^&*()\-_+=\[\]{};':"\\|,.<>/?]/.test(password)) score++;
    if (score <= 2) return 'weak';
    if (score <= 3) return 'medium';
    return 'strong';
  }
}