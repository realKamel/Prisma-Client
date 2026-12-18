import { Component, input } from '@angular/core';
import {
  bootstrapDownload,
  bootstrapFileEarmarkCheckFill,
  bootstrapFileEarmarkPdfFill,
  bootstrapFileEarmarkPptFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Material } from '../../../../../../domain/lessons/models/Lesson-player.model';

@Component({
  selector: 'app-materials-tab',
  imports: [NgIcon, TranslatePipe],
  templateUrl: './materials-tab.html',
  viewProviders: [
    provideIcons({
      bootstrapFileEarmarkPdfFill,
      bootstrapFileEarmarkPptFill,
      bootstrapFileEarmarkCheckFill,
      bootstrapDownload,
    }),
  ],
})
export class MaterialsTabComponent {
  public readonly materialsList = input<Material[]>([]);
}