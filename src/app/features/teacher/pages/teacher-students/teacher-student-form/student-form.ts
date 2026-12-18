import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  bootstrapArrowRight,
  bootstrapCheckLg,
  bootstrapEnvelope,
  bootstrapExclamationCircle,
  bootstrapExclamationTriangle,
  bootstrapEye,
  bootstrapEyeSlash,
  bootstrapLock,
  bootstrapPhone,
  bootstrapShieldCheck,
  bootstrapWhatsapp,
} from '@ng-icons/bootstrap-icons';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Observable, Subscription, forkJoin, of } from 'rxjs';
import {
  SelectComponent,
  SelectOption,
} from '../../../../../shared/components/select/select';
import { IProblemDetails } from '../../../../../shared/models/problem-details';
import { AppValidators } from '../../../../../shared/validators/phone-number-validator';
import { applyServerErrors, serverErrorOf } from '../../../../../shared/validators/server-errors';
import { AcademicYear } from '../../../models/student.model';
import { TeacherStudentsService } from '../../../services/teacher-students.service';

const K = 'TEACHER.STUDENT_FORM';
const ERR = `${K}.ERRORS`;
const SPECIAL_CHAR = /[!@#$%^&*()\-_+=[\]{};'":\\|,.<>\/?]/;

const NAME_FIELDS = [
  { key: 'firstName', placeholder: `${K}.FIELDS.FIRST_NAME` },
  { key: 'secondName', placeholder: `${K}.FIELDS.SECOND_NAME` },
  { key: 'thirdName', placeholder: `${K}.FIELDS.THIRD_NAME` },
  { key: 'lastName', placeholder: `${K}.FIELDS.LAST_NAME` },
] as const;
const NAME_KEYS: string[] = NAME_FIELDS.map((f) => f.key);

const PASSWORD_ERRORS: [string, string][] = [
  ['required', `${ERR}.PASSWORD_REQUIRED`],
  ['minlength', `${ERR}.PASSWORD_MIN`],
  ['maxlength', `${ERR}.PASSWORD_MAX`],
  ['hasSpaces', `${ERR}.PASSWORD_SPACES`],
  ['missingUppercase', `${ERR}.PASSWORD_UPPER`],
  ['missingLowercase', `${ERR}.PASSWORD_LOWER`],
  ['missingDigit', `${ERR}.PASSWORD_DIGIT`],
  ['missingSpecial', `${ERR}.PASSWORD_SPECIAL`],
];

type StrengthLevel = 'weak' | 'medium' | 'strong';
const STRENGTH_META: Record<StrengthLevel, { key: string; ratio: number; bg: string; text: string }> = {
  weak: { key: 'WEAK', ratio: 1 / 3, bg: 'bg-coral', text: 'text-coral' },
  medium: { key: 'MEDIUM', ratio: 2 / 3, bg: 'bg-star', text: 'text-star' },
  strong: { key: 'STRONG', ratio: 1, bg: 'bg-mint', text: 'text-mint' },
};

@Component({
  selector: 'app-student-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgmMotionDirective,
    SelectComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './student-form.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRight,
      bootstrapCheckLg,
      bootstrapEnvelope,
      bootstrapExclamationCircle,
      bootstrapExclamationTriangle,
      bootstrapEye,
      bootstrapEyeSlash,
      bootstrapLock,
      bootstrapPhone,
      bootstrapShieldCheck,
      bootstrapWhatsapp,
    }),
  ],
})
export class StudentFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TeacherStudentsService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;

  // Bound from the route (/edit/:id) via withComponentInputBinding()
  public readonly id = input<string | null>(null);

  protected readonly isEditMode = computed(() => !!this.id());
  protected readonly gradeOptions = signal<AcademicYear[]>([]);
  protected readonly gradeSelectOptions = computed<SelectOption[]>(() =>
    this.gradeOptions().map((g) => ({ value: g.id, label: g.name })),
  );

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly showSuccess = signal(false);

  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly passwordValue = signal('');
  protected readonly strength = computed(() => {
    const pw = this.passwordValue();
    return pw ? STRENGTH_META[getPasswordStrength(pw)] : null;
  });

  protected readonly nameFields = NAME_FIELDS;
  protected readonly skeletonNames = [1, 2, 3, 4];
  protected readonly skeletonFields = [1, 2, 3, 4, 5, 6];

  protected readonly form: FormGroup;

  constructor() {
    const nameRules = [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(20),
      nameValidator,
    ];

    this.form = this.fb.group(
      {
        firstName: ['', nameRules],
        secondName: ['', nameRules],
        thirdName: ['', nameRules],
        lastName: ['', nameRules],
        mobile: ['', [Validators.required, AppValidators.egyptianPhoneNumber]],
        email: ['', [Validators.required, Validators.maxLength(254), AppValidators.gmailValidator]],
        password: ['', [Validators.required, passwordValidator]],
        confirmPassword: ['', [Validators.required]],
        grade: [null, Validators.required],
        parentMobile: ['', [Validators.required, AppValidators.egyptianPhoneNumber]],
      },
      { validators: [passwordMatchValidator, phoneNumbersNotEqualValidator] },
    );

    // Re-runs when the route param changes (same instance is reused between /add and /edit/:id)
    effect(() => {
      const id = this.id();
      untracked(() => this.init(id));
    });

    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
  }

  // ── Loading ────────────────────────────────────────────────────────────────

  protected retry() {
    this.init(this.id());
  }

  private init(id: string | null) {
    this.loadSub?.unsubscribe();
    this.applyMode(!!id);
    this.showSuccess.set(false);
    this.saving.set(false);
    this.failed.set(false);
    this.loading.set(true);

    this.loadSub = forkJoin({
      grades: this.service.getAcademicYears(),
      student: id ? this.service.getStudentForEdit(id) : of(null),
    }).subscribe({
      next: ({ grades, student }) => {
        this.gradeOptions.set(grades);
        if (student) {
          this.submitted.set(false);
          this.form.patchValue({
            firstName: student.firstName,
            secondName: student.secondName,
            thirdName: student.thirdName,
            lastName: student.lastName,
            mobile: student.mobile,
            email: student.email,
            grade: student.grade,
            parentMobile: student.parentMobile,
          });
        } else {
          this.resetForm();
        }
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  private applyMode(isEdit: boolean) {
    const pw = this.form.get('password')!;
    const cpw = this.form.get('confirmPassword')!;
    pw.setValidators(isEdit ? [optionalPasswordValidator] : [Validators.required, passwordValidator]);
    cpw.setValidators(isEdit ? [] : [Validators.required]);
    pw.updateValueAndValidity({ emitEvent: false });
    cpw.updateValueAndValidity({ emitEvent: false });
  }

  private resetForm() {
    this.form.reset();
    this.submitted.set(false);
    this.passwordValue.set('');
    this.showPassword.set(false);
    this.showConfirmPassword.set(false);
  }

  // ── Inputs ─────────────────────────────────────────────────────────────────

  protected onPhoneInput(event: Event, controlName: string) {
    const el = event.target as HTMLInputElement;
    const digits = el.value
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/\D/g, '')
      .slice(0, 11);
    if (digits !== el.value) this.form.get(controlName)?.setValue(digits);
  }

  protected onPasswordInput(event: Event) {
    this.passwordValue.set((event.target as HTMLInputElement).value);
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  protected onSubmit() {
    if (this.saving()) return;
    this.submitted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      toast.error(this.translate.instant(`${K}.TOAST.FIX_ERRORS`));
      return;
    }

    const v = this.form.getRawValue();
    const base = {
      firstName: v.firstName.trim(),
      secondName: v.secondName.trim(),
      thirdName: v.thirdName.trim(),
      lastName: v.lastName.trim(),
      mobile: v.mobile,
      email: v.email.trim(),
      grade: v.grade,
      parentMobile: v.parentMobile || '',
    };

    const id = this.id();
    const request$: Observable<unknown> = id
      ? this.service.updateStudent(id, { ...base, newPassword: v.password?.trim() || undefined })
      : this.service.addStudent({ ...base, password: v.password });

    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.showSuccess.set(true);
      },
      error: (err) => {
        this.saving.set(false);
        toast.error(
          this.validationFallback(err) ??
            this.translate.instant(id ? `${K}.TOAST.UPDATE_FAILED` : `${K}.TOAST.CREATE_FAILED`),
        );
      },
    });
  }

  /**
   * Maps ASP.NET ProblemDetails field errors onto the form controls and returns a
   * fallback message only for errors that had no matching control.
   */
  private validationFallback(err: unknown): string | null {
    const problem = (err as { error?: IProblemDetails })?.error;
    const unmapped = applyServerErrors(this.form, problem);
    if (!unmapped.length) return null;
    return problem?.detail ?? problem?.title ?? null;
  }

  protected addAnother() {
    this.resetForm();
    this.showSuccess.set(false);
  }

  // ── Error display ──────────────────────────────────────────────────────────

  /** Translated error for a single (non-name) field, or null. */
  protected errorOf(name: string): string | null {
    const ctrl = this.form.get(name);
    if (!ctrl || !(ctrl.touched || this.submitted())) return null;

    const server = serverErrorOf(ctrl);
    if (server) return server;

    const key = this.clientErrorKey(name, ctrl);
    return key ? this.translate.instant(key) : null;
  }

  /** One combined message for the four name fields. */
  protected nameError(): string | null {
    const ctrls = NAME_KEYS.map((k) => this.form.get(k)!);
    if (!this.submitted() && !ctrls.some((c) => c.touched)) return null;

    for (const c of ctrls) {
      const server = serverErrorOf(c);
      if (server) return server;
    }
    if (ctrls.some((c) => c.errors?.['invalidName'])) {
      return this.translate.instant(`${ERR}.NAME_INVALID`);
    }
    if (ctrls.some((c) => c.errors?.['maxlength'])) {
      return this.translate.instant(`${ERR}.NAME_MAX`);
    }
    if (ctrls.some((c) => c.errors?.['required'] || c.errors?.['minlength'])) {
      return this.translate.instant(`${ERR}.NAME_REQUIRED`);
    }
    return null;
  }

  protected borderClass(name: string): string {
    const ctrl = this.form.get(name);
    if (!ctrl || !(ctrl.touched || this.submitted())) return 'border-border';
    const bad = NAME_KEYS.includes(name)
      ? ctrl.invalid || !!serverErrorOf(ctrl)
      : !!this.errorOf(name);
    return bad ? 'border-coral' : 'border-mint';
  }

  private clientErrorKey(name: string, ctrl: AbstractControl): string | null {
    switch (name) {
      case 'mobile':
        return ctrl.invalid ? `${ERR}.MOBILE` : null;
      case 'parentMobile':
        if (ctrl.invalid) return `${ERR}.PARENT_MOBILE`;
        return this.form.errors?.['samePhoneNumbers'] ? `${ERR}.SAME_PHONES` : null;
      case 'email':
        if (ctrl.errors?.['required']) return `${ERR}.EMAIL_REQUIRED`;
        if (ctrl.errors?.['maxlength']) return `${ERR}.EMAIL_MAX`;
        return ctrl.invalid ? `${ERR}.EMAIL_GMAIL` : null;
      case 'grade':
        return ctrl.invalid ? `${ERR}.GRADE_REQUIRED` : null;
      case 'password': {
        const errors = ctrl.errors;
        if (!errors) return null;
        return PASSWORD_ERRORS.find(([k]) => errors[k])?.[1] ?? null;
      }
      case 'confirmPassword': {
        const pw = this.form.get('password')?.value ?? '';
        const cpw = ctrl.value ?? '';
        if (!cpw) return pw || !this.isEditMode() ? `${ERR}.CONFIRM_REQUIRED` : null;
        return this.form.errors?.['passwordMismatch'] ? `${ERR}.MISMATCH` : null;
      }
      default:
        return null;
    }
  }
}

