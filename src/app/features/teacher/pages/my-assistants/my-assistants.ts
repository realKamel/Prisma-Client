import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  bootstrapCheckLg,
  bootstrapExclamationCircle,
  bootstrapExclamationTriangle,
  bootstrapEye,
  bootstrapEyeSlash,
  bootstrapInbox,
  bootstrapPencilSquare,
  bootstrapPeople,
  bootstrapPersonPlus,
  bootstrapPlusLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';

import { AppValidators } from '../../../../shared/validators/phone-number-validator';
import { applyServerErrors, serverErrorOf } from '../../../../shared/validators/server-errors';
import {
  CreateAssistantCommand,
  CreateOrUpdateAssistantCommandResponse,
  PolicyEnum,
  UpdateAssistantCommand,
} from './assistants.model';
import { ASSISTANT_PERMISSIONS, AssistantCardComponent } from './components/assistant-card/assistant-card';
import { AssistantsStore } from './stores/my-assistants.store';

const K = 'TEACHER.ASSISTANTS';
const ERR = `${K}.ERRORS`;
const VISIBLE_POLICIES: PolicyEnum[] = ASSISTANT_PERMISSIONS.map((p) => p.key);

@Component({
  selector: 'app-my-assistants',
  imports: [
    ReactiveFormsModule,
    NgmMotionDirective,
    CdkTrapFocus,
    AssistantCardComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './my-assistants.html',
  styleUrl: './my-assistants.css',
  viewProviders: [
    provideIcons({
      bootstrapCheckLg,
      bootstrapExclamationCircle,
      bootstrapExclamationTriangle,
      bootstrapEye,
      bootstrapEyeSlash,
      bootstrapInbox,
      bootstrapPencilSquare,
      bootstrapPeople,
      bootstrapPersonPlus,
      bootstrapPlusLg,
    }),
  ],
})
export class MyAssistantsPageComponent implements OnInit {
  protected readonly store = inject(AssistantsStore);
  private readonly fb = inject(FormBuilder);
  private readonly translate = inject(TranslateService);

  protected readonly assistants = this.store.assistants;
  protected readonly isLoading = this.store.isLoading;
  protected readonly loadError = this.store.error;
  protected readonly isSubmitting = this.store.isSubmitting;
  protected readonly isUpdating = this.store.isUpdating;
  protected readonly updatingAssistantId = this.store.updatingAssistantId;
  protected readonly updatingPolicy = this.store.updatingPolicy;

  protected readonly permissions = ASSISTANT_PERMISSIONS;
  protected readonly skeletonCards = [1, 2];
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected readonly formOpen = signal(false);
  protected readonly editTarget = signal<CreateOrUpdateAssistantCommandResponse | null>(null);
  protected readonly pendingDelete = signal<CreateOrUpdateAssistantCommandResponse | null>(null);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  /** General error shown when the API returned errors with no matching field. */
  protected readonly formError = signal<string | null>(null);

  protected readonly form: FormGroup = this.fb.group(
    {
      firstName: ['', [Validators.required, AppValidators.nameValidator]],
      secondName: ['', [AppValidators.nameValidator]],
      phone: ['', [AppValidators.e164PhoneNumber]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, AppValidators.optionalPasswordValidator]],
      confirmPassword: ['', [Validators.required]],
      permissions: this.fb.group(
        Object.fromEntries(ASSISTANT_PERMISSIONS.map((p) => [p.key, [false]])),
      ),
    },
    { validators: [AppValidators.passwordMatchValidator] },
  );

  public ngOnInit() {
    void this.store.loadAssistants();
  }

  protected retry() {
    void this.store.loadAssistants();
  }

  // ── Form open / close ──────────────────────────────────────────────────────

  protected openAdd() {
    this.applyMode(false);
    this.resetForm();
    this.editTarget.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(assistant: CreateOrUpdateAssistantCommandResponse) {
    this.applyMode(true);
    this.resetForm(assistant);
    this.editTarget.set(assistant);
    this.formOpen.set(true);
  }

  protected closeForm() {
    if (this.isSubmitting()) return;
    this.dismissForm();
  }

  private dismissForm() {
    this.formOpen.set(false);
    this.editTarget.set(null);
  }

  // Password is required when adding, optional when editing.
  private applyMode(isEdit: boolean) {
    const pw = this.form.get('password')!;
    const cpw = this.form.get('confirmPassword')!;
    pw.setValidators(
      isEdit
        ? [AppValidators.optionalPasswordValidator]
        : [Validators.required, AppValidators.optionalPasswordValidator],
    );
    cpw.setValidators(isEdit ? [] : [Validators.required]);
    pw.updateValueAndValidity({ emitEvent: false });
    cpw.updateValueAndValidity({ emitEvent: false });
  }

  private resetForm(assistant?: CreateOrUpdateAssistantCommandResponse) {
    const policies = new Set<string>(assistant?.policies ?? []);
    this.form.reset({
      firstName: assistant?.firstName ?? '',
      secondName: assistant?.secondName ?? '',
      phone: assistant?.phoneNumber ?? '',
      email: assistant?.email ?? '',
      password: '',
      confirmPassword: '',
      permissions: Object.fromEntries(ASSISTANT_PERMISSIONS.map((p) => [p.key, policies.has(p.key)])),
    });
    this.submitted.set(false);
    this.formError.set(null);
    this.showPassword.set(false);
    this.showConfirmPassword.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    if (this.pendingDelete()) this.closeDelete();
    else if (this.formOpen()) this.closeForm();
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  protected async submit() {
    if (this.isSubmitting()) return;
    this.submitted.set(true);

    if (this.form.invalid || this.confirmMissing()) {
      this.form.markAllAsTouched();
      toast.error(this.translate.instant(`${K}.TOAST.FIX_ERRORS`));
      return;
    }

    const v = this.form.getRawValue();
    const checked = ASSISTANT_PERMISSIONS.filter((p) => v.permissions[p.key]).map((p) => p.key);
    const base = {
      firstName: (v.firstName ?? '').trim(),
      secondName: (v.secondName ?? '').trim(),
      email: (v.email ?? '').trim(),
      phoneNumber: v.phone,
    };

    const target = this.editTarget();
    let ok: boolean;

    if (target) {
      // Policies the form doesn't show are kept as they are, so editing never revokes them.
      const hidden = ((target.policies ?? []) as PolicyEnum[]).filter(
        (p) => !VISIBLE_POLICIES.includes(p),
      );
      const command: UpdateAssistantCommand = {
        ...base,
        password: v.password?.trim() ? v.password : undefined,
        policies: [...checked, ...hidden],
      };
      ok = await this.store.updateAssistant(target.id, command);
    } else {
      const command: CreateAssistantCommand = { ...base, password: v.password, policies: checked };
      ok = await this.store.addAssistant(command);
    }

    if (ok) {
      this.dismissForm();
      toast.success(this.translate.instant(target ? `${K}.TOAST.UPDATED` : `${K}.TOAST.ADDED`));
    } else {
      this.applyServerErrors();
      toast.error(this.translate.instant(`${K}.TOAST.SAVE_FAILED`));
    }
  }

  /**
   * Maps the API's ProblemDetails field errors onto the form controls so they render
   * inline under each field. Errors with no matching control become a general banner.
   */
  private applyServerErrors() {
    const problem = this.store.lastProblem();
    const unmapped = applyServerErrors(this.form, problem);
    if (unmapped.length) {
      this.formError.set(problem?.detail ?? problem?.title ?? null);
    } else if (!problem) {
      // No field errors and no ProblemDetails: a network or unexpected failure.
      this.formError.set(this.store.error() || this.translate.instant(`${K}.TOAST.SAVE_FAILED`));
    } else {
      this.formError.set(null);
    }
  }

  // ── Permissions toggle ─────────────────────────────────────────────────────

  protected async togglePermission(id: string, key: PolicyEnum) {
    const assistant = this.assistants().find((a) => a.id === id);
    if (!assistant) return;

    const current = new Set<string>(assistant.policies ?? []);
    if (current.has(key)) current.delete(key);
    else current.add(key);

    const ok: unknown = await this.store.updatePolicies(id, [...current] as PolicyEnum[], key);
    if (ok === false) toast.error(this.translate.instant(`${K}.TOAST.PERMISSIONS_FAILED`));
    else toast.success(this.translate.instant(`${K}.TOAST.PERMISSIONS_UPDATED`));
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  protected requestDelete(assistant: CreateOrUpdateAssistantCommandResponse) {
    this.pendingDelete.set(assistant);
  }

  protected closeDelete() {
    if (this.isSubmitting()) return;
    this.pendingDelete.set(null);
  }

  protected async confirmDelete() {
    const target = this.pendingDelete();
    if (!target || this.isSubmitting()) return;

    const ok = await this.store.deleteAssistant(target.id);
    if (ok) {
      this.pendingDelete.set(null);
      toast.success(this.translate.instant(`${K}.TOAST.DELETED`));
    } else {
      toast.error(this.translate.instant(`${K}.TOAST.DELETE_FAILED`));
    }
  }

  protected displayName(a: CreateOrUpdateAssistantCommandResponse | null): string {
    return `${a?.firstName ?? ''} ${a?.secondName ?? ''}`.trim();
  }

  // ── Error display ──────────────────────────────────────────────────────────

  protected errorOf(name: string): string | null {
    const ctrl = this.form.get(name);
    if (!ctrl) return null;

    const server = serverErrorOf(ctrl);
    if (server) return server;

    if (!(ctrl.touched || this.submitted())) return null;
    const key = this.clientErrorKey(name, ctrl);
    return key ? this.translate.instant(key) : null;
  }

  protected borderClass(name: string): string {
    const ctrl = this.form.get(name);
    if (!ctrl || !(ctrl.touched || this.submitted())) return 'border-border';
    if (this.errorOf(name)) return 'border-coral';
    return ctrl.value ? 'border-mint' : 'border-border';
  }

  private confirmMissing(): boolean {
    const v = this.form.getRawValue();
    return !!v.password?.trim() && !v.confirmPassword;
  }

  private clientErrorKey(name: string, ctrl: AbstractControl): string | null {
    const errors = ctrl.errors;
    switch (name) {
      case 'firstName':
      case 'secondName':
        if (errors?.['required']) return `${ERR}.NAME_REQUIRED`;
        return ctrl.invalid ? `${ERR}.NAME_INVALID` : null;
      case 'phone':
        return ctrl.invalid ? `${ERR}.PHONE` : null;
      case 'email':
        if (errors?.['required']) return `${ERR}.EMAIL_REQUIRED`;
        return ctrl.invalid ? `${ERR}.EMAIL_INVALID` : null;
      case 'password':
        if (errors?.['required']) return `${ERR}.PASSWORD_REQUIRED`;
        return ctrl.invalid ? `${ERR}.PASSWORD_WEAK` : null;
      case 'confirmPassword': {
        const pw = this.form.get('password')?.value ?? '';
        const cpw = ctrl.value ?? '';
        if (!cpw) return pw || !this.editTarget() ? `${ERR}.CONFIRM_REQUIRED` : null;
        return this.form.errors?.['passwordMismatch'] ? `${ERR}.MISMATCH` : null;
      }
      default:
        return null;
    }
  }
}