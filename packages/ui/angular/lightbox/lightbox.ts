import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  LightboxAutoplayControl as LightboxAutoplayControlPrimitive,
  LightboxBackdrop as LightboxBackdropPrimitive,
  LightboxCaption as LightboxCaptionPrimitive,
  LightboxClose as LightboxClosePrimitive,
  LightboxFullscreenButton as LightboxFullscreenButtonPrimitive,
  LightboxImage as LightboxImagePrimitive,
  LightboxNext as LightboxNextPrimitive,
  LightboxPopup as LightboxPopupPrimitive,
  LightboxPortal as LightboxPortalPrimitive,
  LightboxPrevious as LightboxPreviousPrimitive,
  LightboxRoot as LightboxRootPrimitive,
  LightboxSlide as LightboxSlidePrimitive,
  LightboxThumbnail as LightboxThumbnailPrimitive,
  LightboxThumbnails as LightboxThumbnailsPrimitive,
  LightboxTitle as LightboxTitlePrimitive,
  LightboxTrigger as LightboxTriggerPrimitive,
  LightboxValue as LightboxValuePrimitive,
  LightboxViewport as LightboxViewportPrimitive,
  LightboxZoomIn as LightboxZoomInPrimitive,
  LightboxZoomOut as LightboxZoomOutPrimitive,
} from '@hamur/ui-angular/lightbox'
import {
  lightboxAutoplayPauseIconClassName,
  lightboxAutoplayPlayIconClassName,
  lightboxBackdropClassName,
  lightboxBarClassName,
  lightboxCaptionClassName,
  lightboxControlClassName,
  lightboxControlIconClassName,
  lightboxFullscreenEnterIconClassName,
  lightboxFullscreenExitIconClassName,
  lightboxImageClassName,
  lightboxNextClassName,
  lightboxPopupClassName,
  lightboxPreviousClassName,
  lightboxSlideClassName,
  lightboxStageClassName,
  lightboxThumbnailClassName,
  lightboxThumbnailsClassName,
  lightboxTitleClassName,
  lightboxTriggerClassName,
  lightboxValueClassName,
  lightboxViewportClassName,
} from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiLightbox]',
  hostDirectives: [
    {
      directive: LightboxRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'actionsRef',
        'triggerId',
        'defaultTriggerId',
        'handle',
        'disablePointerDismissal',
        'items',
        'value',
        'defaultValue',
        'loop',
        'preload',
        'zoom',
        'defaultZoom',
        'minZoom',
        'maxZoom',
        'zoomStep',
        'wheelZoom',
        'pinchZoom',
        'doubleTapZoom',
        'swipe',
        'swipeToClose',
        'autoplayInterval',
        'playing',
        'defaultPlaying',
        'orientation',
        'labels',
      ],
      outputs: [
        'openChange',
        'openChangeComplete',
        'valueChange',
        'valueChangeComplete',
        'zoomChange',
        'playingChange',
      ],
    },
  ],
})
class Lightbox {}

@Directive({
  selector: '[uiLightboxTrigger]',
  hostDirectives: [
    {
      directive: LightboxTriggerPrimitive,
      inputs: ['id', 'disabled', 'nativeButton', 'handle', 'index', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-trigger', '[class]': 'computedClass()' },
})
class LightboxTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxTriggerClassName, this.userClass()))
}

@Directive({
  selector: 'ng-template[uiLightboxPortal]',
  hostDirectives: [
    {
      directive: LightboxPortalPrimitive,
      inputs: ['keepMounted', 'container', 'attrs', 'className', 'styleFn'],
    },
  ],
})
class LightboxPortal {}

