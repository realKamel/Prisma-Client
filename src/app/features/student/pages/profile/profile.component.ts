import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { bootstrapExclamationTriangle } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { forkJoin } from 'rxjs';
import {
  cardEntranceTransition,
  pageEntranceAnimate,
  pageEntranceInitial,
  pageEntranceTransition,
  stateSwapTransition,
} from '../../../../shared/animations/motion.animations';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb';
import { AccountPageComponent } from '../../../teacher/pages/public-profile-page/components/account-page/account-page';
import { GradeOption, StudentProfile } from '../../models/student-profile.model';
import { PersonalInfoCardComponent } from './components/personal-info-card/personal-info-card.component';
import { ProfileService } from './services/profile.service';

@Component({
  selector: 'app-profile',
  imports: [
    BreadcrumbComponent,
    PersonalInfoCardComponent,
    AccountPageComponent,
    NgIcon,
    TranslatePipe,
    NgmMotionDirective,
  ],
  templateUrl: './profile.component.html',
  viewProviders: [provideIcons({ bootstrapExclamationTriangle })],
})
export class ProfilePageComponent {
  private readonly profileService = inject(ProfileService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageInitial = pageEntranceInitial;
  protected readonly pageAnimate = pageEntranceAnimate;
  protected readonly pageTransition = pageEntranceTransition;
  protected readonly cardTransition = cardEntranceTransition;
  protected readonly stateTransition = stateSwapTransition;

  protected readonly breadcrumbItems = [{ labelKey: 'STUDENT.PROFILE.BREADCRUMB.CURRENT' }];

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly profile = signal<StudentProfile | null>(null);
  protected readonly gradeOptions = signal<GradeOption[]>([]);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.profile.set(null);
    this.gradeOptions.set([]);

    forkJoin({
      profile: this.profileService.loadProfile(),
      gradeOptions: this.profileService.loadGradeOptions(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ profile, gradeOptions }) => {
          if (profile) {
            this.profile.set(profile);
            this.gradeOptions.set(gradeOptions);
          } else {
            this.failed.set(true);
          }
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  protected onProfileUpdated(updated: StudentProfile): void {
    this.profile.set(updated);
  }
}