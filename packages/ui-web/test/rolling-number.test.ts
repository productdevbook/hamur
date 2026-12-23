import { afterEach, describe, expect, it, vi } from 'vitest'
import { builders } from './ssr-html/builders'

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('RollingNumber server markup', () => {
  const slots = (name: string) => [
    ...document.querySelectorAll(`[data-slot="rolling-number-${name}"]`),
  ]

  it('leaves nothing of the server’s number in a runtime locale that has no separator', () => {
    const NumberFormat = Intl.NumberFormat
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(function format(
      locales?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions,
    ) {
      return new NumberFormat(locales ?? 'es-ES', options)
    } as never)
    const template = document.createElement('template')
    template.innerHTML = builders['rolling-number'].markup({ value: 1234 })
    const [written] = template.content.querySelectorAll('[data-slot="rolling-number-digit"]')
    expect(template.content.textContent).toBe('1,2341,234')

    document.body.append(template.content)

    expect(slots('digit')[0]).toBe(written)
    expect(slots('value').map((element) => element.textContent)).toEqual(['1234'])
    expect(slots('display').map((element) => element.textContent)).toEqual(['1234'])
  })
})

describe('RollingNumber parts', () => {
  it('does not restart the digits that still roll when one has left', async () => {
    document.body.innerHTML = `<style>
        [data-slot='rolling-number-glyph'] { transition: opacity 60s }
        [data-starting-style], [data-ending-style] { opacity: 0 }
      </style>
      <hamur-rolling-number locale="en-US" value="100"></hamur-rolling-number>`
    const root = document.querySelector('hamur-rolling-number')!
    const running = () => root.getAnimations({ subtree: true })
    root.setAttribute('value', '99')
    await vi.waitFor(() => expect(running()).toHaveLength(5))
    const [leaving, ...rolling] = running().sort((a, b) => {
      const [first, second] = [a, b].map(({ effect }) => (effect as KeyframeEffect).target!)
      return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    })

    leaving.finish()
    await vi.waitFor(() => expect(root.lastElementChild!.textContent).toBe('0909'))

    expect(running()).toHaveLength(4)
    for (const animation of rolling) expect(running()).toContain(animation)
  })
})
