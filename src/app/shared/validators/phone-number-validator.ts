import { AbstractControl, ValidationErrors } from '@angular/forms';
import { RegexPatterns } from './regex-patterns';

/** Egyptian mobile numbers without the leading 0: 10, 11, 12 or 15 followed by 8 digits. */
const EG_MOBILE_NATIONAL = /^1[0125]\d{8}$/;

/**
 * Turns any common spelling of an Egyptian mobile number into E.164 (+201012345678),
 * or returns null when it isn't one. Accepts 010…, +2010…, 2010…, 002010… and Arabic-Indic digits.
 * The server (libphonenumber) is still the final judge; this keeps the browser in step with it.
 */
export function toE164(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const compact = String(raw)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim()
    .replace(/[\s\-().]/g, '');
  if (!/^(?:\+|00)?\d+$/.test(compact)) return null;

  const digits = compact.replace(/\D/g, '');

  let national = digits;
  if (compact.startsWith('+') || digits.startsWith('00')) {
    national = digits.replace(/^(00)?20/, '');
  } else if (digits.length === 12 && digits.startsWith('20')) {
    national = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    national = digits.slice(1);
  }

  return EG_MOBILE_NATIONAL.test(national) ? `+20${national}` : null;
}

// ── Full name: typed in one box, sent as four parts ───────────────────────────
const NAME_MIN = 2;
const NAME_MAX = 20;
const NAME_MIN_WORDS = 4;

export interface NameParts {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
}

/** Splits on any run of whitespace, so extra spaces never produce empty names. */
export function nameWords(raw: string | null | undefined): string[] {
  return String(raw ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** One word of a name: letters only (same rule as AppValidators.nameValidator) and at least 2 long. */
export function isNameWord(word: string): boolean {
  return word.length >= NAME_MIN && RegexPatterns.personName.test(word);
}

/**
 * "محمد أحمد علي حسن" → the four parts the API expects. Needs at least four words;
 * any extra words stay together in the last name (so "… عبد الله" is not lost).
 */
export function splitFullName(raw: string | null | undefined): NameParts | null {
  const words = nameWords(raw);
  if (words.length < NAME_MIN_WORDS) return null;

  const [firstName, secondName, thirdName, ...rest] = words;
  return { firstName, secondName, thirdName, lastName: rest.join(' ') };
}

export class AppValidators {
  /** Valid when the value can be normalised to an Egyptian mobile number in E.164. */
  public static egyptianPhoneNumber(control: AbstractControl): ValidationErrors | null {
    if (!control.value) return null;
    return toE164(control.value) ? null : { invalidPhone: true };
  }

  public static e164PhoneNumber(control: AbstractControl): ValidationErrors | null {
    if (!control.value) return null;

    const isValid = RegexPatterns.e164Phone.test(control.value);
    return isValid ? null : { invalidPhone: true };
  }

  /**
   * The single full-name box: at least four names, letters only, each name at least 2 letters
   * and at most 20 (the last name counts everything after the third word).
   * Empty is left to Validators.required.
   */
  public static fullName(control: AbstractControl): ValidationErrors | null {
    const words = nameWords(control.value);
    if (words.length === 0) return null;

    if (words.some((w) => !RegexPatterns.personName.test(w))) return { invalidName: true };
    if (words.some((w) => w.length < NAME_MIN)) return { namePartTooShort: true };

    const parts = splitFullName(control.value);
    if (!parts) return { nameParts: true };
    if (Object.values(parts).some((part) => part.length > NAME_MAX)) return { namePartTooLong: true };

    return null;
  }

  public static nameValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;
    return RegexPatterns.personName.test(value) ? null : { invalidName: true };
  }

  public static gmailValidator(control: AbstractControl): ValidationErrors | null {
    const raw = control.value;
    if (!raw) return null;
    const email = raw.trim().toLowerCase();
    if (!email.endsWith('@gmail.com')) return { invalidGmail: true };
    if (!/^[^\s@]+@gmail\.com$/.test(email)) return { invalidGmail: true };
    const local = email.split('@')[0];
    if (local.startsWith('.') || local.endsWith('.') || local.includes('..'))
      return { invalidGmail: true };
    return null;
  }

  public static passwordValidator(control: AbstractControl): ValidationErrors | null {
    const value: string = control.value;
    if (!value) return null;
    const errors: ValidationErrors = {};
    if (value.length < 8) errors['minlength'] = true;
    if (value.length > 128) errors['maxlength'] = true;
    if (!/[A-Z]/.test(value)) errors['missingUppercase'] = true;
    if (!/[a-z]/.test(value)) errors['missingLowercase'] = true;
    if (!/\d/.test(value)) errors['missingDigit'] = true;
    if (!/[!@#$%^&*()\-_+=[\]{};'":"\\|,.<>/?]/.test(value)) errors['missingSpecial'] = true;
    if (value.includes(' ')) errors['hasSpaces'] = true;
    return Object.keys(errors).length ? errors : null;
  }

  public static optionalPasswordValidator(control: AbstractControl): ValidationErrors | null {
    if (!control.value?.trim()) return null;
    return AppValidators.passwordValidator(control);
  }

  public static passwordMatchValidator(form: AbstractControl): ValidationErrors | null {
    const pw = form.get('password')?.value;
    const cpw = form.get('confirmPassword')?.value;
    if (!pw && !cpw) return null;
    return pw && cpw && pw !== cpw ? { passwordMismatch: true } : null;
  }

  /** Compares the E.164 forms, so 010… and +2010… count as the same number. */
  public static phoneNumbersNotEqualValidator(form: AbstractControl): ValidationErrors | null {
    const m = toE164(form.get('mobile')?.value);
    const p = toE164(form.get('parentMobile')?.value);
    return m && p && m === p ? { samePhoneNumbers: true } : null;
  }
}