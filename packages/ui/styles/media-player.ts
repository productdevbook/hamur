// No shadcn item: hamur's Media Player, with its component ID as slug
// (docs/design/log/media-player.md, decision 64). The player is dark in both themes, as the media
// it frames is; the Controls lie over the foot of a video and stand under an audio element, which
// draws no box.

export const mediaPlayerClassName =
  'group/media-player relative flex w-full flex-col justify-center overflow-hidden rounded-xl bg-black text-white outline-none data-fullscreen:rounded-none data-idle:cursor-none'

export const mediaPlayerMediaClassName =
  'block aspect-video w-full bg-black object-contain group-data-fullscreen/media-player:aspect-auto group-data-fullscreen/media-player:h-full'

export const mediaPlayerControlsClassName =
  'absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-x-1 gap-y-0.5 bg-linear-to-t from-black/80 to-transparent px-2 pt-10 pb-1.5 text-sm transition-opacity duration-200 data-idle:opacity-0 motion-reduce:transition-none group-has-[audio]/media-player:static group-has-[audio]/media-player:bg-none group-has-[audio]/media-player:pt-1.5 group-has-[audio]/media-player:data-idle:opacity-100'

/** The six buttons over `buttonVariants`' ghost `icon-sm`, 32 by 32 CSS pixels, light on the dark player. */
export const mediaPlayerButtonClassName =
  'text-white hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white data-unavailable:hidden dark:hover:bg-white/15'

/** PlayButton's Pause while playing and Play otherwise. */
export const mediaPlayerPlayButtonClassName = 'group/media-player-play'

export const mediaPlayerPlayIconClassName = 'group-data-playing/media-player-play:hidden'

export const mediaPlayerPauseIconClassName = 'hidden group-data-playing/media-player-play:block'

/** MuteButton's VolumeX while muted and Volume2 otherwise. */
export const mediaPlayerMuteButtonClassName = 'group/media-player-mute'

export const mediaPlayerVolumeIconClassName = 'group-data-muted/media-player-mute:hidden'

export const mediaPlayerMutedIconClassName = 'hidden group-data-muted/media-player-mute:block'

/** CaptionsButton and PictureInPictureButton say they are on with a light background. */
export const mediaPlayerCaptionsButtonClassName = 'data-showing:bg-white/20'

export const mediaPlayerPictureInPictureButtonClassName = 'data-picture-in-picture:bg-white/20'

/** FullscreenButton's Minimize while fullscreen and Maximize otherwise. */
export const mediaPlayerFullscreenButtonClassName = 'group/media-player-fullscreen'

export const mediaPlayerEnterFullscreenIconClassName =
  'group-data-fullscreen/media-player-fullscreen:hidden'

export const mediaPlayerExitFullscreenIconClassName =
  'hidden group-data-fullscreen/media-player-fullscreen:block'

export const mediaPlayerSeekClassName = 'basis-full px-1.5'

export const mediaPlayerVolumeClassName = 'w-20 shrink-0 px-1.5 data-unavailable:hidden'

/** The Seek's and the Volume's Control, Track, Indicator and Thumb. */
export const mediaPlayerSliderControlClassName =
  'relative flex h-5 w-full touch-none items-center select-none data-disabled:opacity-50'

export const mediaPlayerSliderTrackClassName =
  'relative h-1 w-full grow overflow-hidden rounded-full bg-white/25 select-none'

export const mediaPlayerSliderIndicatorClassName = 'h-full bg-white select-none'

export const mediaPlayerSliderThumbClassName =
  'block size-3 shrink-0 rounded-full bg-white shadow-sm ring-white/40 transition-[box-shadow] select-none hover:ring-4 has-focus-visible:ring-4 has-focus-visible:outline-hidden'

/** Under the Seek's Indicator, as wide as its inline width. */
export const mediaPlayerSeekBufferedClassName = 'absolute inset-y-0 start-0 bg-white/40'

/** The duration or the time remaining pushes the buttons after it to the inline end. */
export const mediaPlayerTimeClassName =
  'px-1 tabular-nums data-[type=duration]:me-auto data-[type=remaining]:me-auto'

export const mediaPlayerErrorClassName =
  'absolute inset-0 flex items-center justify-center bg-black/80 p-4 text-center text-sm group-has-[audio]/media-player:static'
