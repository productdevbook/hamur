<script lang="ts">
  import { MediaPlayer } from '../../../src/media-player'
</script>

<MediaPlayer.Root>
  <MediaPlayer.Media preload="none" />
  <MediaPlayer.Controls>
    <MediaPlayer.PlayButton />
    <MediaPlayer.SeekButton amount={-10} />
    <MediaPlayer.Seek>
      <MediaPlayer.SeekControl>
        <MediaPlayer.SeekTrack>
          <MediaPlayer.SeekBuffered />
          <MediaPlayer.SeekIndicator />
          <MediaPlayer.SeekThumb />
        </MediaPlayer.SeekTrack>
      </MediaPlayer.SeekControl>
    </MediaPlayer.Seek>
    <MediaPlayer.Time />
    <MediaPlayer.Time type="duration" />
    <MediaPlayer.MuteButton />
    <MediaPlayer.Volume>
      <MediaPlayer.VolumeControl>
        <MediaPlayer.VolumeTrack>
          <MediaPlayer.VolumeIndicator />
          <MediaPlayer.VolumeThumb />
        </MediaPlayer.VolumeTrack>
      </MediaPlayer.VolumeControl>
    </MediaPlayer.Volume>
    <MediaPlayer.CaptionsButton />
    <MediaPlayer.FullscreenButton />
  </MediaPlayer.Controls>
  <MediaPlayer.Error />
</MediaPlayer.Root>
