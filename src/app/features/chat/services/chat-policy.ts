import { ChatContact } from '../models/chat.models';

/** Roles that can message anybody and may read the staff directories. */
const STAFF_ROLES = new Set(['teacher', 'assistant', 'admin']);

export function isStaffRole(role: string | null | undefined): boolean {
  return !!role && STAFF_ROLES.has(role.toLowerCase());
}

/**
 * Who may start a conversation with whom.
 *
 * The backend rule is still pending, so the client mirrors the agreed policy:
 * teachers, assistants and admins can reach anyone, while students are limited
 * to the teaching staff. Keeping it in one place makes it trivial to swap for a
 * server-provided matrix later.
 */
export function canStartConversationWith(
  viewerRole: string | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  if (!viewerRole) return false;

  return isStaffRole(viewerRole) || isStaffRole(targetRole);
}

/** Filters a directory down to the contacts the viewer is allowed to message. */
export function filterContactable(
  contacts: readonly ChatContact[],
  viewerRole: string | null | undefined,
): ChatContact[] {
  return contacts.filter((contact) => canStartConversationWith(viewerRole, contact.role));
}

/** Normalises Arabic/Latin names so search ignores hamza, tashkeel and case. */
export function normalizeForSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replaceAll('ى', 'ي')
    .replaceAll('ة', 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
