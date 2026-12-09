import { createApp, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { Switch } from '../src/switch'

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
