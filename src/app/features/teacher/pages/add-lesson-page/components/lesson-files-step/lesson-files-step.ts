import { Component, computed, input, output } from '@angular/core';
import { FormGroup } from '@angular/forms';
import {
  bootstrapArrowRepeat,
  bootstrapCheckCircleFill,
  bootstrapCloudArrowUp,
  bootstrapExclamationCircle,
  bootstrapFileEarmarkText,
  bootstrapImage,
  bootstrapPlusLg,
  bootstrapTrash3,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { AssignmentSectionComponent } from '../../../lesson-editor-page-component/component/assignment-section-component/assignment-section-component';
import { ImageUploadComponent } from '../../../lesson-editor-page-component/component/image-upload/image-upload';
import {
  LessonFileState,
  LessonFileStatus,
  LessonMaterialRow,
} from '../../models/lesson-files.model';

/**
 * Step two of the wizard: the lesson cover, its assignment and its extra materials.
 * It owns no uploads; the page runs them and feeds the resulting state back in.
 */
@Component({
  selector: 'app-lesson-files-step',
  imports: [NgIcon, AssignmentSectionComponent, ImageUploadComponent],
  templateUrl: './lesson-files-step.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRepeat,
      bootstrapCheckCircleFill,
      bootstrapCloudArrowUp,
      bootstrapExclamationCircle,
      bootstrapFileEarmarkText,
      bootstrapImage,
      bootstrapPlusLg,
      bootstrapTrash3,
    }),
  ],
})
export class LessonFilesStepComponent {
  public readonly assignmentForm = input.required<FormGroup>();
  public readonly cover = input.required<LessonFileState>();
  public readonly assignment = input.required<LessonFileState>();
  public readonly materials = input.required<LessonMaterialRow[]>();
  /** Blocks every action while the page is busy with another request. */
  public readonly locked = input(false);

  public readonly coverSelected = output<File | null>();
  public readonly assignmentToggle = output<void>();
  public readonly assignmentFileSelected = output<File | null>();
  public readonly uploadAssignment = output<void>();
  public readonly materialsSelected = output<File[]>();
  public readonly retryMaterial = output<string>();
  public readonly removeMaterial = output<string>();

  /** The assignment is only sent once its file is chosen and the form holds marks and due date. */
  protected readonly canUploadAssignment = computed(() => {
    const { fileName, status } = this.assignment();
    return !!fileName && (status === 'idle' || status === 'error') && !this.locked();
  });

  protected statusLabel(status: LessonFileStatus): string {
    switch (status) {
      case 'uploading':
        return 'جاري الرفع...';
      case 'done':
        return 'تم الرفع بنجاح';
      case 'error':
        return 'توقف الرفع بسبب خطأ';
      default:
        return 'جاهز للرفع';
    }
  }

  protected statusClass(status: LessonFileStatus): string {
    switch (status) {
      case 'done':
        return 'text-mint';
      case 'error':
        return 'text-coral';
      case 'uploading':
        return 'text-primary-light';
      default:
        return 'text-muted';
    }
  }

  protected onMaterialsPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';

    if (files.length > 0) this.materialsSelected.emit(files);
  }

  protected formatBytes(bytes: number): string {
    if (!bytes) return '0 ك.ب';

    const megabytes = bytes / (1024 * 1024);
    if (megabytes < 1) return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
    return `${megabytes.toFixed(megabytes >= 100 ? 0 : 1)} م.ب`;
  }
}
