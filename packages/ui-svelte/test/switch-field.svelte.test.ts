import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import SwitchFieldFixture from './fixtures/SwitchFieldFixture.svelte'

const root = (container: HTMLElement) => container.querySelector('[role="switch"]')!

describe('Switch in a Field: `aria-labelledby` through the `fieldLabel` reference', () => {
  const cleanups: (() => void)[] = []
  afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

  async function render(props: { label?: boolean; labelId?: string }) {
    const container = document.createElement('div')
    document.body.append(container)
    const current = $state(props)
    const app = mount(SwitchFieldFixture, { target: container, props: current })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await tick()
    await tick()
    return {
      container,
      async update(next: { label?: boolean; labelId?: string }) {
        Object.assign(current, next)
        await tick()
        await tick()
      },
    }
  }

  it("names the Field label's generated id", async () => {
    const { container } = await render({})
    const label = container.querySelector('label')!
    expect(label.id).not.toBe('')
    expect(root(container).getAttribute('aria-labelledby')).toBe(label.id)
  })

  it("names the author's id on the Field label", async () => {
    const { container } = await render({ labelId: 'author-label' })
    expect(container.querySelector('label')!.id).toBe('author-label')
    expect(root(container).getAttribute('aria-labelledby')).toBe('author-label')
  })

  it('has no `aria-labelledby` in a Field without a label', async () => {
    const { container } = await render({ label: false })
    expect(root(container).hasAttribute('aria-labelledby')).toBe(false)
  })

  it('drops the reference when the label leaves', async () => {
    const view = await render({ labelId: 'author-label' })
    expect(root(view.container).getAttribute('aria-labelledby')).toBe('author-label')
    await view.update({ label: false })
    expect(root(view.container).hasAttribute('aria-labelledby')).toBe(false)
  })
})
