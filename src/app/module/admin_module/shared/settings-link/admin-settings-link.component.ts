import { Component, Input } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-admin-settings-link',
  standalone: true,
  imports: [RouterModule, ButtonModule],
  template: `
    <p-button
      [label]="label"
      [icon]="icon"
      [outlined]="outlined"
      [severity]="severity"
      [routerLink]="['/admin/settings']"
      [queryParams]="section ? { section } : null"
    />
  `
})
export class AdminSettingsLinkComponent {
  @Input() label = 'Settings';
  @Input() icon = 'pi pi-cog';
  @Input() outlined = true;
  @Input() severity: 'secondary' | 'primary' | 'success' | 'info' | 'warn' | 'danger' | 'help' | 'contrast' = 'secondary';
  @Input() section = '';
}
