import { afterEach, describe, it } from 'vitest'
import {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
} from '../../solid/image-compare.tsx'
import { expectImageCompare, expectKeyMoves, label, rootClass } from '../image-compare-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <ImageCompare class={rootClass}>
      <ImageCompareBefore>
        <img src="before.jpg" alt="Before" />
      </ImageCompareBefore>
      <ImageCompareAfter>
        <img src="after.jpg" alt="After" />
      </ImageCompareAfter>
      <ImageCompareDivider />
      <ImageCompareHandle aria-label={label} />
    </ImageCompare>
  )
}

describe('ImageCompare', () => {
  it('renders both layers, the Divider and the Handle with their classes and its range input', async () => {
    await render(() => <Example />)
    expectImageCompare()
  })

  it('moves the position by one step on the Right Arrow key', async () => {
    await render(() => <Example />)
    await expectKeyMoves(interact)
  })
})
