import { afterEach, describe, it } from 'vitest'
import { expectImageCompare, expectKeyMoves, label, rootClass } from '../image-compare-fixture.ts'
import ImageCompareFixture from './fixtures/ImageCompareFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const props = { label, rootClass }

describe('ImageCompare', () => {
  it('renders both layers, the Divider and the Handle with their classes and its range input', async () => {
    await mount(ImageCompareFixture, props)
    expectImageCompare()
  })

  it('moves the position by one step on the Right Arrow key', async () => {
    await mount(ImageCompareFixture, props)
    await expectKeyMoves(interact)
  })
})