@Directive({
  selector: '[uiLightboxBackdrop]',
  hostDirectives: [
    {
      directive: LightboxBackdropPrimitive,
      inputs: ['forceRender', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-backdrop', '[class]': 'computedClass()' },
})
class LightboxBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxBackdropClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxPopup]',
  hostDirectives: [
    {
      directive: LightboxPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-popup', '[class]': 'computedClass()' },
})
class LightboxPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxTitle]',
  hostDirectives: [
    {
      directive: LightboxTitlePrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-title', '[class]': 'computedClass()' },
})
class LightboxTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxTitleClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxClose]',
  hostDirectives: [
    {
      directive: LightboxClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-close', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class LightboxClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxControlClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxPrevious]',
  hostDirectives: [
    {
      directive: LightboxPreviousPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-previous', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon0ClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </ng-content>
  `,
})
class LightboxPrevious {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly icon0ClassName = lightboxControlIconClassName
  protected readonly computedClass = computed(() =>
    cn(lightboxControlClassName, lightboxPreviousClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiLightboxNext]',
  hostDirectives: [
    {
      directive: LightboxNextPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-next', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon0ClassName"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </ng-content>
  `,
})
class LightboxNext {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly icon0ClassName = lightboxControlIconClassName
  protected readonly computedClass = computed(() =>
    cn(lightboxControlClassName, lightboxNextClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiLightboxValue]',
  hostDirectives: [
    {
      directive: LightboxValuePrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-value', '[class]': 'computedClass()' },
})
class LightboxValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxValueClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxZoomIn]',
  hostDirectives: [
    {
      directive: LightboxZoomInPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-zoom-in', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
        <path d="M11 8v6" />
        <path d="M8 11h6" />
      </svg>
    </ng-content>
  `,
})
class LightboxZoomIn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxControlClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxZoomOut]',
  hostDirectives: [
    {
      directive: LightboxZoomOutPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-zoom-out', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
        <path d="M8 11h6" />
      </svg>
    </ng-content>
  `,
})
class LightboxZoomOut {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxControlClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxAutoplayControl]',
  hostDirectives: [
    {
      directive: LightboxAutoplayControlPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-autoplay-control', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon0ClassName"
      >
        <polygon points="6 3 20 12 6 21 6 3" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon1ClassName"
      >
        <rect x="14" y="4" width="4" height="16" rx="1" />
        <rect x="6" y="4" width="4" height="16" rx="1" />
      </svg>
    </ng-content>
  `,
})
class LightboxAutoplayControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly icon0ClassName = lightboxAutoplayPlayIconClassName
  protected readonly icon1ClassName = lightboxAutoplayPauseIconClassName
  protected readonly computedClass = computed(() => cn(lightboxControlClassName, this.userClass()))
}

@Component({
  selector: '[uiLightboxFullscreenButton]',
  hostDirectives: [
    {
      directive: LightboxFullscreenButtonPrimitive,
      inputs: ['disabled', 'focusableWhenDisabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-fullscreen-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon0ClassName"
      >
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="icon1ClassName"
      >
        <path d="M8 3v3a2 2 0 0 1-2 2H3" />
        <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
        <path d="M3 16h3a2 2 0 0 1 2 2v3" />
        <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
      </svg>
    </ng-content>
  `,
})
class LightboxFullscreenButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly icon0ClassName = lightboxFullscreenEnterIconClassName
  protected readonly icon1ClassName = lightboxFullscreenExitIconClassName
  protected readonly computedClass = computed(() => cn(lightboxControlClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxViewport]',
  exportAs: 'uiLightboxViewport',
  hostDirectives: [
    {
      directive: LightboxViewportPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-viewport', '[class]': 'computedClass()' },
})
class LightboxViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  readonly window = inject(LightboxViewportPrimitive).window
  protected readonly computedClass = computed(() => cn(lightboxViewportClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxSlide]',
  hostDirectives: [
    {
      directive: LightboxSlidePrimitive,
      inputs: ['index', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-slide', '[class]': 'computedClass()' },
})
class LightboxSlide {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxSlideClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxImage]',
  hostDirectives: [
    {
      directive: LightboxImagePrimitive,
      inputs: ['index', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-image', '[class]': 'computedClass()' },
})
class LightboxImage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxImageClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxCaption]',
  hostDirectives: [
    {
      directive: LightboxCaptionPrimitive,
      inputs: ['index', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-caption', '[class]': 'computedClass()' },
})
class LightboxCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxCaptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxThumbnails]',
  hostDirectives: [
    {
      directive: LightboxThumbnailsPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-thumbnails', '[class]': 'computedClass()' },
})
class LightboxThumbnails {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(lightboxThumbnailsClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiLightboxThumbnail]',
  hostDirectives: [
    {
      directive: LightboxThumbnailPrimitive,
      inputs: ['index', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'lightbox-thumbnail', '[class]': 'computedClass()' },
})
class LightboxThumbnail {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(lightboxThumbnailClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiLightboxBar]',
  host: { 'data-slot': 'lightbox-bar', '[class]': 'computedClass()' },
})
class LightboxBar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxBarClassName, this.userClass()))
}

@Directive({
  selector: '[uiLightboxStage]',
  host: { 'data-slot': 'lightbox-stage', '[class]': 'computedClass()' },
})
class LightboxStage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(lightboxStageClassName, this.userClass()))
}

export {
  Lightbox,
  LightboxAutoplayControl,
  LightboxBackdrop,
  LightboxBar,
  LightboxCaption,
  LightboxClose,
  LightboxFullscreenButton,
  LightboxImage,
  LightboxNext,
  LightboxPopup,
  LightboxPortal,
  LightboxPrevious,
  LightboxSlide,
  LightboxStage,
  LightboxThumbnail,
  LightboxThumbnails,
  LightboxTitle,
  LightboxTrigger,
  LightboxValue,
  LightboxViewport,
  LightboxZoomIn,
  LightboxZoomOut,
}
