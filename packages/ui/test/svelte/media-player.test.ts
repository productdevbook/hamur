import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../svelte/button'
import { classNames, errorClassName, expectError, expectPlayer } from '../media-player-fixture.ts'
import MediaPlayerFixture from './fixtures/MediaPlayerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('MediaPlayer', () => {
  it('renders the player with the ghost icon buttons, the two sliders and the times', async () => {
    await mount(MediaPlayerFixture)
    await expectPlayer(classNames(buttonVariants))
  })

  it('renders the Error as an alert on a media error', async () => {
    await mount(MediaPlayerFixture)
    await expectError(errorClassName, interact)
  })
})
