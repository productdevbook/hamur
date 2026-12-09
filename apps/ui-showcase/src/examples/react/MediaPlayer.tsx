import { MediaPlayer } from '@hamur/ui-react/media-player'
import captions from '../../assets/media-player-captions.vtt?no-inline'
import video from '../../assets/media-player-test-pattern.webm'
import { play } from '../play'

export default function MediaPlayerExample() {
  return (
    <MediaPlayer.Root className="media-player" {...play('Root')}>
      <MediaPlayer.Media
        className="media-player-media"
        src={video}
        playsInline
        preload="metadata"
        {...play('Media')}
      >
        <track id="en" kind="captions" srcLang="en" label="English" src={captions} />
      </MediaPlayer.Media>
      <MediaPlayer.Controls className="media-player-controls" {...play('Controls')}>
        <MediaPlayer.Seek className="media-player-seek" {...play('Seek')}>
          <MediaPlayer.SeekControl className="media-player-control" {...play('SeekControl')}>
            <MediaPlayer.SeekTrack className="media-player-track" {...play('SeekTrack')}>
              <MediaPlayer.SeekBuffered
                className="media-player-buffered"
                {...play('SeekBuffered')}
              />
              <MediaPlayer.SeekIndicator
                className="media-player-indicator"
                {...play('SeekIndicator')}
              />
              <MediaPlayer.SeekThumb className="media-player-thumb" {...play('SeekThumb')} />
            </MediaPlayer.SeekTrack>
          </MediaPlayer.SeekControl>
        </MediaPlayer.Seek>
        <MediaPlayer.PlayButton className="media-player-button" {...play('PlayButton')}>
          <svg className="media-player-icon-play" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 4v16l14-8z" />
          </svg>
          <svg className="media-player-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4v16M17 4v16" />
          </svg>
        </MediaPlayer.PlayButton>
        <MediaPlayer.SeekButton
          className="media-player-button"
          amount={-10}
          {...play('SeekButton')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
          </svg>
        </MediaPlayer.SeekButton>
        <MediaPlayer.SeekButton className="media-player-button" amount={10} {...play('SeekButton')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
          </svg>
        </MediaPlayer.SeekButton>
        <MediaPlayer.MuteButton className="media-player-button" {...play('MuteButton')}>
          <svg className="media-player-icon-volume" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4zM16 9a5 5 0 0 1 0 6" />
          </svg>
          <svg className="media-player-icon-muted" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" />
          </svg>
        </MediaPlayer.MuteButton>
        <MediaPlayer.Volume className="media-player-volume" {...play('Volume')}>
          <MediaPlayer.VolumeControl className="media-player-control" {...play('VolumeControl')}>
            <MediaPlayer.VolumeTrack className="media-player-track" {...play('VolumeTrack')}>
              <MediaPlayer.VolumeIndicator
                className="media-player-indicator"
                {...play('VolumeIndicator')}
              />
              <MediaPlayer.VolumeThumb className="media-player-thumb" {...play('VolumeThumb')} />
            </MediaPlayer.VolumeTrack>
          </MediaPlayer.VolumeControl>
        </MediaPlayer.Volume>
        <MediaPlayer.Time className="media-player-time" {...play('Time')} />
        <MediaPlayer.Time className="media-player-time" type="duration" {...play('Time')} />
        <MediaPlayer.CaptionsButton className="media-player-button" {...play('CaptionsButton')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 5h18v14H3zM7 15h4M15 15h2M7 11h2M13 11h4" />
          </svg>
        </MediaPlayer.CaptionsButton>
        <MediaPlayer.PictureInPictureButton
          className="media-player-button"
          {...play('PictureInPictureButton')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 10V4H3v14h7M13 13h8v7h-8z" />
          </svg>
        </MediaPlayer.PictureInPictureButton>
        <MediaPlayer.FullscreenButton className="media-player-button" {...play('FullscreenButton')}>
          <svg className="media-player-icon-enter" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" />
          </svg>
          <svg className="media-player-icon-exit" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3v5H3M16 3v5h5M3 16h5v5M21 16h-5v5" />
          </svg>
        </MediaPlayer.FullscreenButton>
      </MediaPlayer.Controls>
      <MediaPlayer.Error className="media-player-error" {...play('Error')} />
    </MediaPlayer.Root>
  )
}
