import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Ref } from '../src/unstable-ref'
import type { RefCallback } from '../src/unstable-ref'
import { flush, render } from './helpers'
import { appMarkup, serverRender } from './ssr/harness'

describe('Ref ([hamurRef])', () => {
  it('calls the callback once with the element, rendered in the document with its content', async () => {
    const seen: Array<{ connected: boolean; text: string | null }> = []
    @Component({
      imports: [Ref],
      template: `<div [hamurRef]="ref" data-testid="host">
        <span>{{ label }}</span>
      </div>`,
    })
    class Host {
      readonly label = 'content'
      readonly ref = (element: HTMLElement | null) => {
        seen.push({ connected: element?.isConnected ?? false, text: element?.textContent ?? null })
      }
    }
    const { container } = await render(Host)
    expect(seen).toEqual([{ connected: true, text: 'content' }])
    await flush()
    expect(seen).toHaveLength(1)
    expect(container.querySelector('[data-testid="host"]')).not.toBe(null)
  })

  it('passes the host element', async () => {
    const ref = vi.fn()
    @Component({ imports: [Ref], template: `<section [hamurRef]="ref"></section>` })
    class Host {
      readonly ref = ref
    }
    const { container } = await render(Host)
    expect(ref).toHaveBeenCalledTimes(1)
    expect(ref.mock.calls[0][0]).toBe(container.querySelector('section'))
  })

  it('runs the returned cleanup when the element goes, without calling the callback with null', async () => {
    const shown = signal(true)
    const cleanup = vi.fn()
    const ref = vi.fn(() => cleanup)
    @Component({
      imports: [Ref],
      template: `@if (shown()) {
        <div [hamurRef]="ref"></div>
      }`,
    })
    class Host {
      readonly shown = shown
      readonly ref = ref
    }
    await render(Host)
    expect(ref).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()
    shown.set(false)
    await flush()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(ref).toHaveBeenCalledTimes(1)
  })

  it('calls a callback without a cleanup with null when the element goes', async () => {
    const shown = signal(true)
    const ref = vi.fn<RefCallback<HTMLElement>>()
    @Component({
      imports: [Ref],
      template: `@if (shown()) {
        <div [hamurRef]="ref"></div>
      }`,
    })
    class Host {
      readonly shown = shown
      readonly ref = ref
    }
    await render(Host)
    expect(ref.mock.calls).toEqual([[expect.any(HTMLDivElement)]])
    shown.set(false)
    await flush()
    expect(ref.mock.calls.at(-1)).toEqual([null])
    expect(ref).toHaveBeenCalledTimes(2)
  })

  it('detaches the old ref and attaches the new one when the bound ref changes', async () => {
    const events: string[] = []
    const first = (element: HTMLElement | null) => {
      events.push(`first ${element ? 'attach' : 'detach'}`)
    }
    const second = () => {
      events.push('second attach')
      return () => events.push('second cleanup')
    }
    const current = signal<RefCallback<HTMLElement>>(first)
    @Component({ imports: [Ref], template: `<div [hamurRef]="current()"></div>` })
    class Host {
      readonly current = current
    }
    const { unmount } = await render(Host)
    expect(events).toEqual(['first attach'])
    current.set(second)
    await flush()
    expect(events).toEqual(['first attach', 'first detach', 'second attach'])
    unmount()
    expect(events).toEqual(['first attach', 'first detach', 'second attach', 'second cleanup'])
  })

  it('does not attach again for a signal the callback reads', async () => {
    const count = signal(0)
    const ref = vi.fn(() => {
      count()
    })
    @Component({ imports: [Ref], template: `<div [hamurRef]="ref">{{ count() }}</div>` })
    class Host {
      readonly count = count
      readonly ref = ref
    }
    await render(Host)
    expect(ref).toHaveBeenCalledTimes(1)
    count.set(1)
    await flush()
    expect(ref).toHaveBeenCalledTimes(1)
  })

  it('sets and clears the current of an object ref', async () => {
    const shown = signal(true)
    const holder: { current: HTMLElement | null } = { current: null }
    @Component({
      imports: [Ref],
      template: `@if (shown()) {
        <p [hamurRef]="holder"></p>
      }`,
    })
    class Host {
      readonly shown = shown
      readonly holder = holder
    }
    const { container } = await render(Host)
    expect(holder.current).toBe(container.querySelector('p'))
    shown.set(false)
    await flush()
    expect(holder.current).toBe(null)
  })

  it('attaches nothing while the bound ref is null', async () => {
    const ref = vi.fn()
    const current = signal<RefCallback<HTMLElement> | null>(null)
    @Component({ imports: [Ref], template: `<div [hamurRef]="current()"></div>` })
    class Host {
      readonly current = current
    }
    await render(Host)
    expect(ref).not.toHaveBeenCalled()
    current.set(ref)
    await flush()
    expect(ref).toHaveBeenCalledTimes(1)
  })

  it('is not called on the server', async () => {
    const ref = vi.fn()
    @Component({
      selector: 'app-root',
      imports: [Ref],
      template: `<div [hamurRef]="ref">server</div>`,
    })
    class Host {
      readonly ref = ref
    }
    const { html, messages } = await serverRender(Host)
    expect(messages).toEqual([])
    expect(appMarkup(html)).toContain('server')
    expect(ref).not.toHaveBeenCalled()
  })
})
