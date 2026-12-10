import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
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
} from '../../angular/media-player/media-player.ts'
import { classNames, errorClassName, expectError, expectPlayer } from '../media-player-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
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
]

const template = `<div uiMediaPlayer [class]="'mt-4'">
  <video uiMediaPlayerMedia src="clip.webm">
    <track id="en" kind="captions" srclang="en" label="English" src="clip.vtt" />
  </video>
  <div uiMediaPlayerControls>
    <div uiMediaPlayerSeek>
      <div uiMediaPlayerSeekControl>
        <div uiMediaPlayerSeekTrack>
          <div uiMediaPlayerSeekBuffered></div>
          <div uiMediaPlayerSeekIndicator></div>
        </div>
        <div uiMediaPlayerSeekThumb></div>
      </div>
    </div>
    <button uiMediaPlayerPlayButton></button>
    <button uiMediaPlayerSeekButton [amount]="-10"></button>
    <button uiMediaPlayerSeekButton></button>
    <button uiMediaPlayerMuteButton></button>
    <div uiMediaPlayerVolume>
      <div uiMediaPlayerVolumeControl>
        <div uiMediaPlayerVolumeTrack>
          <div uiMediaPlayerVolumeIndicator></div>
        </div>
        <div uiMediaPlayerVolumeThumb></div>
      </div>
    </div>
    <time uiMediaPlayerTime></time>
    <time uiMediaPlayerTime type="duration"></time>
    <button uiMediaPlayerCaptionsButton></button>
    <button uiMediaPlayerPictureInPictureButton></button>
    <button uiMediaPlayerFullscreenButton></button>
  </div>
  <div uiMediaPlayerError></div>
</div>`

async function press(action: () => void) {
  action()
  await flush()
}

describe('MediaPlayer', () => {
  it('renders the player with the ghost icon buttons, the two sliders and the times', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectPlayer(classNames(buttonVariants))
  })

  it('renders the Error as an alert on a media error', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectError(errorClassName, press)
  })
})
