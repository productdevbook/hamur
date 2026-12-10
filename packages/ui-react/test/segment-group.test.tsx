import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Field } from '../src/field'
import { SegmentGroup } from '../src/segment-group'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let warnSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  errorSpy.mockRestore()
  vi.useRealTimers()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return { container, root }
}

function Basic(props: Partial<SegmentGroup.Root.Props<string>>) {
  return (
    <Field.Root name="view">
      <Field.Label nativeLabel={false} render={<div />}>
        View
      </Field.Label>
      <SegmentGroup.Root defaultValue="week" {...props}>
        <SegmentGroup.Indicator data-testid="indicator" />
        <SegmentGroup.Item value="day">Day</SegmentGroup.Item>
        <SegmentGroup.Item value="week">Week</SegmentGroup.Item>
        <SegmentGroup.Item value="month">Month</SegmentGroup.Item>
      </SegmentGroup.Root>
    </Field.Root>
  )
}

function InForm(props: Partial<SegmentGroup.Root.Props<string>>) {
  return (
    <form>
      <Basic {...props} />
      <button type="reset">Reset</button>
    </form>
  )
}

function messages() {
  return warnSpy.mock.calls.map((call) => String(call[0]))
}

function parts(container: Element) {
  const root = container.querySelector('[role="radiogroup"]') as HTMLElement
  const items = Array.from(container.querySelectorAll<HTMLElement>('[role="radio"]'))
  const indicator = container.querySelector<HTMLElement>('[data-testid="indicator"]')
  return { root, items, indicator }
}

