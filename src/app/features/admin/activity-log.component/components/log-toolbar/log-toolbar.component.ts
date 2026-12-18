import { Component, model } from '@angular/core';
import { bootstrapSearch } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { SearchInputComponent } from '../../../../../shared/components/search-input/search-input.component';

@Component({
  selector: 'app-log-toolbar',
  imports: [NgIcon, SearchInputComponent, TranslatePipe],
  templateUrl: './log-toolbar.component.html',
  viewProviders: [provideIcons({ bootstrapSearch })],
})
export class LogToolbarComponent {
  public readonly searchContent = model('');
}