// ── Pure validators / helpers ────────────────────────────────────────────────

function getPasswordStrength(password: string): StrengthLevel {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (SPECIAL_CHAR.test(password)) score++;

  if (score <= 2) return 'weak';
  if (score <= 3) return 'medium';
  return 'strong';
}

function nameValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) return null;
  return /^[\u0600-\u06FFa-zA-Z\s'\-.]+$/.test(value) ? null : { invalidName: true };
}

function passwordValidator(control: AbstractControl): ValidationErrors | null {
  const value: string = control.value;
  if (!value) return null;
  const errors: ValidationErrors = {};
  if (value.length < 8) errors['minlength'] = true;
  if (value.length > 128) errors['maxlength'] = true;
  if (!/[A-Z]/.test(value)) errors['missingUppercase'] = true;
  if (!/[a-z]/.test(value)) errors['missingLowercase'] = true;
  if (!/\d/.test(value)) errors['missingDigit'] = true;
  if (!SPECIAL_CHAR.test(value)) errors['missingSpecial'] = true;
  if (value.includes(' ')) errors['hasSpaces'] = true;
  return Object.keys(errors).length ? errors : null;
}

function optionalPasswordValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value?.trim()) return null;
  return passwordValidator(control);
}

// An entered password needs a matching confirmation, in both create and edit mode.
function passwordMatchValidator(form: AbstractControl): ValidationErrors | null {
  const pw = form.get('password')?.value ?? '';
  const cpw = form.get('confirmPassword')?.value ?? '';
  if (!pw && !cpw) return null;
  return pw !== cpw ? { passwordMismatch: true } : null;
}

function phoneNumbersNotEqualValidator(form: AbstractControl): ValidationErrors | null {
  const m = form.get('mobile')?.value;
  const p = form.get('parentMobile')?.value;
  return m && p && m === p ? { samePhoneNumbers: true } : null;
}