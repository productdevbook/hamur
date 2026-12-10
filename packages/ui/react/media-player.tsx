'use client'

import type * as React from 'react'
import { MediaPlayer as MediaPlayerPrimitive } from '@hamur/ui-react/media-player'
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

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

const speaker =
  'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z'

// No shadcn item: one name per Base UI part (docs/design/log/media-player.md, decision 64).
function MediaPlayer({ className, ...props }: MediaPlayerPrimitive.Root.Props) {
  return (
    <MediaPlayerPrimitive.Root
      data-slot="media-player"
      className={cn(mediaPlayerClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerMedia({ className, ...props }: MediaPlayerPrimitive.Media.Props) {
  return (
    <MediaPlayerPrimitive.Media
      data-slot="media-player-media"
      className={cn(mediaPlayerMediaClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerControls({ className, ...props }: MediaPlayerPrimitive.Controls.Props) {
  return (
    <MediaPlayerPrimitive.Controls
      data-slot="media-player-controls"
      className={cn(mediaPlayerControlsClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerPlayButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.PlayButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.PlayButton
      data-slot="media-player-play-button"
      className={cn(
        buttonVariants({ variant, size }),
        mediaPlayerButtonClassName,
        mediaPlayerPlayButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={mediaPlayerPlayIconClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
          <SvgIcon className={mediaPlayerPauseIconClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
        </>
      )}
    </MediaPlayerPrimitive.PlayButton>
  )
}

function MediaPlayerSeekButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.SeekButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.SeekButton
      data-slot="media-player-seek-button"
      className={cn(buttonVariants({ variant, size }), mediaPlayerButtonClassName, className)}
      {...props}
    >
      {children ??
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

function MediaPlayerSeek({ className, ...props }: MediaPlayerPrimitive.Seek.Props) {
  return (
    <MediaPlayerPrimitive.Seek
      data-slot="media-player-seek"
      className={cn(mediaPlayerSeekClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerSeekControl({ className, ...props }: MediaPlayerPrimitive.SeekControl.Props) {
  return (
    <MediaPlayerPrimitive.SeekControl
      data-slot="media-player-seek-control"
      className={cn(mediaPlayerSliderControlClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerSeekTrack({ className, ...props }: MediaPlayerPrimitive.SeekTrack.Props) {
  return (
    <MediaPlayerPrimitive.SeekTrack
      data-slot="media-player-seek-track"
      className={cn(mediaPlayerSliderTrackClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerSeekBuffered({ className, ...props }: MediaPlayerPrimitive.SeekBuffered.Props) {
  return (
    <MediaPlayerPrimitive.SeekBuffered
      data-slot="media-player-seek-buffered"
      className={cn(mediaPlayerSeekBufferedClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerSeekIndicator({
  className,
  ...props
}: MediaPlayerPrimitive.SeekIndicator.Props) {
  return (
    <MediaPlayerPrimitive.SeekIndicator
      data-slot="media-player-seek-indicator"
      className={cn(mediaPlayerSliderIndicatorClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerSeekThumb({ className, ...props }: MediaPlayerPrimitive.SeekThumb.Props) {
  return (
    <MediaPlayerPrimitive.SeekThumb
      data-slot="media-player-seek-thumb"
      className={cn(mediaPlayerSliderThumbClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerTime({ className, ...props }: MediaPlayerPrimitive.Time.Props) {
  return (
    <MediaPlayerPrimitive.Time
      data-slot="media-player-time"
      className={cn(mediaPlayerTimeClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerMuteButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.MuteButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.MuteButton
      data-slot="media-player-mute-button"
      className={cn(
        buttonVariants({ variant, size }),
        mediaPlayerButtonClassName,
        mediaPlayerMuteButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={mediaPlayerVolumeIconClassName}>
            <path d={speaker} />
            <path d="M16 9a5 5 0 0 1 0 6" />
            <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
          </SvgIcon>
          <SvgIcon className={mediaPlayerMutedIconClassName}>
            <path d={speaker} />
            <path d="M22 9 16 15" />
            <path d="M16 9 22 15" />
          </SvgIcon>
        </>
      )}
    </MediaPlayerPrimitive.MuteButton>
  )
}

function MediaPlayerVolume({ className, ...props }: MediaPlayerPrimitive.Volume.Props) {
  return (
    <MediaPlayerPrimitive.Volume
      data-slot="media-player-volume"
      className={cn(mediaPlayerVolumeClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerVolumeControl({
  className,
  ...props
}: MediaPlayerPrimitive.VolumeControl.Props) {
  return (
    <MediaPlayerPrimitive.VolumeControl
      data-slot="media-player-volume-control"
      className={cn(mediaPlayerSliderControlClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerVolumeTrack({ className, ...props }: MediaPlayerPrimitive.VolumeTrack.Props) {
  return (
    <MediaPlayerPrimitive.VolumeTrack
      data-slot="media-player-volume-track"
      className={cn(mediaPlayerSliderTrackClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerVolumeIndicator({
  className,
  ...props
}: MediaPlayerPrimitive.VolumeIndicator.Props) {
  return (
    <MediaPlayerPrimitive.VolumeIndicator
      data-slot="media-player-volume-indicator"
      className={cn(mediaPlayerSliderIndicatorClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerVolumeThumb({ className, ...props }: MediaPlayerPrimitive.VolumeThumb.Props) {
  return (
    <MediaPlayerPrimitive.VolumeThumb
      data-slot="media-player-volume-thumb"
      className={cn(mediaPlayerSliderThumbClassName, className)}
      {...props}
    />
  )
}

function MediaPlayerCaptionsButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.CaptionsButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.CaptionsButton
      data-slot="media-player-captions-button"
      className={cn(
        buttonVariants({ variant, size }),
        mediaPlayerButtonClassName,
        mediaPlayerCaptionsButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <rect width="18" height="14" x="3" y="5" rx="2" ry="2" />
          <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
        </SvgIcon>
      )}
    </MediaPlayerPrimitive.CaptionsButton>
  )
}

function MediaPlayerPictureInPictureButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.PictureInPictureButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.PictureInPictureButton
      data-slot="media-player-picture-in-picture-button"
      className={cn(
        buttonVariants({ variant, size }),
        mediaPlayerButtonClassName,
        mediaPlayerPictureInPictureButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
          <rect width="10" height="7" x="12" y="13" rx="2" />
        </SvgIcon>
      )}
    </MediaPlayerPrimitive.PictureInPictureButton>
  )
}

function MediaPlayerFullscreenButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: MediaPlayerPrimitive.FullscreenButton.Props & ButtonVariants) {
  return (
    <MediaPlayerPrimitive.FullscreenButton
      data-slot="media-player-fullscreen-button"
      className={cn(
        buttonVariants({ variant, size }),
        mediaPlayerButtonClassName,
        mediaPlayerFullscreenButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={mediaPlayerEnterFullscreenIconClassName}>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </SvgIcon>
          <SvgIcon className={mediaPlayerExitFullscreenIconClassName}>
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

function MediaPlayerError({ className, ...props }: MediaPlayerPrimitive.Error.Props) {
  return (
    <MediaPlayerPrimitive.Error
      data-slot="media-player-error"
      className={cn(mediaPlayerErrorClassName, className)}
      {...props}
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
