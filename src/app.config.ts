import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withEnabledBlockingInitialNavigation, withInMemoryScrolling } from '@angular/router';
import Aura from '@primeng/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { appRoutes } from './app.routes';
import { provideToastr } from 'ngx-toastr';
import { AppToastComponent } from './app/shared/components/app-toast/app-toast.component';

export const appConfig: ApplicationConfig = {
    providers: [
        provideRouter(appRoutes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }), withEnabledBlockingInitialNavigation()),
        // XHR (default) keeps responses inside NgZone so dashboard/UI updates after 200s.
        // withFetch() was leaving the page stuck on skeletons even when Network showed 200.
        provideHttpClient(),
        provideAnimationsAsync(),
        provideToastr({
            toastComponent: AppToastComponent,
            positionClass: 'toast-top-right',
            timeOut: 4200,
            extendedTimeOut: 1400,
            easeTime: 320,
            progressBar: true,
            progressAnimation: 'decreasing',
            closeButton: true,
            tapToDismiss: true,
            newestOnTop: true,
            preventDuplicates: true,
            maxOpened: 5,
            autoDismiss: true,
            toastClass: 'ngx-toastr app-toast-host',
            titleClass: 'app-toast__title',
            messageClass: 'app-toast__message'
        }),
        providePrimeNG({ theme: { preset: Aura, options: { darkModeSelector: '.app-dark' } } })
    ]
};
