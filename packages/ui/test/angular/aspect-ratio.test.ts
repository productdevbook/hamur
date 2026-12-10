import { afterEach, describe, expect, it } from 'vitest'
import { AspectRatio } from '../../angular/aspect-ratio/aspect-ratio.ts'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('AspectRatio', () => {
  itRendersParts([
    {
      name: 'AspectRatio',
      imports: [AspectRatio],
      template: `<div uiAspectRatio [ratio]="1" class="mt-7"></div>`,
      slot: 'aspect-ratio',
      tag: 'div',
      className: aspectRatioClassName,
    },
  ])

  it('writes ratio to the --ratio property that aspect-(--ratio) reads', async () => {
    await renderTemplate([AspectRatio], `<div uiAspectRatio [ratio]="16 / 9"></div>`)
    expect(slot('aspect-ratio')!.style.getPropertyValue('--ratio')).toBe(String(16 / 9))
    expect(aspectRatioClassName).toContain('aspect-(--ratio)')
  })

  it('takes ratio as a static attribute', async () => {
    await renderTemplate([AspectRatio], `<div uiAspectRatio ratio="1.5"></div>`)
    expect(slot('aspect-ratio')!.style.getPropertyValue('--ratio')).toBe('1.5')
  })
})
