import { afterEach, describe, it } from 'vitest'
import {
  barClass,
  expectClosed,
  expectNext,
  expectOpens,
  expectViewer,
  photos,
  title,
} from '../lightbox-fixture.ts'
import LightboxFixture from './fixtures/LightboxFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const props = { photos, title, barClass }

describe('Lightbox', () => {
  it('renders the Triggers with their classes and no viewer while closed', async () => {
    await mount(LightboxFixture, props)
    expectClosed()
  })

  it('opens on the pressed Trigger with every part, its classes and its icons', async () => {
    await mount(LightboxFixture, props)
    await expectOpens(interact)
    await expectViewer()
  })

  it('shows the next item on a press of Next', async () => {
    await mount(LightboxFixture, props)
    await expectOpens(interact)
    await expectNext(interact)
  })
})
