import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { LiveAnnouncer, announce } from '../src/live-announcer'
import { flush, render, screen } from './helpers'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const texts = (element: Element) => Array.from(element.children).map((child) => child.textContent)

describe('LiveAnnouncer smoke', () => {
  it('adds the two regions to the host and writes announcements into them', async () => {
    @Component({
      imports: [LiveAnnouncer],
      template: `<div hamurLiveAnnouncer data-testid="announcer"></div>`,
    })
    class Host {}
    await render(Host)
    const host = screen.getByTestId('announcer')
    const [polite, assertive] = Array.from(host.children)

    expect(host).not.toHaveAttribute('baseliveannouncer')
    expect(host.style.clipPath).toBe('inset(50%)')
    expect(host.children).toHaveLength(2)
    expect(polite.getAttribute('role')).toBe('status')
    expect(polite.getAttribute('aria-live')).toBe('polite')
    expect(assertive.getAttribute('role')).toBe('alert')
    expect(assertive.getAttribute('aria-live')).toBe('assertive')

    await wait(250)
    announce('Saved')
    announce('Failed', { politeness: 'assertive' })
    await flush()
    expect(texts(polite)).toEqual(['Saved'])
    expect(texts(assertive)).toEqual(['Failed'])
  })

  it('keeps the regions through a style change and removes them with the host', async () => {
    const shown = signal(true)
    const style = signal(() => ({ color: 'red' }))
    @Component({
      imports: [LiveAnnouncer],
      template: `@if (shown()) {
        <div hamurLiveAnnouncer [styleFn]="style()" data-testid="announcer"></div>
      }`,
    })
    class Host {
      shown = shown
      style = style
    }
    await render(Host)
    const host = screen.getByTestId('announcer')
    const polite = host.children[0]
    expect(host.style.color).toBe('red')

    style.set(() => ({ color: 'blue' }))
    await flush()
    expect(host.style.color).toBe('blue')
    expect(host.children[0]).toBe(polite)
    expect(host.children).toHaveLength(2)

    shown.set(false)
    await flush()
    expect(polite.isConnected).toBe(false)

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    announce('Gone')
    expect(warn).toHaveBeenCalled()
  })

  it('keeps the content of the host after the regions', async () => {
    @Component({
      imports: [LiveAnnouncer],
      template: `<div hamurLiveAnnouncer data-testid="announcer"><span>Hello</span></div>`,
    })
    class Host {}
    await render(Host)
    const host = screen.getByTestId('announcer')

    expect(host.children).toHaveLength(3)
    expect(host.children[0].getAttribute('role')).toBe('status')
    expect(host.children[1].getAttribute('role')).toBe('alert')
    expect(host.children[2].textContent).toBe('Hello')
  })
})
