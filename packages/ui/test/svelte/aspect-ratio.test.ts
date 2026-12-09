import { afterEach, describe, expect, it } from 'vitest'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { AspectRatio } from '../../svelte/aspect-ratio'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('AspectRatio', () => {
  itRendersParts([
    {
      name: 'AspectRatio',
      Component: AspectRatio,
      props: { ratio: 1 },
      slot: 'aspect-ratio',
      tag: 'div',
      className: aspectRatioClassName,
    },
  ])

  it('writes ratio to the --ratio property that aspect-(--ratio) reads', async () => {
    await mount(AspectRatio, { ratio: 16 / 9 })
    expect(slot('aspect-ratio')!.style.getPropertyValue('--ratio')).toBe(String(16 / 9))
    expect(aspectRatioClassName).toContain('aspect-(--ratio)')
  })
})
