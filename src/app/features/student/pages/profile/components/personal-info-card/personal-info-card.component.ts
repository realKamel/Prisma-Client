import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  bootstrapArrowRepeat,
  bootstrapChevronDown,
  bootstrapEnvelope,
  bootstrapExclamationTriangle,
  bootstrapMortarboard,
  bootstrapPencilSquare,
  bootstrapPerson,
  bootstrapTelephone,
  bootstrapWhatsapp,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { GradeOption, StudentProfile } from '../../../../models/student-profile.model';
import { isEgyptianMobile, isValidEmail } from '../../profile-validators';
import { ProfileService } from '../../services/profile.service';

interface InfoFormState {
  firstName: boolean;
  secondName: boolean;
  thirdName: boolean;
  lastName: boolean;
  mobile: boolean;
  email: boolean;
  grade: boolean;
  parentMobile: boolean;
}

type FieldKey = keyof InfoFormState;

interface FieldConfig {
  key: FieldKey;
  id: string;
  icon: string;
  kind: 'input' | 'select';
  type?: 'text' | 'tel' | 'email';
  autocomplete?: string;
  ltr?: boolean;
  align?: 'start' | 'end';
  fullWidth?: boolean;
  labelKey: string;
  errorKey: string;
}

interface InfoRow {
  icon: string;
  labelKey: string;
  value: string;
  ltr?: boolean;
}

const EMPTY_STATE: InfoFormState = {
  firstName: false,
  secondName: false,
  thirdName: false,
  lastName: false,
  mobile: false,
  email: false,
  grade: false,
  parentMobile: false,
};

const FIELD_KEYS = Object.keys(EMPTY_STATE) as FieldKey[];
const P = 'STUDENT.PROFILE.INFO.FIELDS';

@Component({
  selector: 'app-personal-info-card',
  imports: [FormsModule, NgIcon, TranslatePipe, NgmMotionDirective],
  templateUrl: './personal-info-card.component.html',
  viewProviders: [
    provideIcons({
      bootstrapPencilSquare,
      bootstrapPerson,
      bootstrapTelephone,
      bootstrapEnvelope,
      bootstrapMortarboard,
      bootstrapWhatsapp,
      bootstrapExclamationTriangle,
      bootstrapChevronDown,
      bootstrapArrowRepeat,
    }),
  ],
})
export class PersonalInfoCardComponent {
  readonly profile = input.required<StudentProfile>();
  readonly gradeOptions = input.required<GradeOption[]>();
  readonly profileUpdated = output<StudentProfile>();

  private readonly profileService = inject(ProfileService);
  private readonly translate = inject(TranslateService);

  protected readonly isEditing = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly errors = signal<InfoFormState>({ ...EMPTY_STATE });
  protected readonly touched = signal<InfoFormState>({ ...EMPTY_STATE });

  protected form: StudentProfile = {
    firstName: '',
    secondName: '',
    thirdName: '',
    lastName: '',
    mobile: '',
    email: '',
    grade: 0,
    parentMobile: '',
  };

  /** Full display name built from the four name parts. */
  protected readonly fullName = computed(() => {
    const p = this.profile();
    return [p?.firstName, p?.secondName, p?.thirdName, p?.lastName]
      .filter((part) => !!part && part.trim().length > 0)
      .join(' ');
  });

  protected readonly initials = computed(() => {
    const first = this.profile()?.firstName?.trim()?.[0] ?? '';
    const last = this.profile()?.lastName?.trim()?.[0] ?? '';
    return first + ' ' + last;
  });

  protected readonly grade = computed(
    () => this.gradeOptions().find((g) => g.id === this.profile().grade)?.name ?? '',
  );

  protected readonly rows = computed<InfoRow[]>(() => {
    const p = this.profile();
    return [
      { icon: 'bootstrapPerson', labelKey: `${P}.FULL_NAME.LABEL`, value: this.fullName() },
      {
        icon: 'bootstrapTelephone',
        labelKey: `${P}.MOBILE.LABEL`,
        value: `+2${p.mobile}`,
        ltr: true,
      },
      { icon: 'bootstrapEnvelope', labelKey: `${P}.EMAIL.LABEL`, value: p.email, ltr: true },
      { icon: 'bootstrapMortarboard', labelKey: `${P}.GRADE.LABEL`, value: this.grade() },
      {
        icon: 'bootstrapWhatsapp',
        labelKey: `${P}.PARENT_MOBILE.LABEL`,
        value: `+2${p.parentMobile}`,
        ltr: true,
      },
    ];
  });

