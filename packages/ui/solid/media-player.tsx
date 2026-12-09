import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-solid/media-player'
import type {
  MediaPlayerCaptionsButtonProps,
  MediaPlayerControlsProps,
  MediaPlayerErrorProps,
  MediaPlayerFullscreenButtonProps,
  MediaPlayerMediaProps,
  MediaPlayerMuteButtonProps,
  MediaPlayerPictureInPictureButtonProps,
  MediaPlayerPlayButtonProps,
  MediaPlayerRootProps,
  MediaPlayerSeekBufferedProps,
  MediaPlayerSeekButtonProps,
  MediaPlayerSeekProps,
  MediaPlayerSeekThumbProps,
  MediaPlayerTimeProps,
  MediaPlayerVolumeProps,
  MediaPlayerVolumeThumbProps,
} from '@hamur/ui-solid/media-player'
import type {
  SliderControlProps,
  SliderIndicatorProps,
  SliderTrackProps,
} from '@hamur/ui-solid/slider'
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
} from '../styles/media-player.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

const speaker =
  'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z'

const ghostButton = (props: ButtonVariants) =>
  buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' })

// No shadcn item: one name per Base UI part (docs/design/log/media-player.md, decision 64).
function MediaPlayer(props: MediaPlayerRootProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Root
      data-slot="media-player"
      class={cn(mediaPlayerClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerMedia(props: MediaPlayerMediaProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Media
      data-slot="media-player-media"
      class={cn(mediaPlayerMediaClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerControls(props: MediaPlayerControlsProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Controls
      data-slot="media-player-controls"
      class={cn(mediaPlayerControlsClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerPlayButton(props: MediaPlayerPlayButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.PlayButton
      data-slot="media-player-play-button"
      class={cn(
        ghostButton(props),
        mediaPlayerButtonClassName,
        mediaPlayerPlayButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={mediaPlayerPlayIconClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
          <SvgIcon class={mediaPlayerPauseIconClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
        </>
      )}
    </MediaPlayerPrimitive.PlayButton>
  )
}

function MediaPlayerSeekButton(props: MediaPlayerSeekButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.SeekButton
      data-slot="media-player-seek-button"
      class={cn(ghostButton(props), mediaPlayerButtonClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (props.amount !== undefined && props.amount < 0 ? (
          <SvgIcon>
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </SvgIcon>
        ) : (
          <SvgIcon>
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </SvgIcon>
        ))}
    </MediaPlayerPrimitive.SeekButton>
  )
}

function MediaPlayerSeek(props: MediaPlayerSeekProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Seek
      data-slot="media-player-seek"
      class={cn(mediaPlayerSeekClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerSeekControl(props: SliderControlProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.SeekControl
      data-slot="media-player-seek-control"
      class={cn(mediaPlayerSliderControlClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerSeekTrack(props: SliderTrackProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.SeekTrack
      data-slot="media-player-seek-track"
      class={cn(mediaPlayerSliderTrackClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerSeekBuffered(props: MediaPlayerSeekBufferedProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.SeekBuffered
      data-slot="media-player-seek-buffered"
      class={cn(mediaPlayerSeekBufferedClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerSeekIndicator(props: SliderIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.SeekIndicator
      data-slot="media-player-seek-indicator"
      class={cn(mediaPlayerSliderIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerSeekThumb(props: MediaPlayerSeekThumbProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.SeekThumb
      data-slot="media-player-seek-thumb"
      class={cn(mediaPlayerSliderThumbClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerTime(props: MediaPlayerTimeProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Time
      data-slot="media-player-time"
      class={cn(mediaPlayerTimeClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerMuteButton(props: MediaPlayerMuteButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.MuteButton
      data-slot="media-player-mute-button"
      class={cn(
        ghostButton(props),
        mediaPlayerButtonClassName,
        mediaPlayerMuteButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={mediaPlayerVolumeIconClassName}>
            <path d={speaker} />
            <path d="M16 9a5 5 0 0 1 0 6" />
            <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
          </SvgIcon>
          <SvgIcon class={mediaPlayerMutedIconClassName}>
            <path d={speaker} />
            <path d="M22 9 16 15" />
            <path d="M16 9 22 15" />
          </SvgIcon>
        </>
      )}
    </MediaPlayerPrimitive.MuteButton>
  )
}

function MediaPlayerVolume(props: MediaPlayerVolumeProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Volume
      data-slot="media-player-volume"
      class={cn(mediaPlayerVolumeClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerVolumeControl(props: SliderControlProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.VolumeControl
      data-slot="media-player-volume-control"
      class={cn(mediaPlayerSliderControlClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerVolumeTrack(props: SliderTrackProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.VolumeTrack
      data-slot="media-player-volume-track"
      class={cn(mediaPlayerSliderTrackClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerVolumeIndicator(props: SliderIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.VolumeIndicator
      data-slot="media-player-volume-indicator"
      class={cn(mediaPlayerSliderIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerVolumeThumb(props: MediaPlayerVolumeThumbProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.VolumeThumb
      data-slot="media-player-volume-thumb"
      class={cn(mediaPlayerSliderThumbClassName, props.class)}
      {...rest}
    />
  )
}

function MediaPlayerCaptionsButton(props: MediaPlayerCaptionsButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.CaptionsButton
      data-slot="media-player-captions-button"
      class={cn(
        ghostButton(props),
        mediaPlayerButtonClassName,
        mediaPlayerCaptionsButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <rect width="18" height="14" x="3" y="5" rx="2" ry="2" />
          <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
        </SvgIcon>
      )}
    </MediaPlayerPrimitive.CaptionsButton>
  )
}

function MediaPlayerPictureInPictureButton(
  props: MediaPlayerPictureInPictureButtonProps & ButtonVariants,
) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.PictureInPictureButton
      data-slot="media-player-picture-in-picture-button"
      class={cn(
        ghostButton(props),
        mediaPlayerButtonClassName,
        mediaPlayerPictureInPictureButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
          <rect width="10" height="7" x="12" y="13" rx="2" />
        </SvgIcon>
      )}
    </MediaPlayerPrimitive.PictureInPictureButton>
  )
}

function MediaPlayerFullscreenButton(props: MediaPlayerFullscreenButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MediaPlayerPrimitive.FullscreenButton
      data-slot="media-player-fullscreen-button"
      class={cn(
        ghostButton(props),
        mediaPlayerButtonClassName,
        mediaPlayerFullscreenButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={mediaPlayerEnterFullscreenIconClassName}>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </SvgIcon>
          <SvgIcon class={mediaPlayerExitFullscreenIconClassName}>
            <path d="M8 3v3a2 2 0 0 1-2 2H3" />
            <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
            <path d="M3 16h3a2 2 0 0 1 2 2v3" />
            <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
          </SvgIcon>
        </>
      )}
    </MediaPlayerPrimitive.FullscreenButton>
  )
}

function MediaPlayerError(props: MediaPlayerErrorProps) {
  const rest = omit(props, 'class')
  return (
    <MediaPlayerPrimitive.Error
      data-slot="media-player-error"
      class={cn(mediaPlayerErrorClassName, props.class)}
      {...rest}
    />
  )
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
