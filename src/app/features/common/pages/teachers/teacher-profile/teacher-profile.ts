import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  bootstrapArrowLeft,
  bootstrapAwardFill,
  bootstrapChatDotsFill,
  bootstrapCreditCardFill,
  bootstrapExclamationTriangleFill,
  bootstrapFacebook,
  bootstrapGlobe,
  bootstrapInbox,
  bootstrapInstagram,
  bootstrapMegaphoneFill,
  bootstrapMortarboardFill,
  bootstrapPersonPlusFill,
  bootstrapPlayCircleFill,
  bootstrapSearch,
  bootstrapTelegram,
  bootstrapTiktok,
  bootstrapWhatsapp,
  bootstrapX,
  bootstrapYoutube,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../../shared/components/breadcrumb/breadcrumb';
import { CountUpDirective } from '../../../../../shared/directives/count-up/count-up.directive';
import { ImagePlaceholderDirective } from '../../../../../shared/directives/Image-placeholder/image-placeholder.directive';
import {
  ContactPlatform,
  DEFAULT_PROFILE_COLOR,
  PROFILE_COLORS,
  profileGradient,
} from '../../../../teacher/models/my-profile.model';
import { ProfileLessonCardComponent } from './profile-lesson-card/profile-lesson-card';
import { TeacherProfileStore } from './teacher-profile-store';