  protected readonly fields: FieldConfig[] = [
    {
      key: 'firstName',
      id: 'edit-firstName',
      icon: 'bootstrapPerson',
      kind: 'input',
      type: 'text',
      autocomplete: 'given-name',
      labelKey: `${P}.FIRST_NAME.LABEL`,
      errorKey: `${P}.FIRST_NAME.ERROR`,
    },
    {
      key: 'secondName',
      id: 'edit-secondName',
      icon: 'bootstrapPerson',
      kind: 'input',
      type: 'text',
      labelKey: `${P}.SECOND_NAME.LABEL`,
      errorKey: `${P}.SECOND_NAME.ERROR`,
    },
    {
      key: 'thirdName',
      id: 'edit-thirdName',
      icon: 'bootstrapPerson',
      kind: 'input',
      type: 'text',
      labelKey: `${P}.THIRD_NAME.LABEL`,
      errorKey: `${P}.THIRD_NAME.ERROR`,
    },
    {
      key: 'lastName',
      id: 'edit-lastName',
      icon: 'bootstrapPerson',
      kind: 'input',
      type: 'text',
      autocomplete: 'family-name',
      labelKey: `${P}.LAST_NAME.LABEL`,
      errorKey: `${P}.LAST_NAME.ERROR`,
    },
    {
      key: 'mobile',
      id: 'edit-mobile',
      icon: 'bootstrapTelephone',
      kind: 'input',
      type: 'tel',
      autocomplete: 'tel',
      ltr: true,
      align: 'end',
      labelKey: `${P}.MOBILE.LABEL`,
      errorKey: `${P}.MOBILE.ERROR`,
    },
    {
      key: 'email',
      id: 'edit-email',
      icon: 'bootstrapEnvelope',
      kind: 'input',
      type: 'email',
      autocomplete: 'email',
      ltr: true,
      align: 'start',
      labelKey: `${P}.EMAIL.LABEL`,
      errorKey: `${P}.EMAIL.ERROR`,
    },
    {
      key: 'grade',
      id: 'edit-grade',
      icon: 'bootstrapMortarboard',
      kind: 'select',
      labelKey: `${P}.GRADE.LABEL`,
      errorKey: `${P}.GRADE.ERROR`,
    },
    {
      key: 'parentMobile',
      id: 'edit-parentMobile',
      icon: 'bootstrapWhatsapp',
      kind: 'input',
      type: 'tel',
      autocomplete: 'tel',
      ltr: true,
      align: 'end',
      fullWidth: true,
      labelKey: `${P}.PARENT_MOBILE.LABEL`,
      errorKey: `${P}.PARENT_MOBILE.ERROR`,
    },
  ];

  protected startEditing(): void {
    this.form = { ...this.profile() };
    this.errors.set({ ...EMPTY_STATE });
    this.touched.set({ ...EMPTY_STATE });
    this.isEditing.set(true);
  }

  protected cancelEditing(): void {
    this.isEditing.set(false);
  }

  protected validateField(field: FieldKey): void {
    this.touched.update((state) => ({ ...state, [field]: true }));
    this.errors.update((state) => ({ ...state, [field]: !this.isFieldValid(field) }));
  }

  private isFieldValid(field: FieldKey): boolean {
    switch (field) {
      case 'firstName':
        return !!this.form.firstName?.trim();
      case 'secondName':
        return !!this.form.secondName?.trim();
      case 'thirdName':
        return !!this.form.thirdName?.trim();
      case 'lastName':
        return !!this.form.lastName?.trim();
      case 'mobile':
        return isEgyptianMobile(this.form.mobile);
      case 'email':
        return isValidEmail(this.form.email);
      case 'grade':
        return !!this.form.grade;
      case 'parentMobile':
        return isEgyptianMobile(this.form.parentMobile);
    }
  }

  protected save(): void {
    const nextErrors = { ...EMPTY_STATE };
    FIELD_KEYS.forEach((field) => {
      nextErrors[field] = !this.isFieldValid(field);
    });
    this.errors.set(nextErrors);
    this.touched.set({
      firstName: true,
      secondName: true,
      thirdName: true,
      lastName: true,
      mobile: true,
      email: true,
      grade: true,
      parentMobile: true,
    });

    if (Object.values(nextErrors).some(Boolean) || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    this.profileService.updateProfile(this.form).subscribe({
      next: () => {
        this.profileUpdated.emit(this.form);
        this.isSaving.set(false);
        this.isEditing.set(false);
        toast.success(this.translate.instant('STUDENT.PROFILE.INFO.TOAST.SAVED'));
      },
      error: () => {
        this.isSaving.set(false);
        toast.error(this.translate.instant('STUDENT.PROFILE.INFO.TOAST.FAILED'));
      },
    });
  }
}