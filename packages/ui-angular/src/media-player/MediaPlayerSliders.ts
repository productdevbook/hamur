import { Directive, computed, input } from '@angular/core'
import { getMediaPlayerSeekValueText, getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import type { MediaPlayerChangeReason } from '@hamur/ui-core'
import { getMediaPlayerSeekValues, getMediaPlayerVolumeValues } from '@hamur/ui-dom'
import { sliderPrimitive } from '@hamur/ui-dom/slider'
import { providePrimitive } from '../internals/primitive'
import { SliderRoot, SliderThumb } from '../slider/parts'
import type { SliderRootState, SliderThumbState } from '../slider/parts'
import type { SliderChangeEventDetails } from '../slider/base'
import { wrap } from '../slider/sliderParts'
import type { SliderOverrides } from '../slider/sliderParts'
import { injectMediaPlayerContext } from './mediaPlayerParts'

export interface MediaPlayerSeekState extends SliderRootState {}
export interface MediaPlayerVolumeState extends SliderRootState {}
export interface MediaPlayerSeekThumbState extends SliderThumbState {}
export interface MediaPlayerVolumeThumbState extends SliderThumbState {}

const numberOr = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

const reasonOf = (details: unknown) =>
  (details as SliderChangeEventDetails).reason as MediaPlayerChangeReason

/**
 * The seek bar: Slider's Root with the current time as its value and the duration as its maximum.
 * Disabled until the duration is known and while there is an error. Apply it to a `div`; Slider's
 * `value`, `defaultValue`, `min` and `max` are the media's.
 */
@Directive({
  selector: '[hamurMediaPlayerSeek]',
  exportAs: 'hamurMediaPlayerSeek',
  providers: [providePrimitive(sliderPrimitive)],
})
export class MediaPlayerSeek extends SliderRoot {
  private readonly media = injectMediaPlayerContext('Seek')
  private readonly values = computed(() => getMediaPlayerSeekValues(this.media.snapshot()))

  protected readonly overrides = wrap<SliderOverrides>(this, {
    options: () => ({
      value: this.values().value,
      min: 0,
      max: this.values().max,
      disabled: this.disabled() || this.media.disabled() || !this.values().available,
      name: undefined,
      form: undefined,
      format: undefined,
    }),
    onValueChange: (value, details) => {
      if (!(details as SliderChangeEventDetails).isCanceled) {
        this.media.controller().changeSeek(value as number, reasonOf(details))
      }
    },
    onValueCommitted: (value, details) =>
      this.media.controller().commitSeek(value as number, reasonOf(details)),
  })
}

/**
 * The volume slider: Slider's Root from 0 to 1, at 0 while muted. Disabled with
 * `data-unavailable` where the volume cannot be set. Apply it to a `div`.
 */
@Directive({
  selector: '[hamurMediaPlayerVolume]',
  exportAs: 'hamurMediaPlayerVolume',
  providers: [providePrimitive(sliderPrimitive)],
  host: { '[attr.data-unavailable]': "values().unavailable ? '' : null" },
})
export class MediaPlayerVolume extends SliderRoot {
  /** The granularity with which the volume changes with the arrow keys and a pointer. */
  override readonly step = input<number, unknown>(0.05, {
    transform: numberOr(0.05),
  })
  /** The volume change with Shift and an arrow key, or with Page Up and Page Down. */
  override readonly largeStep = input<number, unknown>(0.1, {
    transform: numberOr(0.1),
  })

  private readonly media = injectMediaPlayerContext('Volume')
  readonly values = computed(() => getMediaPlayerVolumeValues(this.media.snapshot()))

  protected readonly overrides = wrap<SliderOverrides>(this, {
    options: () => ({
      value: this.values().value,
      min: 0,
      max: 1,
      disabled: this.disabled() || this.media.disabled() || this.values().off,
      name: undefined,
      form: undefined,
      format: undefined,
    }),
    onValueChange: (value, details) => {
      if (!(details as SliderChangeEventDetails).isCanceled) {
        this.media
          .controller()
          .changeVolume(
            value as number,
            reasonOf(details),
            (details as SliderChangeEventDetails).event,
          )
      }
    },
  })
}

/**
 * The seek bar's thumb, with a native `<input type="range">` named "Seek" whose value text is
 * "{current} of {duration}". Apply it to a `div`.
 */
@Directive({
  selector: '[hamurMediaPlayerSeekThumb]',
  exportAs: 'hamurMediaPlayerSeekThumb',
})
export class MediaPlayerSeekThumb extends SliderThumb {
  private readonly media = injectMediaPlayerContext('SeekThumb')

  protected readonly inputOverrides = wrap(this, () => {
    const snapshot = this.media.snapshot()
    return {
      'aria-label':
        this.ariaLabel() ?? (this.ariaLabelledBy() ? undefined : this.media.labels().seek),
      'aria-valuetext':
        this.ariaValueText() ??
        getMediaPlayerSeekValueText({
          currentTime: getMediaPlayerSeekValues(snapshot).shownTime,
          duration: snapshot.duration,
          labels: this.media.labels(),
          locale: this.media.locale(),
        }),
    }
  })
}

/**
 * The volume slider's thumb, with a native `<input type="range">` named "Volume" whose value
 * text is the locale's percent, or "Muted". Apply it to a `div`.
 */
@Directive({
  selector: '[hamurMediaPlayerVolumeThumb]',
  exportAs: 'hamurMediaPlayerVolumeThumb',
})
export class MediaPlayerVolumeThumb extends SliderThumb {
  private readonly media = injectMediaPlayerContext('VolumeThumb')

  protected readonly inputOverrides = wrap(this, () => {
    const snapshot = this.media.snapshot()
    return {
      'aria-label':
        this.ariaLabel() ?? (this.ariaLabelledBy() ? undefined : this.media.labels().volume),
      'aria-valuetext':
        this.ariaValueText() ??
        getMediaPlayerVolumeValueText({
          volume: snapshot.volume,
          muted: snapshot.muted,
          labels: this.media.labels(),
          locale: this.media.locale(),
        }),
    }
  })
}
