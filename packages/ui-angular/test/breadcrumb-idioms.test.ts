import { NgClass } from '@angular/common'
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { describe, expect, it, vi } from 'vitest'
import { Breadcrumb } from '../src/breadcrumb'
import { flush, render, screen } from './helpers'

const LEVELS = ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb']

describe('Breadcrumb idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot #r="hamurBreadcrumbRoot">
        <ol hamurBreadcrumbList #l="hamurBreadcrumbList">
          <li hamurBreadcrumbItem #i="hamurBreadcrumbItem">
            <a hamurBreadcrumbLink #k="hamurBreadcrumbLink" active href="/">Home</a>
          </li>
          <li hamurBreadcrumbSeparator #s="hamurBreadcrumbSeparator"></li>
          <li hamurBreadcrumbItem>
            <a hamurBreadcrumbLink #n="hamurBreadcrumbLink" href="/docs">Docs</a>
          </li>
          <li hamurBreadcrumbItem>
            <span hamurBreadcrumbPage #p="hamurBreadcrumbPage">Page</span>
            <span hamurBreadcrumbEllipsis #e="hamurBreadcrumbEllipsis"></span>
          </li>
        </ol>
        <output data-testid="out"
          >{{ k.state().active }}|{{ n.state().active }}|{{ json(r.state()) }}|{{
            json(l.state())
          }}|{{ json(i.state()) }}|{{ json(s.state()) }}|{{ json(p.state()) }}|{{
            json(e.state())
          }}</output
        >
      </nav>`,
    })
    class Host {
      json = JSON.stringify
    }
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|false|{}|{}|{}|{}|{}|{}')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Breadcrumb, NgClass],
      template: `<nav
        hamurBreadcrumbRoot
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <ol hamurBreadcrumbList class="list" data-testid="list">
          <li hamurBreadcrumbItem class="item" [attr.data-bound]="color()" data-testid="item">
            <a
              hamurBreadcrumbLink
              class="link"
              href="/"
              target="_blank"
              [style.color]="color()"
              data-testid="link"
              >Home</a
            >
          </li>
          <li hamurBreadcrumbSeparator class="sep" data-testid="separator"></li>
          <li hamurBreadcrumbItem>
            <span hamurBreadcrumbPage class="page" data-testid="page">Page</span>
            <span hamurBreadcrumbEllipsis class="dots" data-testid="ellipsis"></span>
          </li>
        </ol>
      </nav>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b', 'c')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('list')).toHaveClass('list')
    expect(screen.getByTestId('item')).toHaveClass('item')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('link')).toHaveClass('link')
    expect(screen.getByTestId('link')).toHaveAttribute('target', '_blank')
    expect(screen.getByTestId('link')).toHaveAttribute('href', '/')
    expect(screen.getByTestId('separator')).toHaveClass('sep')
    expect(screen.getByTestId('page')).toHaveClass('page')
    expect(screen.getByTestId('ellipsis')).toHaveClass('dots')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('link').style.color).toBe('blue')
    expect(root).toHaveClass('a', 'b', 'c')
  })

  it('names the landmark unless the template names it, and lets labels rename it', async () => {
    const label = signal('Trail')
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot data-testid="default"></nav>
        <nav hamurBreadcrumbRoot [labels]="{ root: 'Path' }" data-testid="labels"></nav>
        <nav
          hamurBreadcrumbRoot
          aria-label="Own"
          [labels]="{ root: 'Path' }"
          data-testid="own"
        ></nav>
        <nav hamurBreadcrumbRoot [attr.aria-label]="label()" data-testid="bound"></nav>
        <h2 id="title">Where</h2>
        <nav hamurBreadcrumbRoot aria-labelledby="title" data-testid="labelledby"></nav>`,
    })
    class Host {
      label = label
    }
    await render(Host)
    expect(screen.getByTestId('default')).toHaveAttribute('aria-label', 'Breadcrumb')
    expect(screen.getByTestId('labels')).toHaveAttribute('aria-label', 'Path')
    expect(screen.getByTestId('own')).toHaveAttribute('aria-label', 'Own')
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-label', 'Trail')
    expect(screen.getByTestId('labelledby')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('labelledby')).toHaveAttribute('aria-labelledby', 'title')
    label.set('Route')
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-label', 'Route')
  })

  it('takes active as a bare attribute, a string and a binding, and an aria-current of the template wins', async () => {
    const active = signal(false)
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <a hamurBreadcrumbLink active href="/a" data-testid="bare">A</a>
        <a hamurBreadcrumbLink active="false" href="/b" data-testid="string">B</a>
        <a hamurBreadcrumbLink [active]="active()" href="/c" data-testid="bound">C</a>
        <a hamurBreadcrumbLink active aria-current="location" href="/d" data-testid="own">D</a>
      </nav>`,
    })
    class Host {
      active = active
    }
    await render(Host)
    expect(screen.getByTestId('bare')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('bare')).toHaveAttribute('data-active')
    expect(screen.getByTestId('bare')).toHaveAttribute('href', '/a')
    expect(screen.getByTestId('string')).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-active')
    expect(screen.getByTestId('own')).toHaveAttribute('aria-current', 'location')
    active.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('bound')).toHaveAttribute('data-active')
  })

  it('applies className and styleFn as functions of the state', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav
        hamurBreadcrumbRoot
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <a
          hamurBreadcrumbLink
          active
          href="/a"
          [className]="linkClass"
          [styleFn]="linkStyle"
          data-testid="on"
          >A</a
        >
        <a
          hamurBreadcrumbLink
          href="/b"
          class="plain"
          [className]="linkClass"
          [styleFn]="linkStyle"
          data-testid="off"
          >B</a
        >
      </nav>`,
    })
    class Host {
      rootClass = () => 'from-fn'
      rootStyle = () => ({ opacity: '0.5' })
      linkClass = (state: { active: boolean }) => (state.active ? 'current' : 'other')
      linkStyle = (state: { active: boolean }) => ({ '--active': state.active ? '1' : '0' })
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'from-fn')
    expect(screen.getByTestId('root').style.opacity).toBe('0.5')
    expect(screen.getByTestId('on')).toHaveClass('current')
    expect(screen.getByTestId('on').style.getPropertyValue('--active')).toBe('1')
    expect(screen.getByTestId('off')).toHaveClass('plain', 'other')
    expect(screen.getByTestId('off').style.getPropertyValue('--active')).toBe('0')
  })

  it('writes the default text of a Separator and an Ellipsis unless the template has content', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList>
          <li hamurBreadcrumbSeparator data-testid="separator"></li>
          <li hamurBreadcrumbSeparator data-testid="own-separator">›</li>
          <li hamurBreadcrumbItem>
            <span hamurBreadcrumbEllipsis data-testid="ellipsis"></span>
            <span hamurBreadcrumbEllipsis data-testid="own-ellipsis"><b>more</b></span>
          </li>
        </ol>
      </nav>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('separator').textContent).toBe('/')
    expect(screen.getByTestId('separator')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('own-separator').textContent).toBe('›')
    expect(screen.getByTestId('ellipsis').textContent).toBe('…')
    expect(screen.getByTestId('ellipsis')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('own-ellipsis').textContent).toBe('more')
  })

  it('renders the Collection from bare attributes, with the entry, the index and the labels', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot [labels]="{ ellipsis: '{count} hidden' }">
        <ol hamurBreadcrumbList data-testid="list">
          <ng-template
            hamurBreadcrumbCollection
            #c="hamurBreadcrumbCollection"
            [items]="levels"
            maxItems="4"
            itemsBeforeCollapse="2"
            itemsAfterCollapse="1"
            let-entry
            let-index="index"
          >
            <li hamurBreadcrumbItem [attr.data-entry]="entry.key + ':' + index">
              @if (entry.type === 'item') {
                {{ entry.item }}
              } @else {
                <button type="button" [attr.aria-label]="entry.label">…</button>
              }
            </li>
          </ng-template>
        </ol>
        <output data-testid="count">{{ levels.length }}</output>
      </nav>`,
    })
    class Host {
      levels = LEVELS
    }
    await render(Host)
    const entries = Array.from(document.querySelectorAll('[data-entry]'))
    expect(entries.map((entry) => entry.getAttribute('data-entry'))).toEqual([
      'item-0:0',
      'item-1:1',
      'ellipsis:2',
      'item-4:3',
    ])
    expect(screen.getByRole('button', { name: '2 hidden' })).toBeInTheDocument()
    expect(entries[3]!.textContent!.trim()).toBe('Breadcrumb')
  })

  it('exposes the entries through exportAs and keeps the elements of kept levels when the items change', async () => {
    const items = signal(['Home', 'Docs', 'Page'])
    @Component({
      imports: [Breadcrumb],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList>
          <ng-template
            hamurBreadcrumbCollection
            #c="hamurBreadcrumbCollection"
            [items]="items()"
            let-entry
          >
            <li hamurBreadcrumbItem [attr.data-key]="entry.key">
              {{ entry.type === 'item' ? entry.item : '' }}
            </li>
          </ng-template>
        </ol>
      </nav>`,
    })
    class Host {
      items = items
    }
    await render(Host)
    const first = document.querySelector('[data-key="item-0"]')!
    const second = document.querySelector('[data-key="item-1"]')!
    items.set(['Home', 'Docs', 'Parts', 'Page'])
    await flush()
    expect(document.querySelector('[data-key="item-0"]')).toBe(first)
    expect(document.querySelector('[data-key="item-1"]')).toBe(second)
    expect(document.querySelectorAll('[data-key]')).toHaveLength(4)
    items.set(['Home'])
    await flush()
    expect(document.querySelector('[data-key="item-0"]')).toBe(first)
    expect(document.querySelectorAll('[data-key]')).toHaveLength(1)
  })

  it('warns once after the render when the kept levels reach maxItems', async () => {
    reset()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList>
          <ng-template hamurBreadcrumbCollection [items]="levels" [maxItems]="2" let-entry>
            <li hamurBreadcrumbItem>{{ entry.key }}</li>
          </ng-template>
        </ol>
      </nav>`,
    })
    class Host {
      levels = LEVELS
    }
    await render(Host)
    await flush()
    const messages = warn.mock.calls.map((call) => String(call[0]))
    expect(messages.filter((message) => message.includes('itemsBeforeCollapse'))).toHaveLength(1)
    warn.mockRestore()
  })

  it('refuses a Collection outside its Root with the Root-context message', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<ol hamurBreadcrumbList>
        <ng-template hamurBreadcrumbCollection [items]="[]" let-entry></ng-template>
      </ol>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/BreadcrumbRootContext is missing/)
  })
})
