import { afterEach, describe, expect, it } from 'vitest'
import { AspectRatio } from '../../solid/aspect-ratio.tsx'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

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
    await render(() => <AspectRatio ratio={16 / 9} />)
    expect(slot('aspect-ratio')!.style.getPropertyValue('--ratio')).toBe(String(16 / 9))
    expect(aspectRatioClassName).toContain('aspect-(--ratio)')
  })
})
