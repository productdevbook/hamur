import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
} from '../../angular/image-compare/image-compare.ts'
import { expectImageCompare, expectKeyMoves, label, rootClass } from '../image-compare-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [
    ImageCompare,
    ImageCompareAfter,
    ImageCompareBefore,
    ImageCompareDivider,
    ImageCompareHandle,
  ],
  template: `
    <div uiImageCompare [class]="rootClass">
      <div uiImageCompareBefore><img src="before.jpg" alt="Before" /></div>
      <div uiImageCompareAfter><img src="after.jpg" alt="After" /></div>
      <div uiImageCompareDivider></div>
      <div uiImageCompareHandle [aria-label]="label"></div>
    </div>
  `,
})
class Example {
  readonly label = label
  readonly rootClass = rootClass
}

async function press(action: () => void) {
  action()
  await flush()
}

describe('ImageCompare', () => {
  it('renders both layers, the Divider and the Handle with their classes and its range input', async () => {
    await render(Example)
    await flush()
    expectImageCompare()
  })

  it('moves the position by one step on the Right Arrow key', async () => {
    await render(Example)
    await flush()
    await expectKeyMoves(press)
  })
})
