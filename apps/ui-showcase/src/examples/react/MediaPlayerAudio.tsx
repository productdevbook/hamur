import { MediaPlayer } from '@hamur/ui-react/media-player'
import tone from '../../assets/media-player-tone.webm'
import { play } from '../play'

export default function MediaPlayerAudioExample() {
  return (
    <MediaPlayer.Root
      className="media-player media-player-audio"
      aria-label="Test tone"
      {...play('Root')}
    >
      <MediaPlayer.Media render={<audio />} src={tone} preload="metadata" {...play('Media')} />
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
        <MediaPlayer.Time className="media-player-time" {...play('Time')} />
        <MediaPlayer.Time className="media-player-time" type="duration" {...play('Time')} />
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
      </MediaPlayer.Controls>
      <MediaPlayer.Error className="media-player-error" {...play('Error')} />
    </MediaPlayer.Root>
  )
}
