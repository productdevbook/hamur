import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Switch } from '../src/switch'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return container
}

function Test(props: { label: boolean }) {
  return (
    <Field.Root>
      {props.label && <Field.Label id="author-label">Notifications</Field.Label>}
      <Switch.Root />
    </Field.Root>
  )
}

describe('Switch in a Field: `aria-labelledby` through the `fieldLabel` reference', () => {
  it("names the Field label's generated id", async () => {
    const container = await render(
      <Field.Root>
        <Field.Label>Notifications</Field.Label>
        <Switch.Root />
      </Field.Root>,
    )
    const label = container.querySelector('label')!
    expect(label.id).not.toBe('')
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    )
  })

  it("names the author's id on the Field label", async () => {
    const container = await render(
      <Field.Root>
        <Field.Label id="author-label">Notifications</Field.Label>
        <Switch.Root />
      </Field.Root>,
    )
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(
      'author-label',
    )
  })

  it("drops the Field label's `aria-labelledby` for an author `aria-label`", async () => {
    const container = await render(
      <Field.Root>
        <Field.Label>Notifications</Field.Label>
        <Switch.Root aria-label="Weekly digest" />
      </Field.Root>,
    )
    const switchElement = container.querySelector('[role="switch"]')!
    expect(switchElement.getAttribute('aria-label')).toBe('Weekly digest')
    expect(switchElement.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('has no `aria-labelledby` in a Field without a label', async () => {
    const container = await render(
      <Field.Root>
        <Switch.Root />
      </Field.Root>,
    )
    expect(container.querySelector('[role="switch"]')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('drops the reference when the label leaves', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    cleanups.push(() => {
      act(() => root.unmount())
      container.remove()
    })
    await act(async () => root.render(<Test label />))
    const switchElement = container.querySelector('[role="switch"]')!
    expect(switchElement.getAttribute('aria-labelledby')).toBe('author-label')
    await act(async () => root.render(<Test label={false} />))
    expect(switchElement.hasAttribute('aria-labelledby')).toBe(false)
  })

  it("names the Field description's id beside the author's own", async () => {
    const container = await render(
      <Field.Root>
        <Switch.Root aria-describedby="external" />
        <Field.Description id="description">Sent once a week</Field.Description>
      </Field.Root>,
    )
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-describedby')).toBe(
      'external description',
    )
  })

  it('hydrates in a Field with a label and a description with no warning', async () => {
    const tree = (
      <Field.Root name="news">
        <Field.Label>News</Field.Label>
        <Switch.Root defaultChecked uncheckedValue="off" />
        <Field.Description>Weekly</Field.Description>
      </Field.Root>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(tree)
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const root = await act(async () => hydrateRoot(container, tree))
    cleanups.push(() => {
      act(() => root.unmount())
      container.remove()
    })
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
    const label = container.querySelector('label')!
    expect(container.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    )
  })

  it('renders the hidden input on the server, unnamed and pinned at zero size', () => {
    const html = renderToString(<Switch.Root />)
    expect(html).toMatch(/<span[^>]* role="switch"[^>]* aria-checked="false"/)
    expect(html).toMatch(/<input[^>]* type="checkbox"/)
    expect(html).toContain('position:fixed')
  })
})
