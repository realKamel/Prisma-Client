import { Component, computed, input, output } from '@angular/core';
import {
  bootstrapCheckLg,
  bootstrapFileEarmarkText,
  bootstrapJournalCheck,
  bootstrapLockFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

export type ExtraKind = 'quiz' | 'assignment';

export interface LessonExtra {
  kind: ExtraKind;
  isDone: boolean;
}

interface DisplayExtra extends LessonExtra {
  titleKey: string;
  labelKey: string;
  icon: string;
  status: 'done' | 'current' | 'locked';
  isActive: boolean;
}

const ICONS: Record<ExtraKind, string> = {
  quiz: 'bootstrapJournalCheck',
  assignment: 'bootstrapFileEarmarkText',
};

const TITLE_KEYS: Record<ExtraKind, string> = {
  quiz: 'LESSON_PLAYER.EXTRAS.QUIZ.TITLE',
  assignment: 'LESSON_PLAYER.EXTRAS.ASSIGNMENT.TITLE',
};

const LABEL_KEYS: Record<ExtraKind, string> = {
  quiz: 'LESSON_PLAYER.EXTRAS.QUIZ.LABEL',
  assignment: 'LESSON_PLAYER.EXTRAS.ASSIGNMENT.LABEL',
};

@Component({
  selector: 'app-lesson-extras',
  imports: [NgIcon, TranslatePipe],
  templateUrl: './lesson-extras.html',
  viewProviders: [
    provideIcons({
      bootstrapCheckLg,
      bootstrapFileEarmarkText,
      bootstrapJournalCheck,
      bootstrapLockFill,
    }),
  ],
})
export class LessonExtrasComponent {
  public readonly extras = input<LessonExtra[]>([]);
  /** True once every lecture is completed. */
  public readonly unlocked = input(false);
  public readonly activeKind = input<ExtraKind | null>(null);
  public readonly selected = output<ExtraKind>();

  protected readonly items = computed<DisplayExtra[]>(() => {
    const unlocked = this.unlocked();
    const active = this.activeKind();

    return this.extras().map((extra) => {
      let status: DisplayExtra['status'];
      if (!unlocked) {
        status = 'locked';
      } else {
        status = extra.isDone ? 'done' : 'current';
      }

      return {
        ...extra,
        titleKey: TITLE_KEYS[extra.kind],
        labelKey: LABEL_KEYS[extra.kind],
        icon: ICONS[extra.kind],
        status,
        isActive: active === extra.kind,
      };
    });
  });

  protected onItemClick(item: DisplayExtra): void {
    // Locked items still emit — the parent shows the "finish the lectures first" toast.
    this.selected.emit(item.kind);
  }
}