import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
  withPreloading,
  withViewTransitions,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import {
  bootstrapActivity,
  bootstrapCalendarCheck,
  bootstrapEnvelopeFill,
  bootstrapEyeFill,
  bootstrapFileEarmarkCheckFill,
  bootstrapJournalText,
  bootstrapLayersFill,
  bootstrapLightningCharge,
  bootstrapPatchCheckFill,
  bootstrapPcDisplay,
  bootstrapPencilFill,
  bootstrapPeopleFill,
  bootstrapPersonCheckFill,
  bootstrapPlusCircleFill,
  bootstrapSearch,
  bootstrapSendFill,
  bootstrapStarFill,
  bootstrapTrashFill,
  bootstrapXCircleFill,
} from '@ng-icons/bootstrap-icons';
import { provideIcons } from '@ng-icons/core';
import { lucideMessageCircleMore } from '@ng-icons/lucide';
import { phosphorSpinnerBold } from '@ng-icons/phosphor-icons/bold';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import {
  ngmAnimationFeatures,
  provideMotionConfig,
  provideMotionFeatures,
} from '@scripttype/ng-motion';
import { provideEnvironmentNgxMask } from 'ngx-mask';
import { firstValueFrom } from 'rxjs';
import { routes } from './app.routes';
import { cookieAuthInterceptor } from './core/interceptors/cookie-auth/cookie-auth-interceptor';
import { errorInterceptorInterceptor } from './core/interceptors/error-interceptor/error-interceptor-interceptor';
import { idempotencyInterceptor } from './core/interceptors/idempotency/idempotency.interceptor';
import { retryInterceptor } from './core/interceptors/retry-interceptor/retry.interceptor';
import { AuthStoreService } from './core/services/auth/auth-store.service';
import { CustomTitleStrategy } from './core/services/custom-title-strategy/custom-title-strategy.service';
import { AppPreloadingStrategy } from './core/services/preloading-strategy/preloading-strategy.service';

const initialLang = typeof window !== 'undefined' ? (localStorage.getItem('lang') ?? 'ar') : 'ar';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideMotionFeatures(ngmAnimationFeatures),
    provideMotionConfig({
      reducedMotion: 'user',
      transition: { duration: 0.4 },
    }),
    provideRouter(
      routes,
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
      withComponentInputBinding(),
      withViewTransitions({ skipInitialTransition: true }),
      withPreloading(AppPreloadingStrategy),
    ),
    {
      provide: TitleStrategy,
      useClass: CustomTitleStrategy,
    },
    provideHttpClient(
      withInterceptors([
        retryInterceptor,
        errorInterceptorInterceptor,
        cookieAuthInterceptor,
        idempotencyInterceptor,
      ]),
    ),
    provideAppInitializer(async () => {
      const authService = inject(AuthStoreService);
      const translateService = inject(TranslateService);
      const initialLang = localStorage.getItem('lang') ?? 'ar';
      try {
        await firstValueFrom(translateService.use(initialLang));
      } catch (error) {
        console.error('Failed to load translation core system:', error);
      }
      await authService.loadUserInfo().catch((err) => {
        console.error(translateService.instant('COMMON.ERRORS.AUTH_CHECK_FAILED'), err);
        return null;
      });
    }),
    provideTranslateService({
      loader: provideTranslateHttpLoader({
        prefix: 'i18n/',
        suffix: '.json',
      }),
      fallbackLang: 'en',
      lang: initialLang,
    }),
    {
      provide: LOCALE_ID,
      useFactory: () =>
        typeof window !== 'undefined' ? (localStorage.getItem('lang') ?? 'ar') : 'ar',
    },
    provideIcons({
      lucideMessageCircleMore,
      bootstrapSendFill,
      bootstrapXCircleFill,
      bootstrapFileEarmarkCheckFill,
      bootstrapEyeFill,
      bootstrapEnvelopeFill,
      bootstrapPersonCheckFill,
      bootstrapSearch,
      bootstrapPeopleFill,
      bootstrapLayersFill,
      bootstrapJournalText,
      bootstrapPlusCircleFill,
      bootstrapPencilFill,
      bootstrapTrashFill,
      bootstrapActivity,
      bootstrapPcDisplay,
      bootstrapPatchCheckFill,
      bootstrapCalendarCheck,
      bootstrapLightningCharge,
      bootstrapStarFill,
      phosphorSpinnerBold,
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideEnvironmentNgxMask({ validation: false }),
  ],
};
