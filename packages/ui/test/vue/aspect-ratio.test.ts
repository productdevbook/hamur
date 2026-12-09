import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { AspectRatio } from '../../vue/aspect-ratio'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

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
    await render(() => h(AspectRatio, { ratio: 16 / 9 }))
    expect(slot('aspect-ratio')!.style.getPropertyValue('--ratio')).toBe(String(16 / 9))
    expect(aspectRatioClassName).toContain('aspect-(--ratio)')
  })

  it('keeps a style of its own next to --ratio', async () => {
    await render(() => h(AspectRatio, { ratio: 2, style: { color: 'red' } }))
    const element = slot('aspect-ratio')!
    expect(element.style.getPropertyValue('--ratio')).toBe('2')
    expect(element.style.color).toBe('red')
  })
})
