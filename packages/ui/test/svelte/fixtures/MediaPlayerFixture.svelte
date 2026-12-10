<script lang="ts">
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
  } from '../../../svelte/media-player'
</script>

<MediaPlayer class="mt-4">
  <MediaPlayerMedia src="clip.webm">
    <track id="en" kind="captions" srclang="en" label="English" src="clip.vtt" />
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
    <MediaPlayerSeekButton />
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
    <MediaPlayerTime type="duration" />
    <MediaPlayerCaptionsButton />
    <MediaPlayerPictureInPictureButton />
    <MediaPlayerFullscreenButton />
  </MediaPlayerControls>
  <MediaPlayerError />
</MediaPlayer>
