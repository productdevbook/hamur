import { createApp, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Checkbox } from '../src/checkbox'
import { Field } from '../src/field'
import { Radio } from '../src/radio'
import { Switch } from '../src/switch'
import { renderToString } from './upstream/helpers'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(tree: () => any) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: tree })
  app.mount(container)
  await nextTick()
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

describe('Switch in a Field: `aria-labelledby` through the `fieldLabel` reference', () => {
  it("names the Field label's generated id", async () => {
    const container = await render(() =>
      h(Field.Root, null, () => [h(Field.Label, null, () => 'Notifications'), h(Switch.Root)]),
    )
    const label = container.querySelector('label')!
    expect(label.id).not.toBe('')
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    )
  })

  it("names the author's id on the Field label", async () => {
    const container = await render(() =>
      h(Field.Root, null, () => [
        h(Field.Label, { id: 'author-label' }, () => 'Notifications'),
        h(Switch.Root),
      ]),
    )
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(
      'author-label',
    )
  })

  it('has no `aria-labelledby` in a Field without a label', async () => {
    const container = await render(() => h(Field.Root, null, () => h(Switch.Root)))
    expect(container.querySelector('[role="switch"]')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('drops the reference when the label leaves', async () => {
    const label = ref(true)
    const container = await render(() =>
      h(Field.Root, null, () => [
        label.value ? h(Field.Label, { id: 'author-label' }, () => 'Notifications') : null,
        h(Switch.Root),
      ]),
    )
    const element = container.querySelector('[role="switch"]')!
    expect(element.getAttribute('aria-labelledby')).toBe('author-label')
    label.value = false
    await nextTick()
    expect(element.hasAttribute('aria-labelledby')).toBe(false)
  })

  it("names the Field description's id beside the author's own", async () => {
    const container = await render(() =>
      h(Field.Root, null, () => [
        h(Switch.Root, { 'aria-describedby': 'external' }),
        h(Field.Description, { id: 'description' }, () => 'Sent once a week'),
      ]),
    )
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-describedby')).toBe(
      'external description',
    )
  })
})

const controls: [string, any][] = [
  ['Switch', Switch.Root],
  ['Checkbox', Checkbox.Root],
  ['Radio', Radio.Root],
]

describe.each(controls)('%s with `nativeButton` in a native label', (_, Root) => {
  const root = (id?: string) =>
    h(Root, { id, value: 'news', nativeButton: true, render: h('button') })

  it.each([
    ['around it', () => h('label', null, ['Notifications', root()])],
    [
      'pointing at it with `for`',
      () => h('div', null, [h('label', { for: 'news' }, 'Notifications'), root('news')]),
    ],
  ])('is named by a label %s in the server markup', async (_label, tree) => {
    const { container, hydrate } = await renderToString(tree)
    const label = container.querySelector('label')!
    const button = container.querySelector('button')!
    const { id } = button
    const expectNamed = () => {
      expect(label.control).toBe(button)
      expect(button.id).toBe(id)
      expect(button.hasAttribute('aria-labelledby')).toBe(false)
      expect(button.hasAttribute('aria-label')).toBe(false)
    }
    expect(id).not.toBe('')
    expectNamed()

    await hydrate()

    expect(container.querySelector('button')).toBe(button)
    expectNamed()
  })
})
