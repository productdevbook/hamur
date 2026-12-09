import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  MediaPlayerCaptionsButton as MediaPlayerCaptionsButtonPrimitive,
  MediaPlayerControls as MediaPlayerControlsPrimitive,
  MediaPlayerError as MediaPlayerErrorPrimitive,
  MediaPlayerFullscreenButton as MediaPlayerFullscreenButtonPrimitive,
  MediaPlayerMedia as MediaPlayerMediaPrimitive,
  MediaPlayerMuteButton as MediaPlayerMuteButtonPrimitive,
  MediaPlayerPictureInPictureButton as MediaPlayerPictureInPictureButtonPrimitive,
  MediaPlayerPlayButton as MediaPlayerPlayButtonPrimitive,
  MediaPlayerRoot as MediaPlayerRootPrimitive,
  MediaPlayerSeek as MediaPlayerSeekPrimitive,
  MediaPlayerSeekBuffered as MediaPlayerSeekBufferedPrimitive,
  MediaPlayerSeekButton as MediaPlayerSeekButtonPrimitive,
  MediaPlayerSeekThumb as MediaPlayerSeekThumbPrimitive,
  MediaPlayerTime as MediaPlayerTimePrimitive,
  MediaPlayerVolume as MediaPlayerVolumePrimitive,
  MediaPlayerVolumeThumb as MediaPlayerVolumeThumbPrimitive,
  SliderControl as SliderControlPrimitive,
  SliderIndicator as SliderIndicatorPrimitive,
  SliderTrack as SliderTrackPrimitive,
} from '@hamur/ui-angular/media-player'
import type { VariantProps } from 'class-variance-authority'
import {
  mediaPlayerButtonClassName,
  mediaPlayerCaptionsButtonClassName,
  mediaPlayerClassName,
  mediaPlayerControlsClassName,
  mediaPlayerEnterFullscreenIconClassName,
  mediaPlayerErrorClassName,
  mediaPlayerExitFullscreenIconClassName,
  mediaPlayerFullscreenButtonClassName,
  mediaPlayerMediaClassName,
  mediaPlayerMuteButtonClassName,
  mediaPlayerMutedIconClassName,
  mediaPlayerPauseIconClassName,
  mediaPlayerPictureInPictureButtonClassName,
  mediaPlayerPlayButtonClassName,
  mediaPlayerPlayIconClassName,
  mediaPlayerSeekBufferedClassName,
  mediaPlayerSeekClassName,
  mediaPlayerSliderControlClassName,
  mediaPlayerSliderIndicatorClassName,
  mediaPlayerSliderThumbClassName,
  mediaPlayerSliderTrackClassName,
  mediaPlayerTimeClassName,
  mediaPlayerVolumeClassName,
  mediaPlayerVolumeIconClassName,
} from '../../styles/media-player.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/media-player.md, decision 64), over
// `@hamur/ui-angular/media-player` with every input and output passed through. The six buttons
// take the `buttonVariants` the button item exports; their lucide icons give way to content of
// their own.

/** `<div uiMediaPlayer>` around a `<video uiMediaPlayerMedia>` or an `<audio uiMediaPlayerMedia>`. */
@Directive({
  selector: '[uiMediaPlayer]',
  hostDirectives: [
    {
      directive: MediaPlayerRootPrimitive,
      inputs: [
        'aria-label',
        'aria-labelledby',
        'volume',
        'defaultVolume',
        'muted',
        'defaultMuted',
        'playbackRate',
        'defaultPlaybackRate',
        'textTrack',
        'defaultTextTrack',
        'defaultCurrentTime',
        'seekStep',
        'volumeStep',
        'keyboardShortcuts',
        'idleTimeout',
        'disabled',
        'locale',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: [
        'volumeChange',
        'mutedChange',
        'playbackRateChange',
        'textTrackChange',
        'textTracksChange',
        'playingChange',
        'currentTimeChange',
        'fullscreenChange',
        'pictureInPictureChange',
        'durationChange',
        'playError',
        'error',
      ],
    },
  ],
  host: { 'data-slot': 'media-player', '[class]': 'computedClass()' },
})
class MediaPlayer {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mediaPlayerClassName, this.userClass()))
}

