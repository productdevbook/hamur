import { NgClass } from '@angular/common'
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Pagination } from '../src/pagination'
import { flush, render, screen, withState } from './helpers'

const RANGE = `<button hamurPaginationFirst data-testid="first"></button>
  <button hamurPaginationPrevious data-testid="previous"></button>
  <ng-template hamurPaginationCollection let-entry>
    @if (entry.type === 'page') {
      <button hamurPaginationItem [value]="entry.value" data-entry [attr.data-page]="entry.value">{{ entry.value }}</button>
    } @else {
      <span hamurPaginationEllipsis data-entry></span>
    }
  </ng-template>
  <button hamurPaginationNext data-testid="next"></button>
  <button hamurPaginationLast data-testid="last"></button>`

const sequence = () =>
  Array.from(document.querySelectorAll('[data-entry]'))
    .map((entry) => entry.textContent!.trim())
    .join(' ')

describe('Pagination idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        #r="hamurPaginationRoot"
        [totalPages]="5"
        defaultValue="1"
      >
        <button hamurPaginationFirst #f="hamurPaginationFirst"></button>
        <button hamurPaginationPrevious #p="hamurPaginationPrevious"></button>
        <ng-template hamurPaginationCollection #c="hamurPaginationCollection" let-entry>
          @if (entry.type === 'page') {
            <button hamurPaginationItem #i="hamurPaginationItem" [value]="entry.value">
              {{ entry.value }}{{ i.state().active ? '*' : '' }}
            </button>
          }
        </ng-template>
        <button hamurPaginationNext #n="hamurPaginationNext"></button>
        <button hamurPaginationLast #l="hamurPaginationLast"></button>
        <span hamurPaginationValue #v="hamurPaginationValue"></span>
        <select hamurPaginationPageSize #s="hamurPaginationPageSize"></select>
        <output data-testid="out"
          >{{ r.state().disabled }}|{{ f.state().disabled }}|{{ p.state().disabled }}|{{
            n.state().disabled
          }}|{{ l.state().disabled }}|{{ v.values().page }}/{{ v.values().totalPages }}|{{
            v.values().pageSize
          }}|{{ s.state().disabled }}</output
        >
      </nav>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('false|true|true|false|false|1/5|10|false')
    expect(screen.getByRole('button', { name: 'Page 1' }).textContent!.trim()).toBe('1*')
    expect(screen.getByRole('button', { name: 'Page 2' }).textContent!.trim()).toBe('2')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Pagination, NgClass],
      template: `<nav
        hamurPaginationRoot
        [totalPages]="3"
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <button
          hamurPaginationPrevious
          class="prev"
          data-extra="p"
          [attr.data-bound]="color()"
          data-testid="previous"
        ></button>
        <ng-template hamurPaginationCollection let-entry>
          @if (entry.type === 'page') {
            <button hamurPaginationItem class="item" [value]="entry.value" [style.color]="color()">
              {{ entry.value }}
            </button>
          }
        </ng-template>
        <span hamurPaginationValue class="value" data-testid="value"></span>
        <div hamurPaginationStatus class="status" data-testid="status"></div>
        <select hamurPaginationPageSize class="size" data-testid="size"></select>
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
    expect(screen.getByTestId('previous')).toHaveClass('prev')
    expect(screen.getByTestId('previous')).toHaveAttribute('data-extra', 'p')
    expect(screen.getByTestId('previous')).toHaveAttribute('data-bound', 'red')
    expect(screen.getAllByRole('button', { name: /^Page/ })[0]!).toHaveClass('item')
    expect(screen.getAllByRole('button', { name: /^Page/ })[0]!.style.color).toBe('red')
    expect(screen.getByTestId('value')).toHaveClass('value')
    expect(screen.getByTestId('status')).toHaveClass('status')
    expect(screen.getByTestId('size')).toHaveClass('size')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('previous')).toHaveAttribute('data-bound', 'blue')
    expect(root).toHaveClass('a', 'b', 'c')
  })

  it('names the landmark and the controls unless the template names them', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="5" defaultValue="3" data-testid="default">
          <button hamurPaginationFirst></button>
          <button hamurPaginationPrevious aria-label="Back" data-testid="previous"></button>
          <button hamurPaginationItem [value]="3" data-testid="item"></button>
          <button
            hamurPaginationItem
            [value]="4"
            aria-labelledby="t"
            data-testid="labelled"
          ></button>
          <button hamurPaginationNext></button>
          <button hamurPaginationLast></button>
          <select hamurPaginationPageSize data-testid="size"></select>
        </nav>
        <span id="t">Four</span>
        <nav
          hamurPaginationRoot
          [totalPages]="5"
          [labels]="{ root: 'Pages', next: 'Onward' }"
          data-testid="labels"
        >
          <button hamurPaginationNext data-testid="onward"></button>
        </nav>
        <nav hamurPaginationRoot aria-label="Own" [totalPages]="5" data-testid="own"></nav>
        <nav
          hamurPaginationRoot
          aria-labelledby="t"
          [totalPages]="5"
          data-testid="labelledby"
        ></nav>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('default')).toHaveAttribute('aria-label', 'Pagination')
    expect(screen.getByTestId('previous')).toHaveAttribute('aria-label', 'Back')
    expect(screen.getByTestId('item')).toHaveAttribute('aria-label', 'Page 3')
    expect(screen.getByTestId('item')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('size')).toHaveAttribute('aria-label')
    expect(screen.getByTestId('labels')).toHaveAttribute('aria-label', 'Pages')
    expect(screen.getByTestId('onward')).toHaveAttribute('aria-label', 'Onward')
    expect(screen.getByTestId('own')).toHaveAttribute('aria-label', 'Own')
    expect(screen.getByTestId('labelledby')).not.toHaveAttribute('aria-label')
  })

  it('applies className and styleFn as functions of the state', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        disabled
        [totalPages]="3"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <ng-template hamurPaginationCollection let-entry>
          @if (entry.type === 'page') {
            <button
              hamurPaginationItem
              [value]="entry.value"
              [className]="itemClass"
              [styleFn]="itemStyle"
            >
              {{ entry.value }}
            </button>
          }
        </ng-template>
      </nav>`,
    })
    class Host {
      rootClass = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      rootStyle = (state: { disabled: boolean }) => ({ '--d': state.disabled ? '1' : '0' })
      itemClass = withState((state: { active: boolean }) => (state.active ? 'current' : 'other'))
      itemStyle = withState((state: { active: boolean }) => ({ '--a': state.active ? '1' : '0' }))
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'off')
    expect(root.style.getPropertyValue('--d')).toBe('1')
    expect(root).toHaveAttribute('data-disabled')
    const [one, two] = screen.getAllByRole('button')
    expect(one).toHaveClass('current')
    expect(one!.style.getPropertyValue('--a')).toBe('1')
    expect(two).toHaveClass('other')
  })

  it('reads numeric and boolean inputs as bare attributes and bindings', async () => {
    const hasNext = signal(false)
    @Component({
      imports: [Pagination],
      template: `<nav
          hamurPaginationRoot
          totalPages="20"
          defaultValue="10"
          siblingCount="2"
          boundaryCount="2"
        >
          ${RANGE}
        </nav>
        <nav
          hamurPaginationRoot
          totalPages="20"
          defaultValue="1"
          siblingCount="1"
          fixedItems="false"
          data-testid="loose"
        >
          <ng-template hamurPaginationCollection let-entry>
            @if (entry.type === 'page') {
              <button hamurPaginationItem [value]="entry.value" data-loose>
                {{ entry.value }}
              </button>
            }
          </ng-template>
        </nav>
        <nav hamurPaginationRoot disabled [totalPages]="3" data-testid="disabled">
          <button hamurPaginationNext data-testid="disabled-next"></button>
        </nav>
        <nav hamurPaginationRoot [hasNextPage]="hasNext()">
          <button hamurPaginationNext data-testid="unknown-next"></button>
        </nav>`,
    })
    class Host {
      hasNext = hasNext
    }
    await render(Host)
    expect(sequence()).toBe('1 2 … 8 9 10 11 12 … 19 20')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('disabled-next')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('unknown-next')).toHaveAttribute('aria-disabled', 'true')
    hasNext.set(true)
    await flush()
    expect(screen.getByTestId('unknown-next')).not.toHaveAttribute('aria-disabled')
    expect(document.querySelectorAll('[data-loose]').length).toBeLessThan(8)
  })

  it('takes the page of an Item as a number or a numeric string', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="5" defaultValue="2">
        <button hamurPaginationItem value="2" data-testid="two">2</button>
        <button hamurPaginationItem [value]="3" data-testid="three">3</button>
      </nav>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('two')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('two')).toHaveAttribute('aria-label', 'Page 2')
    expect(screen.getByTestId('three')).toHaveAttribute('aria-label', 'Page 3')
  })

  it('moves uncontrolled, reports the reason and refuses with details.cancel()', async () => {
    const changes = vi.fn()
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        [totalPages]="9"
        defaultValue="4"
        (valueChange)="
          changes($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
      >
        ${RANGE}
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {
      changes = changes
      refuse = false
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('next'))
    expect(changes).toHaveBeenLastCalledWith(5, 'next-press')
    expect(screen.getByTestId('value').textContent).toBe('Page 5 of 9')
    await user.click(screen.getByTestId('previous'))
    expect(changes).toHaveBeenLastCalledWith(4, 'previous-press')
    await user.click(screen.getByTestId('first'))
    expect(changes).toHaveBeenLastCalledWith(1, 'first-press')
    await user.click(screen.getByTestId('last'))
    expect(changes).toHaveBeenLastCalledWith(9, 'last-press')
    await user.click(screen.getByRole('button', { name: 'Page 8' }))
    expect(changes).toHaveBeenLastCalledWith(8, 'item-press')
    component.refuse = true
    changes.mockClear()
    await user.click(screen.getByTestId('first'))
    expect(changes).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('value').textContent).toBe('Page 8 of 9')
    await user.click(screen.getByRole('button', { name: 'Page 8' }))
    expect(changes).toHaveBeenCalledTimes(1)
  })

  it('follows a controlled value and keeps it until the handler takes the change', async () => {
    const page = signal(2)
    @Component({
      imports: [Pagination],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `<nav
        hamurPaginationRoot
        [totalPages]="6"
        [value]="page()"
        (valueChange)="onChange($event.value)"
      >
        ${RANGE}
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {
      page = page
      accept = false
      onChange(value: number) {
        if (this.accept) page.set(value)
      }
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('next'))
    expect(screen.getByTestId('value').textContent).toBe('Page 2 of 6')
    component.accept = true
    await user.click(screen.getByTestId('next'))
    expect(page()).toBe(3)
    expect(screen.getByTestId('value').textContent).toBe('Page 3 of 6')
    page.set(6)
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('Page 6 of 6')
    expect(screen.getByTestId('next')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('last')).toHaveAttribute('aria-disabled', 'true')
  })

  it('keeps a disabled edge control focusable, or natively disabled with focusableWhenDisabled false', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="4" defaultValue="1">
        <button hamurPaginationPrevious data-testid="previous"></button>
        <button hamurPaginationFirst focusableWhenDisabled="false" data-testid="first"></button>
        <button
          hamurPaginationNext
          [focusableWhenDisabled]="false"
          data-testid="next-native"
        ></button>
      </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    const previous = screen.getByTestId('previous')
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    expect(previous).toHaveAttribute('data-disabled')
    expect(previous).not.toBeDisabled()
    expect(screen.getByTestId('first')).toBeDisabled()
    expect(screen.getByTestId('first')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('next-native')).not.toBeDisabled()
    await user.click(previous)
    expect(previous).toHaveFocus()
  })

  it('renders Last only while the number of pages is known', async () => {
    const total = signal<number | undefined>(undefined)
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="total()" [itemCount]="count()">
        <button hamurPaginationLast data-testid="last"></button>
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {
      total = total
      count = signal<number | undefined>(undefined)
    }
    const { component } = await render(Host)
    expect(screen.queryByTestId('last')).toBe(null)
    expect(screen.getByTestId('value').textContent).toBe('Page 1')
    total.set(7)
    await flush()
    expect(screen.getByTestId('last')).toBeInTheDocument()
    total.set(undefined)
    component.count.set(41)
    await flush()
    expect(screen.getByTestId('last')).toBeInTheDocument()
    expect(screen.getByTestId('value').textContent).toBe('Page 1 of 5')
  })

  it('gives one tab stop in roving mode, moves with the arrows, Home and End, and wraps unless loopFocus is false', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav
          hamurPaginationRoot
          [totalPages]="3"
          defaultValue="2"
          focusMode="roving"
          data-testid="root"
        >
          ${RANGE}
        </nav>
        <nav
          hamurPaginationRoot
          [totalPages]="3"
          defaultValue="1"
          focusMode="roving"
          [loopFocus]="false"
          data-testid="still"
        >
          <button hamurPaginationFirst data-testid="still-first"></button>
          <button hamurPaginationNext data-testid="still-next"></button>
        </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    const controls = () =>
      Array.from(screen.getByTestId('root').querySelectorAll<HTMLElement>('button')).filter(
        (element) => element.getAttribute('tabindex') !== null,
      )
    const stops = controls().filter((element) => element.getAttribute('tabindex') === '0')
    expect(stops).toHaveLength(1)
    expect(stops[0]).toBe(screen.getByRole('button', { name: 'Page 2' }))
    stops[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByTestId('first')).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByTestId('last')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('first')).toHaveFocus()
    screen.getByTestId('still-first').focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('still-first')).toHaveFocus()
  })

  it('reverses the arrows in a right-to-left direction and follows a vertical orientation', async () => {
    @Component({
      imports: [Pagination, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
          <nav hamurPaginationRoot [totalPages]="3" defaultValue="2" focusMode="roving">
            <button hamurPaginationPrevious data-testid="rtl-previous"></button>
            <button hamurPaginationItem [value]="2" data-testid="rtl-two">2</button>
            <button hamurPaginationNext data-testid="rtl-next"></button>
          </nav>
        </div>
        <nav
          hamurPaginationRoot
          [totalPages]="3"
          defaultValue="2"
          focusMode="roving"
          orientation="vertical"
        >
          <button hamurPaginationPrevious data-testid="v-previous"></button>
          <button hamurPaginationItem [value]="2" data-testid="v-two">2</button>
          <button hamurPaginationNext data-testid="v-next"></button>
        </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('rtl-two').focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('rtl-next')).toHaveFocus()
    screen.getByTestId('v-two').focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('v-two')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('v-next')).toHaveFocus()
  })

  it('renders links with getPageHref: href and rel when enabled, role and aria-disabled when not', async () => {
    const changes = vi.fn()
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        [totalPages]="3"
        [getPageHref]="href"
        (valueChange)="changes($event.value)"
      >
        <a hamurPaginationPrevious data-testid="previous"></a>
        <a hamurPaginationItem [value]="2" data-testid="two">2</a>
        <a hamurPaginationNext data-testid="next"></a>
      </nav>`,
    })
    class Host {
      href = (page: number) => `/p/${page}`
      changes = changes
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('two')).toHaveAttribute('href', '/p/2')
    expect(screen.getByTestId('next')).toHaveAttribute('rel', 'next')
    expect(screen.getByTestId('next')).toHaveAttribute('href', '/p/2')
    const previous = screen.getByTestId('previous')
    expect(previous).not.toHaveAttribute('href')
    expect(previous).toHaveAttribute('role', 'link')
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    await user.click(previous)
    expect(changes).not.toHaveBeenCalled()
  })

  it('does not take a modified click on a link, so the browser opens it elsewhere', async () => {
    const changes = vi.fn()
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        [totalPages]="3"
        [getPageHref]="href"
        (valueChange)="changes($event.value)"
      >
        <a hamurPaginationNext data-testid="next"></a>
      </nav>`,
    })
    class Host {
      href = (page: number) => `/p/${page}`
      changes = changes
    }
    const { user } = await render(Host)
    const link = screen.getByTestId('next')
    link.addEventListener('click', (event) => event.preventDefault())
    await user.keyboard('{Control>}')
    await user.click(link)
    await user.keyboard('{/Control}')
    expect(changes).not.toHaveBeenCalled()
    await user.click(link)
    expect(changes).toHaveBeenCalledWith(2)
  })

  it('writes the default text of Value and Ellipsis unless the template or children gives it', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="12" defaultValue="6">
        <span hamurPaginationValue data-testid="default"></span>
        <span hamurPaginationValue data-testid="own">own</span>
        <span hamurPaginationValue [children]="fn" data-testid="fn"></span>
        <span hamurPaginationEllipsis data-testid="ellipsis"></span>
        <span hamurPaginationEllipsis data-testid="own-ellipsis">more</span>
      </nav>`,
    })
    class Host {
      fn = (values: { page: number; totalPages: number | null }) =>
        `${values.page} of ${values.totalPages}`
    }
    await render(Host)
    expect(screen.getByTestId('default').textContent).toBe('Page 6 of 12')
    expect(screen.getByTestId('own').textContent).toBe('own')
    expect(screen.getByTestId('fn').textContent).toBe('6 of 12')
    expect(screen.getByTestId('ellipsis').textContent).toBe('…')
    expect(screen.getByTestId('ellipsis')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('ellipsis')).not.toHaveAttribute('data-position')
    expect(screen.getByTestId('own-ellipsis').textContent).toBe('more')
  })

  it('marks an Ellipsis with its side inside the Collection and keeps the elements of the pages', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="10" defaultValue="5">
        <ng-template hamurPaginationCollection let-entry let-index="index">
          @if (entry.type === 'page') {
            <button hamurPaginationItem [value]="entry.value" data-entry [attr.data-index]="index">
              {{ entry.value }}
            </button>
          } @else {
            <span
              hamurPaginationEllipsis
              #e="hamurPaginationEllipsis"
              data-entry
              [attr.data-side]="e.state().position"
            ></span>
          }
        </ng-template>
        <button hamurPaginationNext data-testid="next"></button>
      </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(sequence()).toBe('1 … 4 5 6 … 10')
    const sides = Array.from(document.querySelectorAll('span[data-entry]'))
    expect(sides.map((span) => span.getAttribute('data-position'))).toEqual(['start', 'end'])
    expect(sides.map((span) => span.getAttribute('data-side'))).toEqual(['start', 'end'])
    expect(document.querySelector('[data-index="2"]')!.textContent!.trim()).toBe('4')
    const six = screen.getByRole('button', { name: 'Page 6' })
    await user.click(screen.getByTestId('next'))
    expect(sequence()).toBe('1 … 5 6 7 … 10')
    expect(screen.getByRole('button', { name: 'Page 6' })).toBe(six)
  })

  it('announces a change in Status, empty at first, with the range when there is an itemCount', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="5" [itemCount]="48" defaultPageSize="10">
        <button hamurPaginationNext data-testid="next"></button>
        <div hamurPaginationStatus data-testid="status"></div>
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    const status = screen.getByTestId('status')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-atomic', 'true')
    expect(status.textContent).toBe('')
    await user.click(screen.getByTestId('next'))
    expect(status.textContent).toMatch(/11/)
    expect(status.textContent).toMatch(/20/)
    expect(screen.getByTestId('value').textContent).toBe('Page 2 of 5')
  })

  it('renders the sizes of PageSize unless the template has options, and moves the page with a size change', async () => {
    const sizes = vi.fn()
    const changes = vi.fn()
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        [itemCount]="100"
        defaultValue="3"
        defaultPageSize="20"
        (valueChange)="changes($event.value, $event.details.reason)"
        (pageSizeChange)="sizes($event.pageSize, $event.details.reason)"
      >
        <select hamurPaginationPageSize [options]="[10, 20, 25]" data-testid="size"></select>
        <select hamurPaginationPageSize data-testid="own">
          <option value="5">5</option>
          <option value="20">20</option>
        </select>
        <select hamurPaginationPageSize data-testid="default"></select>
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {
      sizes = sizes
      changes = changes
    }
    const { user } = await render(Host)
    const size = screen.getByTestId('size') as HTMLSelectElement
    expect(Array.from(size.options, (option) => option.value)).toEqual(['10', '20', '25'])
    expect(size.value).toBe('20')
    expect(
      Array.from((screen.getByTestId('own') as HTMLSelectElement).options, (o) => o.value),
    ).toEqual(['5', '20'])
    expect(
      Array.from((screen.getByTestId('default') as HTMLSelectElement).options, (o) => o.value),
    ).toEqual(['10', '20', '50', '100'])
    expect(size).toHaveAttribute('aria-label')
    await user.selectOptions(size, '10')
    expect(sizes).toHaveBeenCalledWith(10, 'page-size-change')
    expect(changes).toHaveBeenCalledWith(5, 'page-size-change')
    expect(screen.getByTestId('value').textContent).toBe('Page 5 of 10')
  })

  it('keeps the arrow keys of a PageSize in roving mode', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="3" focusMode="roving">
        <button hamurPaginationPrevious data-testid="previous"></button>
        <select hamurPaginationPageSize data-testid="size"></select>
        <button hamurPaginationNext data-testid="next"></button>
      </nav>`,
    })
    class Host {}
    const { user } = await render(Host)
    const size = screen.getByTestId('size')
    size.focus()
    await user.keyboard('{ArrowDown}')
    expect(size).toHaveFocus()
  })

  it('warns once, after the render, for a page out of range', async () => {
    reset()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="3" [value]="9" (valueChange)="(0)">
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('outside 1'))).toHaveLength(1)
    expect(screen.getByTestId('value').textContent).toBe('Page 3 of 3')
    warn.mockRestore()
  })

  it('refuses a Collection outside its Root with the Root-context message', async () => {
    @Component({
      imports: [Pagination],
      template: `<ng-template hamurPaginationCollection let-entry></ng-template>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/PaginationRootContext is missing/)
  })
})