const CONTACT_PLATFORMS: readonly { key: ContactPlatform; labelKey: string; icon: string }[] = [
  { key: 'whatsapp', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.WHATSAPP', icon: 'bootstrapWhatsapp' },
  { key: 'telegram', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.TELEGRAM', icon: 'bootstrapTelegram' },
  { key: 'youtube', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.YOUTUBE', icon: 'bootstrapYoutube' },
  { key: 'facebook', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.FACEBOOK', icon: 'bootstrapFacebook' },
  { key: 'instagram', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.INSTAGRAM', icon: 'bootstrapInstagram' },
  { key: 'tiktok', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.TIKTOK', icon: 'bootstrapTiktok' },
  { key: 'website', labelKey: 'TEACHER.PROFILE.CONTACT.PLATFORMS.WEBSITE', icon: 'bootstrapGlobe' },
];

interface StartStep {
  icon: string;
  titleKey: string;
  textKey: string;
  /** Renders the sign-in / register buttons inside the step. */
  needsAuth?: boolean;
}

/** Only for visitors who aren't signed in; goes in front of the other steps. */
const AUTH_STEP: StartStep = {
  icon: 'bootstrapPersonPlusFill',
  titleKey: 'TEACHER.PROFILE.STEPS.AUTH.TITLE',
  textKey: 'TEACHER.PROFILE.STEPS.AUTH.TEXT',
  needsAuth: true,
};

/** Same for every teacher: how a student gets from this page to learning. */
const START_STEPS: readonly StartStep[] = [
  {
    icon: 'bootstrapSearch',
    titleKey: 'TEACHER.PROFILE.STEPS.CHOOSE.TITLE',
    textKey: 'TEACHER.PROFILE.STEPS.CHOOSE.TEXT',
  },
  {
    icon: 'bootstrapCreditCardFill',
    titleKey: 'TEACHER.PROFILE.STEPS.SUBSCRIBE.TITLE',
    textKey: 'TEACHER.PROFILE.STEPS.SUBSCRIBE.TEXT',
  },
  {
    icon: 'bootstrapPlayCircleFill',
    titleKey: 'TEACHER.PROFILE.STEPS.START.TITLE',
    textKey: 'TEACHER.PROFILE.STEPS.START.TEXT',
  },
];

/** A dismissal is remembered per teacher and per announcement, so a changed text shows again. */
const dismissKey = (teacherId: string) => `teacher-announcement-dismissed:${teacherId}`;
const announcementSignature = (a: { text: string; endsAt: string | null }) =>
  `${a.text}|${a.endsAt ?? ''}`;

function readDismissed(teacherId: string): string | null {
  try {
    return localStorage.getItem(dismissKey(teacherId));
  } catch {
    return null; // storage blocked (private mode): the banner just shows every time
  }
}

function writeDismissed(teacherId: string, signature: string): void {
  try {
    localStorage.setItem(dismissKey(teacherId), signature);
  } catch {
    // ignore: the banner is closed for this visit anyway
  }
}

/** Turns a stored link into a safe href, or null when there is nothing usable. */
function toHref(key: ContactPlatform, value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;

  if (key === 'whatsapp') {
    // Stored as digits; tolerate a stray "+" or spaces.
    const digits = v.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  }

  // Never render javascript: or other schemes coming from the database.
  return /^https?:\/\//i.test(v) ? v : null;
}

@Component({
  selector: 'app-teacher-profile',
  imports: [
    RouterLink,
    NgIcon,
    DatePipe,
    TranslatePipe,
    BreadcrumbComponent,
    ProfileLessonCardComponent,
    CountUpDirective,
    ImagePlaceholderDirective,
  ],
  templateUrl: './teacher-profile.html',
  styleUrls: ['./teacher-profile.css'],
  viewProviders: [
    provideIcons({
      bootstrapArrowLeft,
      bootstrapAwardFill,
      bootstrapChatDotsFill,
      bootstrapCreditCardFill,
      bootstrapExclamationTriangleFill,
      bootstrapFacebook,
      bootstrapGlobe,
      bootstrapInbox,
      bootstrapInstagram,
      bootstrapMegaphoneFill,
      bootstrapMortarboardFill,
      bootstrapPersonPlusFill,
      bootstrapPlayCircleFill,
      bootstrapSearch,
      bootstrapTelegram,
      bootstrapTiktok,
      bootstrapWhatsapp,
      bootstrapX,
      bootstrapYoutube,
    }),
  ],
})
export class TeacherProfileComponent {
  private readonly store = inject(TeacherProfileStore);
  private readonly router = inject(Router);

  /** Teacher guid coming from the `teacher/:id/profile` route param. */
  readonly id = input.required<string>();

  // Read-only selectors from the signal store
  protected readonly profile = this.store.profile;
  protected readonly isLoading = this.store.isLoading;
  protected readonly error = this.store.error;
  protected readonly lessons = this.store.lessons;

  protected readonly imageError = signal(false);

  protected readonly fullName = computed(() => {
    const p = this.profile();
    return p ? `${p.firstName} ${p.secondName}` : '';
  });

  protected readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { labelKey: 'TEACHER.PROFILE.BREADCRUMB.HOME', link: '/home' },
    { labelKey: 'TEACHER.PROFILE.BREADCRUMB.TEACHERS', link: '/teachers' },
    { label: this.fullName() },
  ]);

  protected readonly hasImage = computed(() => !!this.profile()?.imageUrl && !this.imageError());

  protected readonly gradient = computed(() =>
    profileGradient(this.profile()?.color ?? DEFAULT_PROFILE_COLOR),
  );

  /** One solid colour of the teacher's preset, for effects that can't use a gradient. */
  protected readonly accentSolid = computed(() => {
    const color = this.profile()?.color ?? DEFAULT_PROFILE_COLOR;
    return (PROFILE_COLORS.find((p) => p.key === color) ?? PROFILE_COLORS[0]).to;
  });

  /** Only the numbers the teacher chose to show; the card shrinks to fit. */
  protected readonly stats = computed(() => {
    const p = this.profile();
    if (!p) return [];

    const items: { labelKey: string; value: number }[] = [];
    if (p.totalStudents !== null) {
      items.push({ labelKey: 'TEACHER.PROFILE.STATS.STUDENTS', value: p.totalStudents });
    }
    if (p.lessonsCount !== null) {
      items.push({ labelKey: 'TEACHER.PROFILE.STATS.LESSONS', value: p.lessonsCount });
    }
    if (p.yearsOfExperience !== null) {
      items.push({ labelKey: 'TEACHER.PROFILE.STATS.EXPERIENCE', value: p.yearsOfExperience });
    }
    if (p.academicYears.length > 0) {
      items.push({ labelKey: 'TEACHER.PROFILE.STATS.YEARS', value: p.academicYears.length });
    }
    return items;
  });

  private readonly dismissTick = signal(0);

  /** The pinned announcement, unless this visitor already closed this exact one. */
  protected readonly announcement = computed(() => {
    this.dismissTick();
    const p = this.profile();
    const a = p?.announcement;
    if (!p || !a) return null;
    return readDismissed(p.id) === announcementSignature(a) ? null : a;
  });

  protected readonly steps = computed<readonly StartStep[]>(() =>
    this.profile()?.isSignedIn === false ? [AUTH_STEP, ...START_STEPS] : START_STEPS,
  );

  protected readonly contactLinks = computed(() => {
    const links = this.profile()?.links;
    if (!links) return [];

    return CONTACT_PLATFORMS.flatMap(({ key, labelKey, icon }) => {
      const href = toHref(key, links[key]);
      return href ? [{ key, labelKey, icon, href }] : [];
    });
  });

  constructor() {
    // Load the profile for the current teacher; also reacts to route param changes.
    effect(() => {
      const teacherId = this.id();
      untracked(() => {
        this.imageError.set(false);
        if (teacherId) this.store.loadProfile(teacherId);
      });
    });
  }

  protected retry(): void {
    this.store.loadProfile(this.id());
  }

  protected dismissAnnouncement(): void {
    const p = this.profile();
    if (!p?.announcement) return;

    writeDismissed(p.id, announcementSignature(p.announcement));
    this.dismissTick.update((n) => n + 1);
  }

  /**
   * Opens the in-site chat with this teacher (the teacher's id is their user id).
   * PLACEHOLDER route: point it at however your chat page starts a conversation
   * with a given user id.
   */
  protected openChat(): void {
    void this.router.navigate(['/messages'], { queryParams: { with: this.id() } });
  }
}