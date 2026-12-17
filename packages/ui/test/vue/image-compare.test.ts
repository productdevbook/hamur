import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
} from '../../vue/image-compare'
import { expectImageCompare, expectKeyMoves, label, rootClass } from '../image-compare-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const example = () =>
  h(ImageCompare, { class: rootClass }, () => [
    h(ImageCompareBefore, null, () => h('img', { src: 'before.jpg', alt: 'Before' })),
    h(ImageCompareAfter, null, () => h('img', { src: 'after.jpg', alt: 'After' })),
    h(ImageCompareDivider),
    h(ImageCompareHandle, { 'aria-label': label }),
  ])

describe('ImageCompare', () => {
  it('renders both layers, the Divider and the Handle with their classes and its range input', async () => {
    await render(example)
    expectImageCompare()
  })

  it('moves the position by one step on the Right Arrow key', async () => {
    await render(example)
    await expectKeyMoves()
  })
})