@Directive({
  selector: '[uiMediaPlayerMedia]',
  hostDirectives: [{ directive: MediaPlayerMediaPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-media', '[class]': 'computedClass()' },
})
class MediaPlayerMedia {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mediaPlayerMediaClassName, this.userClass()))
}

@Directive({
  selector: '[uiMediaPlayerControls]',
  hostDirectives: [{ directive: MediaPlayerControlsPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-controls', '[class]': 'computedClass()' },
})
class MediaPlayerControls {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerControlsClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiMediaPlayerPlayButton]',
  hostDirectives: [
    {
      directive: MediaPlayerPlayButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-play-button', '[class]': 'computedClass()' },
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
        [attr.class]="playIconClassName"
      >
        <path
          d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
        />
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
        [attr.class]="pauseIconClassName"
      >
        <rect x="14" y="3" width="5" height="18" rx="1" />
        <rect x="5" y="3" width="5" height="18" rx="1" />
      </svg>
    </ng-content>
  `,
})
class MediaPlayerPlayButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly playIconClassName = mediaPlayerPlayIconClassName
  protected readonly pauseIconClassName = mediaPlayerPauseIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      mediaPlayerPlayButtonClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiMediaPlayerSeekButton]',
  hostDirectives: [
    {
      directive: MediaPlayerSeekButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'amount',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-seek-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @if (back()) {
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
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      } @else {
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
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      }
    </ng-content>
  `,
})
class MediaPlayerSeekButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly button = inject(MediaPlayerSeekButtonPrimitive)
  protected readonly back = computed(() => this.button.amountInput() < 0)
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMediaPlayerSeek]',
  hostDirectives: [
    {
      directive: MediaPlayerSeekPrimitive,
      inputs: [
        'aria-labelledby',
        'step',
        'largeStep',
        'disabled',
        'orientation',
        'thumbAlignment',
        'locale',
        'id',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'media-player-seek', '[class]': 'computedClass()' },
})
class MediaPlayerSeek {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mediaPlayerSeekClassName, this.userClass()))
}

@Directive({
  selector: '[uiMediaPlayerSeekControl]',
  hostDirectives: [{ directive: SliderControlPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-seek-control', '[class]': 'computedClass()' },
})
class MediaPlayerSeekControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderControlClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerSeekTrack]',
  hostDirectives: [{ directive: SliderTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-seek-track', '[class]': 'computedClass()' },
})
class MediaPlayerSeekTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderTrackClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerSeekBuffered]',
  hostDirectives: [
    { directive: MediaPlayerSeekBufferedPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'media-player-seek-buffered', '[class]': 'computedClass()' },
})
class MediaPlayerSeekBuffered {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSeekBufferedClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerSeekIndicator]',
  hostDirectives: [{ directive: SliderIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-seek-indicator', '[class]': 'computedClass()' },
})
class MediaPlayerSeekIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerSeekThumb]',
  hostDirectives: [
    {
      directive: MediaPlayerSeekThumbPrimitive,
      inputs: [
        'aria-label',
        'aria-labelledby',
        'aria-describedby',
        'aria-valuetext',
        'disabled',
        'getAriaLabel',
        'getAriaValueText',
        'id',
        'index',
        'inputRef',
        'tabIndex',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-seek-thumb', '[class]': 'computedClass()' },
})
class MediaPlayerSeekThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderThumbClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerTime]',
  hostDirectives: [
    { directive: MediaPlayerTimePrimitive, inputs: ['type', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'media-player-time', '[class]': 'computedClass()' },
})
class MediaPlayerTime {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mediaPlayerTimeClassName, this.userClass()))
}

