import { Component, ElementRef, afterNextRender, viewChild } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SkipNavLink } from '../src/skip-nav-link'
import { fireEvent, flush, render, screen } from './helpers'

afterEach(() => {
  document.head.querySelectorAll('base').forEach((base) => base.remove())
  window.history.replaceState(null, '', window.location.pathname)
})

describe('SkipNavLink smoke', () => {
  it('hides the link, reveals it on focus and moves the focus to the target on click', async () => {
    @Component({
      imports: [SkipNavLink],
      template: `<a hamurSkipNavLink data-testid="skip">Skip to main content</a>
        <main id="main-content" data-testid="main"><h1>Title</h1></main>`,
    })
    class Host {}
    await render(Host)
    const skip = screen.getByTestId('skip')
    expect(skip).toHaveAttribute('href', '#main-content')
    expect(skip).not.toHaveAttribute('baseskipnavlink')
    expect(skip.style.clipPath).toBe('inset(50%)')
    expect(skip).not.toHaveAttribute('data-revealed')

    skip.focus()
    await flush()
    expect(skip).toHaveAttribute('data-revealed', '')
    expect(skip.style.clipPath).toBe('')

    expect(await fireEvent.click(skip)).toBe(false)
    expect(screen.getByTestId('main')).toHaveFocus()
    expect(screen.getByTestId('main')).toHaveAttribute('tabindex', '-1')
    expect(window.location.hash).toBe('')
  })

  it('replaces the app href, honours targetId and lets the app click run first', async () => {
    const calls: string[] = []
    @Component({
      imports: [SkipNavLink],
      template: `<a
          hamurSkipNavLink
          href="/elsewhere"
          targetId="search"
          data-testid="skip"
          (click)="onClick($event)"
          >Skip</a
        >
        <div id="search" data-testid="search">Search</div>`,
    })
    class Host {
      onClick(event: any) {
        calls.push(document.activeElement === document.body ? 'before' : 'after')
        event.preventBaseUIHandler()
      }
    }
    await render(Host)
    const skip = screen.getByTestId('skip')
    expect(skip).toHaveAttribute('href', '#search')
    const search = screen.getByTestId('search')
    expect(search).not.toHaveAttribute('tabindex')
    expect(search).not.toHaveFocus()
    await fireEvent.click(skip)
    expect(calls).toEqual(['before'])
    expect(search).not.toHaveAttribute('tabindex')
    expect(search).not.toHaveFocus()
  })

  it('moves the focus under a <base href> where the browser would leave the page', async () => {
    const base = document.createElement('base')
    base.href = 'http://localhost/app/'
    document.head.append(base)
    @Component({
      imports: [SkipNavLink],
      template: `<a hamurSkipNavLink data-testid="skip">Skip</a>
        <main id="main-content" data-testid="main"></main>`,
    })
    class Host {}
    await render(Host)
    const skip = screen.getByTestId('skip') as HTMLAnchorElement
    expect(skip.href).toBe('http://localhost/app/#main-content')
    expect(await fireEvent.click(skip)).toBe(false)
    expect(screen.getByTestId('main')).toHaveFocus()
  })

  it('keeps the link revealed while a pointer is pressed on it', async () => {
    @Component({
      imports: [SkipNavLink],
      template: `<a hamurSkipNavLink data-testid="skip">Skip</a>`,
    })
    class Host {}
    await render(Host)
    const skip = screen.getByTestId('skip')
    await fireEvent.pointerDown(skip)
    await flush()
    expect(skip).toHaveAttribute('data-revealed', '')
    await fireEvent.pointerUp(skip)
    await flush()
    expect(skip).not.toHaveAttribute('data-revealed')
  })

  it('warns and leaves the click to the browser when the target is missing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [SkipNavLink],
      template: `<a hamurSkipNavLink targetId="nowhere" data-testid="skip">Skip</a>`,
    })
    class Host {}
    await render(Host)
    expect(await fireEvent.click(screen.getByTestId('skip'))).toBe(true)
    expect([...error.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('"nowhere"')
  })

  it('is revealed at mount when it already has focus', async () => {
    @Component({
      imports: [SkipNavLink],
      template: `<a hamurSkipNavLink #skip data-testid="skip">Skip</a>`,
    })
    class Host {
      readonly skip = viewChild.required<ElementRef<HTMLElement>>('skip')
      constructor() {
        afterNextRender({ earlyRead: () => this.skip().nativeElement.focus() })
      }
    }
    await render(Host)
    const skip = screen.getByTestId('skip')
    expect(skip).toHaveFocus()
    expect(skip).toHaveAttribute('data-revealed', '')
  })
})