describe('SegmentGroup (react-next)', () => {
  it('renders a named radiogroup of radios with their own names and hidden inputs', async () => {
    const { container } = await render(<Basic />)
    const { root, items, indicator } = parts(container)
    const labelId = root.getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)?.textContent).toBe('View')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(items.map((item) => item.tabIndex)).toEqual([-1, 0, -1])
    items.forEach((item) => {
      expect(item.hasAttribute('aria-labelledby')).toBe(false)
      expect(item.getAttribute('data-orientation')).toBe('horizontal')
      const input = item.nextElementSibling as HTMLInputElement
      expect(input.type).toBe('radio')
      expect(input.name).toBe('view')
    })
    const ids = items.map((item) => (item.nextElementSibling as HTMLInputElement).id)
    expect(new Set(ids).size).toBe(3)
    expect(items[1].hasAttribute('data-checked')).toBe(true)
    expect(indicator!.getAttribute('role')).toBe('presentation')
    expect(indicator!.hidden).toBe(true)
    expect(indicator!.getAttribute('data-activation-direction')).toBe('none')
    expect(indicator!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('renders no Indicator while nothing is checked', async () => {
    const { container } = await render(<Basic defaultValue={undefined} />)
    expect(parts(container).indicator).toBeNull()
    expect(parts(container).items.map((item) => item.tabIndex)).toEqual([0, -1, -1])
  })

  it('sets the vertical orientation on every part', async () => {
    const { container } = await render(<Basic orientation="vertical" />)
    const { root, items, indicator } = parts(container)
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    ;[root, indicator!, ...items].forEach((element) => {
      expect(element.getAttribute('data-orientation')).toBe('vertical')
    })
  })

  it('passes the value and the orientation to the state callbacks', async () => {
    const rootClassName = vi.fn(() => 'root')
    const itemClassName = vi.fn(() => 'item')
    const indicatorClassName = vi.fn(() => 'indicator')
    const { container } = await render(
      <Field.Root>
        <SegmentGroup.Root aria-label="View" defaultValue="a" className={rootClassName}>
          <SegmentGroup.Indicator className={indicatorClassName} />
          <SegmentGroup.Item value="a" className={itemClassName}>
            A
          </SegmentGroup.Item>
        </SegmentGroup.Root>
      </Field.Root>,
    )
    expect(rootClassName).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: 'a', orientation: 'horizontal', readOnly: false }),
    )
    expect(itemClassName).toHaveBeenLastCalledWith(
      expect.objectContaining({ checked: true, orientation: 'horizontal' }),
    )
    expect(indicatorClassName).toHaveBeenLastCalledWith({
      value: 'a',
      orientation: 'horizontal',
      activationDirection: 'none',
      resizing: false,
    })
    expect(container.querySelector('.root')).not.toBeNull()
  })

  it('checks an Item on click and reports reason none', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(<Basic onValueChange={onValueChange} />)
    const { items } = parts(container)
    await act(async () => items[2].click())
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('month')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(items[2].getAttribute('aria-checked')).toBe('true')
    await act(async () => items[2].click())
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('keeps the value when the change is canceled', async () => {
    const { container } = await render(<Basic onValueChange={(_, details) => details.cancel()} />)
    const { items } = parts(container)
    await act(async () => items[0].click())
    expect(items[1].getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled value', async () => {
    const { container, root } = await render(<Basic value="day" onValueChange={() => {}} />)
    expect(parts(container).items[0].getAttribute('aria-checked')).toBe('true')
    await act(async () => parts(container).items[2].click())
    expect(parts(container).items[0].getAttribute('aria-checked')).toBe('true')
    await act(async () => root.render(<Basic value="month" onValueChange={() => {}} />))
    expect(parts(container).items[2].getAttribute('aria-checked')).toBe('true')
  })

  describe('form reset', () => {
    it('brings back the default value after the reset algorithms', async () => {
      const onValueChange = vi.fn()
      const { container } = await render(<InForm onValueChange={onValueChange} />)
      const form = container.querySelector('form')!
      await act(async () => parts(container).items[2].click())
      expect(new FormData(form).get('view')).toBe('month')
      onValueChange.mockClear()
      await act(async () => form.reset())
      await act(async () => vi.advanceTimersByTime(0))
      const { items } = parts(container)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('week')
      expect(onValueChange.mock.calls[0][1].reason).toBe('none')
      expect(items[1].getAttribute('aria-checked')).toBe('true')
      expect((items[1].nextElementSibling as HTMLInputElement).checked).toBe(true)
      expect((items[2].nextElementSibling as HTMLInputElement).checked).toBe(false)
      expect(new FormData(form).get('view')).toBe('week')
    })

    it('keeps the value when a reset listener prevents the reset', async () => {
      const onValueChange = vi.fn()
      const { container } = await render(<InForm onValueChange={onValueChange} />)
      const form = container.querySelector('form')!
      await act(async () => parts(container).items[2].click())
      onValueChange.mockClear()
      form.addEventListener('reset', (event) => event.preventDefault())
      await act(async () => form.reset())
      await act(async () => vi.advanceTimersByTime(0))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(parts(container).items[2].getAttribute('aria-checked')).toBe('true')
    })

    it('keeps a controlled value its parent does not change', async () => {
      const onValueChange = vi.fn()
      const { container } = await render(<InForm value="month" onValueChange={onValueChange} />)
      const form = container.querySelector('form')!
      await act(async () => form.reset())
      await act(async () => vi.advanceTimersByTime(0))
      expect(onValueChange.mock.calls[0][0]).toBe('week')
      expect(new FormData(form).get('view')).toBe('month')
    })
  })

  it('renders on the server with a hidden Indicator and hydrates without a warning', async () => {
    const html = renderToString(<Basic />)
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toMatch(/role="presentation"[^>]*hidden=""/)
    expect(html).not.toContain('--active-segment')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <Basic />)
    })
    cleanup = () => {
      act(() => root!.unmount())
      container.remove()
    }
    expect(errorSpy).not.toHaveBeenCalled()
    expect(parts(container).items[1].getAttribute('aria-checked')).toBe('true')
  })

  it('renders the prehydration script on the server with renderBeforeHydration', () => {
    const html = renderToString(
      <SegmentGroup.Root aria-label="View" defaultValue="a">
        <SegmentGroup.Indicator renderBeforeHydration />
        <SegmentGroup.Item value="a">A</SegmentGroup.Item>
      </SegmentGroup.Root>,
    )
    expect(html).toContain('<script>')
    expect(html).toContain('--active-segment-')
  })

  describe('warnings', () => {
    it('warns nothing for a labelled group', async () => {
      await render(<Basic />)
      await act(async () => vi.advanceTimersByTime(0))
      expect(warnSpy).not.toHaveBeenCalled()
    })

    it('warns once a tick after mount when the group has no name', async () => {
      await render(
        <SegmentGroup.Root defaultValue="a">
          <SegmentGroup.Item value="a">A</SegmentGroup.Item>
        </SegmentGroup.Root>,
      )
      expect(warnSpy).not.toHaveBeenCalled()
      await act(async () => vi.advanceTimersByTime(0))
      expect(messages()).toHaveLength(1)
      expect(messages()[0]).toContain('the group has no accessible name')
    })

    it('warns for an icon-only Item without aria-label', async () => {
      await render(
        <SegmentGroup.Root aria-label="Align" defaultValue="left">
          <SegmentGroup.Item value="left" aria-label="Left">
            <svg />
          </SegmentGroup.Item>
          <SegmentGroup.Item value="right">
            <svg />
          </SegmentGroup.Item>
        </SegmentGroup.Root>,
      )
      await act(async () => vi.advanceTimersByTime(0))
      expect(messages()).toHaveLength(1)
      expect(messages()[0]).toContain('"right"')
    })

    it('warns for a controlled value without onValueChange', async () => {
      await render(<Basic value="week" />)
      expect(messages()[0]).toContain('without `onValueChange`')
    })

    it('throws for a part outside its Root', async () => {
      await expect(render(<SegmentGroup.Item value="a">A</SegmentGroup.Item>)).rejects.toThrow(
        'SegmentGroupRootContext is missing',
      )
    })
  })

  it('fires nothing after unmount and works again in Strict Mode', async () => {
    await render(
      <React.StrictMode>
        <SegmentGroup.Root defaultValue="a">
          <SegmentGroup.Indicator />
          <SegmentGroup.Item value="a">A</SegmentGroup.Item>
        </SegmentGroup.Root>
      </React.StrictMode>,
    )
    cleanup?.()
    cleanup = undefined
    await act(async () => vi.advanceTimersByTime(0))
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
