import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/media-player.tsx'
import { classNames, errorClassName, expectError, expectPlayer } from '../media-player-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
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
  )
}

describe('MediaPlayer', () => {
  it('renders the player with the ghost icon buttons, the two sliders and the times', async () => {
    await render(() => <Example />)
    await expectPlayer(classNames(buttonVariants))
  })

  it('renders the Error as an alert on a media error', async () => {
    await render(() => <Example />)
    await expectError(errorClassName, interact)
  })
})
