import { beforeEach, describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import {
  Basic,
  button,
  focus,
  media,
  ported,
  press,
  pressKey,
  root,
  useFakeMedia,
  volume,
  volumeInput,
} from './fixtures'

/**
 * Row 29 of decision 64 (`docs/design/log/media-player.md`): dom checks once per document whether
 * `volume` can be set, so these tests need a document where it never could. The fake makes the
 * setter do nothing (iOS) before the first player of this file mounts; the main suite's document
 * keeps a writable volume.
 */
describe.skipIf(!ported)('<MediaPlayer /> where the volume cannot be set', () => {
  const { render } = createRenderer()
  const environment = useFakeMedia()
  const fake = () => environment().of(media())

  beforeEach(() => {
    environment().set({ volumeWritable: false })
  })

  it('disables the Volume with data-unavailable', async () => {
    await render(<Basic />)
    await fake().load()

    expect(volume()).toHaveAttribute('data-unavailable')
    expect(volumeInput()).toBeDisabled()
  })

  it('keeps the MuteButton', async () => {
    await render(<Basic />)
    await fake().load()

    await press(button('mute'))

    expect(button('mute')).not.toHaveAttribute('aria-disabled')
    expect(media().muted).toBe(true)
  })

  it('neither handles nor prevents the volume keys', async () => {
    await render(<Basic />)
    await fake().load()
    await focus(root())

    const notPrevented = await pressKey(root(), 'ArrowUp')

    expect(notPrevented).toBe(true)
    expect(fake().callsOf('volume')).toEqual([])
  })
})
