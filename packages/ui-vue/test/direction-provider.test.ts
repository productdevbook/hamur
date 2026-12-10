import { createApp, createSSRApp, defineComponent, h, nextTick, ref, useId } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it } from 'vitest'
import { CSPProvider, useCSPContext } from '../src/csp-provider'
import { DirectionProvider, useDirection, useDirectionContext } from '../src/direction-provider'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function mount(render: () => VNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const renders = { direction: 0, csp: 0 }
const DirectionProbe = defineComponent({
  setup() {
    const direction = useDirection()
    const context = useDirectionContext()
    return () => {
      renders.direction += 1
      return h('span', { 'data-direction': direction.value, 'data-provided': Boolean(context) })
    }
  },
})
const CSPProbe = defineComponent({
  setup() {
    const csp = useCSPContext()
    return () => {
      renders.csp += 1
      return h('span', {
        'data-nonce': csp.value.nonce ?? 'none',
        'data-style': String(csp.value.disableStyleElements),
      })
    }
  },
})
const FunctionalProbe = (_: unknown) => h('i', { 'data-direction': useDirection().value })

describe('DirectionProvider: the idioms of the provider before the primitive', () => {
  it('reads ltr outside a provider and reports no provider', () => {
    const container = mount(() => h(DirectionProbe))
    const span = container.querySelector('span')!
    expect(span.getAttribute('data-direction')).toBe('ltr')
    expect(span.getAttribute('data-provided')).toBe('false')
  })

  it('provides rtl, ltr, and ltr for an unset direction, with no element of its own', async () => {
    const direction = ref<'rtl' | 'ltr' | undefined>('rtl')
    const container = mount(() =>
      h(DirectionProvider, { direction: direction.value }, () => h(DirectionProbe)),
    )
    expect(container.innerHTML).not.toContain('<div')
    expect(container.children).toHaveLength(1)
    const span = container.querySelector('span')!
    expect(span.getAttribute('data-direction')).toBe('rtl')
    expect(span.getAttribute('data-provided')).toBe('true')
    direction.value = 'ltr'
    await nextTick()
    expect(span.getAttribute('data-direction')).toBe('ltr')
    direction.value = 'rtl'
    await nextTick()
    direction.value = undefined
    await nextTick()
    expect(span.getAttribute('data-direction')).toBe('ltr')
  })

  it('lets an inner provider replace an outer one, also when it sets no direction', () => {
    const container = mount(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => [
        h(DirectionProvider, { direction: 'ltr' }, () => h(DirectionProbe, { key: 'a' })),
        h(DirectionProvider, null, () => h(DirectionProbe, { key: 'b' })),
        h(DirectionProbe, { key: 'c' }),
      ]),
    )
    const found = [...container.querySelectorAll('span')].map((s) =>
      s.getAttribute('data-direction'),
    )
    expect(found).toEqual(['ltr', 'ltr', 'rtl'])
  })

  it('follows the provider from a functional component read in render', async () => {
    const direction = ref<'rtl' | 'ltr'>('rtl')
    const container = mount(() =>
      h(DirectionProvider, { direction: direction.value }, () => h(FunctionalProbe)),
    )
    expect(container.querySelector('i')!.getAttribute('data-direction')).toBe('rtl')
    direction.value = 'ltr'
    await nextTick()
    expect(container.querySelector('i')!.getAttribute('data-direction')).toBe('ltr')
  })

  it('renders a reader again for the option it read and for no other', async () => {
    const nonce = ref<string | undefined>('a')
    const disable = ref(false)
    mount(() =>
      h(CSPProvider, { nonce: nonce.value, disableStyleElements: disable.value }, () =>
        h(CSPProbe),
      ),
    )
    const before = renders.csp
    nonce.value = 'b'
    await nextTick()
    expect(renders.csp).toBe(before + 1)
    disable.value = true
    await nextTick()
    expect(renders.csp).toBe(before + 2)
    nonce.value = 'b'
    await nextTick()
    expect(renders.csp).toBe(before + 2)
  })

  it('does not renumber the ids of the components below a provider', async () => {
    const IdProbe = defineComponent({
      setup() {
        const id = useId()
        return () => h('b', { id })
      },
    })
    const app = (wrap: boolean) =>
      createSSRApp({
        render: () =>
          wrap
            ? h(DirectionProvider, null, () =>
                h(CSPProvider, null, () => [h(IdProbe), h(DirectionProbe)]),
              )
            : [h(IdProbe), h(DirectionProbe)],
      })
    const ids = async (wrap: boolean) => /id="([^"]+)"/.exec(await renderToString(app(wrap)))?.[1]
    expect(await ids(true)).toBe(await ids(false))
  })
})

describe('CSPProvider: the idioms of the provider before the primitive', () => {
  it('reads no nonce and style elements outside a provider', () => {
    const container = mount(() => h(CSPProbe))
    const span = container.querySelector('span')!
    expect(span.getAttribute('data-nonce')).toBe('none')
    expect(span.getAttribute('data-style')).toBe('false')
  })

  it('replaces an outer provider as a whole', () => {
    const container = mount(() =>
      h(CSPProvider, { nonce: 'outer', disableStyleElements: true }, () => [
        h(CSPProvider, { nonce: 'inner' }, () => h(CSPProbe, { key: 'a' })),
        h(CSPProvider, null, () => h(CSPProbe, { key: 'b' })),
        h(CSPProbe, { key: 'c' }),
      ]),
    )
    const found = [...container.querySelectorAll('span')].map(
      (s) => `${s.getAttribute('data-nonce')}/${s.getAttribute('data-style')}`,
    )
    expect(found).toEqual(['inner/false', 'none/false', 'outer/true'])
  })

  it('renders the nonce on the server', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () => h(CSPProvider, { nonce: 'abc' }, () => h(CSPProbe)),
      }),
    )
    expect(html).toContain('data-nonce="abc"')
  })
})
