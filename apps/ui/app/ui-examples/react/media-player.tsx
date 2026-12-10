import {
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
} from '@/components/ui/media-player'
import captions from '../../../../ui-examples/app/assets/media-player-captions.vtt?no-inline'
import video from '../../../../ui-examples/app/assets/media-player-test-pattern.webm'

export default function MediaPlayerDemo() {
  return (
    <MediaPlayer className="max-w-xl">
      <MediaPlayerMedia src={video} playsInline preload="metadata">
        <track id="en" kind="captions" srcLang="en" label="English" src={captions} />
      </MediaPlayerMedia>
      <MediaPlayerControls>
        <MediaPlayerSeek>
          <MediaPlayerSeekControl>
            <MediaPlayerSeekTrack>
              <MediaPlayerSeekBuffered />
              <MediaPlayerSeekIndicator />
            </MediaPlayerSeekTrack>
            <MediaPlayerSeekThumb />
          </MediaPlayerSeekControl>
        </MediaPlayerSeek>
        <MediaPlayerPlayButton />
        <MediaPlayerSeekButton amount={-10} />
        <MediaPlayerSeekButton amount={10} />
        <MediaPlayerMuteButton />
        <MediaPlayerVolume>
          <MediaPlayerVolumeControl>
            <MediaPlayerVolumeTrack>
              <MediaPlayerVolumeIndicator />
            </MediaPlayerVolumeTrack>
            <MediaPlayerVolumeThumb />
          </MediaPlayerVolumeControl>
        </MediaPlayerVolume>
        <MediaPlayerTime />
        <span aria-hidden="true">/</span>
        <MediaPlayerTime type="duration" />
        <MediaPlayerCaptionsButton />
        <MediaPlayerPictureInPictureButton />
        <MediaPlayerFullscreenButton />
      </MediaPlayerControls>
      <MediaPlayerError />
    </MediaPlayer>
  )
}
