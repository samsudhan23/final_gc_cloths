import { Injectable } from '@angular/core';
import { ActiveToast, IndividualConfig, ToastrService } from 'ngx-toastr';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationOptions {
  title?: string;
  duration?: number;
  position?: IndividualConfig['positionClass'];
  disableTimeOut?: IndividualConfig['disableTimeOut'];
  tapToDismiss?: boolean;
  closeButton?: boolean;
  progressBar?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  constructor(private toastr: ToastrService) {}

  success(message: string, options?: NotificationOptions): ActiveToast<any> {
    return this.show('success', message, options);
  }

  error(message: string, options?: NotificationOptions): ActiveToast<any> {
    return this.show('error', message, options);
  }

  warning(message: string, options?: NotificationOptions): ActiveToast<any> {
    return this.show('warning', message, options);
  }

  info(message: string, options?: NotificationOptions): ActiveToast<any> {
    return this.show('info', message, options);
  }

  clear(toastId?: number): void {
    this.toastr.clear(toastId);
  }

  private show(type: NotificationType, message: string, options?: NotificationOptions): ActiveToast<any> {
    const override: Partial<IndividualConfig> = {};
    if (options?.duration != null) {
      override.timeOut = options.duration;
    }
    if (options?.position) {
      override.positionClass = options.position;
    }
    if (options?.disableTimeOut != null) {
      override.disableTimeOut = options.disableTimeOut;
    }
    if (options?.tapToDismiss != null) {
      override.tapToDismiss = options.tapToDismiss;
    }
    if (options?.closeButton != null) {
      override.closeButton = options.closeButton;
    }
    if (options?.progressBar != null) {
      override.progressBar = options.progressBar;
    }

    return this.toastr[type](message, options?.title, override);
  }
}