@Component({
  selector: '[uiMediaPlayerMuteButton]',
  hostDirectives: [
    {
      directive: MediaPlayerMuteButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-mute-button', '[class]': 'computedClass()' },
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
        [attr.class]="volumeIconClassName"
      >
        <path
          d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"
        />
        <path d="M16 9a5 5 0 0 1 0 6" />
        <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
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
        [attr.class]="mutedIconClassName"
      >
        <path
          d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"
        />
        <path d="M22 9 16 15" />
        <path d="M16 9 22 15" />
      </svg>
    </ng-content>
  `,
})
class MediaPlayerMuteButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly volumeIconClassName = mediaPlayerVolumeIconClassName
  protected readonly mutedIconClassName = mediaPlayerMutedIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      mediaPlayerMuteButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMediaPlayerVolume]',
  hostDirectives: [
    {
      directive: MediaPlayerVolumePrimitive,
      inputs: [
        'aria-labelledby',
        'step',
        'largeStep',
        'disabled',
        'orientation',
        'thumbAlignment',
        'locale',
        'id',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'media-player-volume', '[class]': 'computedClass()' },
})
class MediaPlayerVolume {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerVolumeClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerVolumeControl]',
  hostDirectives: [{ directive: SliderControlPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-volume-control', '[class]': 'computedClass()' },
})
class MediaPlayerVolumeControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderControlClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerVolumeTrack]',
  hostDirectives: [{ directive: SliderTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-volume-track', '[class]': 'computedClass()' },
})
class MediaPlayerVolumeTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderTrackClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerVolumeIndicator]',
  hostDirectives: [{ directive: SliderIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-volume-indicator', '[class]': 'computedClass()' },
})
class MediaPlayerVolumeIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMediaPlayerVolumeThumb]',
  hostDirectives: [
    {
      directive: MediaPlayerVolumeThumbPrimitive,
      inputs: [
        'aria-label',
        'aria-labelledby',
        'aria-describedby',
        'aria-valuetext',
        'disabled',
        'getAriaLabel',
        'getAriaValueText',
        'id',
        'index',
        'inputRef',
        'tabIndex',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-volume-thumb', '[class]': 'computedClass()' },
})
class MediaPlayerVolumeThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mediaPlayerSliderThumbClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiMediaPlayerCaptionsButton]',
  hostDirectives: [
    {
      directive: MediaPlayerCaptionsButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-captions-button', '[class]': 'computedClass()' },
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
        <rect width="18" height="14" x="3" y="5" rx="2" ry="2" />
        <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
      </svg>
    </ng-content>
  `,
})
class MediaPlayerCaptionsButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      mediaPlayerCaptionsButtonClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiMediaPlayerPictureInPictureButton]',
  hostDirectives: [
    {
      directive: MediaPlayerPictureInPictureButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-picture-in-picture-button', '[class]': 'computedClass()' },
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
        <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
        <rect width="10" height="7" x="12" y="13" rx="2" />
      </svg>
    </ng-content>
  `,
})
class MediaPlayerPictureInPictureButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      mediaPlayerPictureInPictureButtonClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiMediaPlayerFullscreenButton]',
  hostDirectives: [
    {
      directive: MediaPlayerFullscreenButtonPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'media-player-fullscreen-button', '[class]': 'computedClass()' },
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
        [attr.class]="enterFullscreenIconClassName"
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
        [attr.class]="exitFullscreenIconClassName"
      >
        <path d="M8 3v3a2 2 0 0 1-2 2H3" />
        <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
        <path d="M3 16h3a2 2 0 0 1 2 2v3" />
        <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
      </svg>
    </ng-content>
  `,
})
class MediaPlayerFullscreenButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly enterFullscreenIconClassName = mediaPlayerEnterFullscreenIconClassName
  protected readonly exitFullscreenIconClassName = mediaPlayerExitFullscreenIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      mediaPlayerButtonClassName,
      mediaPlayerFullscreenButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMediaPlayerError]',
  hostDirectives: [{ directive: MediaPlayerErrorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'media-player-error', '[class]': 'computedClass()' },
})
class MediaPlayerError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mediaPlayerErrorClassName, this.userClass()))
}

export {
  MediaPlayer,
  MediaPlayerCaptionsButton,
  MediaPlayerControls,
  MediaPlayerError,
  MediaPlayerFullscreenButton,
  MediaPlayerMedia,
  MediaPlayerMuteButton,
  MediaPlayerPictureInPictureButton,
  MediaPlayerPlayButton,
  MediaPlayerSeek,
  MediaPlayerSeekBuffered,
  MediaPlayerSeekButton,
  MediaPlayerSeekControl,
  MediaPlayerSeekIndicator,
  MediaPlayerSeekThumb,
  MediaPlayerSeekTrack,
  MediaPlayerTime,
  MediaPlayerVolume,
  MediaPlayerVolumeControl,
  MediaPlayerVolumeIndicator,
  MediaPlayerVolumeThumb,
  MediaPlayerVolumeTrack,
}
