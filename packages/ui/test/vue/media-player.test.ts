import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../vue/button'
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
} from '../../vue/media-player'
import { classNames, errorClassName, expectError, expectPlayer } from '../media-player-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const example = () =>
  h(MediaPlayer, { class: 'mt-4' }, () => [
    h(MediaPlayerMedia, { src: 'clip.webm' }, () =>
      h('track', { id: 'en', kind: 'captions', srclang: 'en', label: 'English', src: 'clip.vtt' }),
    ),
    h(MediaPlayerControls, null, () => [
      h(MediaPlayerSeek, null, () =>
        h(MediaPlayerSeekControl, null, () => [
          h(MediaPlayerSeekTrack, null, () => [
            h(MediaPlayerSeekBuffered),
            h(MediaPlayerSeekIndicator),
          ]),
          h(MediaPlayerSeekThumb),
        ]),
      ),
      h(MediaPlayerPlayButton),
      h(MediaPlayerSeekButton, { amount: -10 }),
      h(MediaPlayerSeekButton),
      h(MediaPlayerMuteButton),
      h(MediaPlayerVolume, null, () =>
        h(MediaPlayerVolumeControl, null, () => [
          h(MediaPlayerVolumeTrack, null, () => h(MediaPlayerVolumeIndicator)),
          h(MediaPlayerVolumeThumb),
        ]),
      ),
      h(MediaPlayerTime),
      h(MediaPlayerTime, { type: 'duration' }),
      h(MediaPlayerCaptionsButton),
      h(MediaPlayerPictureInPictureButton),
      h(MediaPlayerFullscreenButton),
    ]),
    h(MediaPlayerError),
  ])

describe('MediaPlayer', () => {
  it('renders the player with the ghost icon buttons, the two sliders and the times', async () => {
    await render(example)
    await expectPlayer(classNames(buttonVariants))
  })

  it('renders the Error as an alert on a media error', async () => {
    await render(example)
    await expectError(errorClassName)
  })
})
