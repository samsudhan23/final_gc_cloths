import { animate, keyframes, state, style, transition, trigger } from '@angular/animations';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostBinding,
  HostListener,
  NgZone
} from '@angular/core';
import { Toast, ToastPackage, ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app-toast.component.html',
  styleUrl: './app-toast.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  preserveWhitespaces: false,
  animations: [
    trigger('flyInOut', [
      state('inactive', style({ opacity: 0, transform: 'translate3d(28px, -8px, 0) scale(0.96)' })),
      state('active', style({ opacity: 1, transform: 'none' })),
      state('removed', style({ opacity: 0, transform: 'translate3d(28px, -8px, 0) scale(0.96)' })),
      transition(
        'inactive => active',
        animate(
          '{{ easeTime }}ms {{ easing }}',
          keyframes([
            style({ opacity: 0, transform: 'translate3d(36px, -10px, 0) scale(0.94)', offset: 0 }),
            style({ opacity: 1, transform: 'translate3d(-4px, 0, 0) scale(1.01)', offset: 0.72 }),
            style({ opacity: 1, transform: 'none', offset: 1 })
          ])
        )
      ),
      transition(
        'active => removed',
        animate(
          '{{ easeTime }}ms {{ easing }}',
          keyframes([
            style({ opacity: 1, transform: 'none', offset: 0 }),
            style({ opacity: 0, transform: 'translate3d(28px, -8px, 0) scale(0.96)', offset: 1 })
          ])
        )
      )
    ])
  ]
})
export class AppToastComponent extends Toast {
  @HostBinding('class')
  get hostToastClasses(): string {
    return this.toastClasses;
  }

  @HostBinding('@flyInOut')
  get hostAnimationState() {
    return this._state;
  }

  @HostBinding('style.display')
  get hostDisplay(): string | undefined {
    return this.displayStyle;
  }

  constructor(
    toastrService: ToastrService,
    toastPackage: ToastPackage,
    ngZone: NgZone
  ) {
    super(toastrService, toastPackage, ngZone);
  }

  @HostListener('click')
  override tapToast(): void {
    super.tapToast();
  }

  @HostListener('mouseenter')
  override stickAround(): void {
    super.stickAround();
  }

  @HostListener('mouseleave')
  override delayedHideToast(): void {
    super.delayedHideToast();
  }

  get kind(): 'success' | 'error' | 'warning' | 'info' {
    const type = this.toastPackage.toastType || '';
    if (type.includes('success')) {
      return 'success';
    }
    if (type.includes('error')) {
      return 'error';
    }
    if (type.includes('warning')) {
      return 'warning';
    }
    return 'info';
  }

  get icon(): string {
    switch (this.kind) {
      case 'success':
        return 'pi pi-check-circle';
      case 'error':
        return 'pi pi-times-circle';
      case 'warning':
        return 'pi pi-exclamation-triangle';
      default:
        return 'pi pi-info-circle';
    }
  }

  get heading(): string {
    if (this.title) {
      return this.title;
    }
    switch (this.kind) {
      case 'success':
        return 'Success';
      case 'error':
        return 'Something went wrong';
      case 'warning':
        return 'Please note';
      default:
        return 'Update';
    }
  }

  close(event: Event): void {
    event.stopPropagation();
    this.remove();
  }
}
