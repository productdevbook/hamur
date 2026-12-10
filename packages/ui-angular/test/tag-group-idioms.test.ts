import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { TagGroup } from '../src/tag-group'
import { flush, render, screen, waitFor, withState } from './helpers'

const root = () => screen.getByTestId('root')

describe('TagGroup idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [TagGroup],
      template: `<div
          hamurTagGroupRoot
          #r="hamurTagGroupRoot"
          aria-label="Filters"
          selectable
          multiple
        >
          <div hamurTagGroupTag #t="hamurTagGroupTag" value="a" data-testid="a">
            <div hamurTagGroupTagContent>
              <span hamurTagGroupTagText></span>
              <button hamurTagGroupTagRemove #m="hamurTagGroupTagRemove">x</button>
            </div>
          </div>
        </div>
        <output data-testid="out"
          >{{ r.state().selectable }}|{{ r.state().multiple }}|{{ r.state().empty }}|{{
            t.state().selected
          }}|{{ t.state().removable }}|{{ m.state().disabled }}</output
        >`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|true|false|false|true|true')
    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('out').textContent).toBe('true|true|false|true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [TagGroup, NgClass],
      template: `<div
          hamurTagGroupRoot
          aria-label="Filters"
          class="a"
          [class.b]="true"
          [ngClass]="{ c: true }"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <div
            hamurTagGroupTag
            value="a"
            class="t1"
            [class.t2]="true"
            [style.color]="color()"
            data-extra="tag"
            [attr.data-bound]="color()"
            data-testid="tag"
          >
            <div
              hamurTagGroupTagContent
              class="c1"
              [style.color]="color()"
              data-extra="content"
              data-testid="content"
            >
              <span
                hamurTagGroupTagText
                class="x1"
                [style.color]="color()"
                data-extra="text"
                data-testid="text"
              ></span>
              <button
                hamurTagGroupTagRemove
                class="m1"
                [style.color]="color()"
                data-extra="remove"
                aria-describedby="hint"
                data-testid="remove"
              >
                x
              </button>
            </div>
          </div>
        </div>
        <div hamurTagGroupRoot aria-label="Empty" data-testid="none">
          <div
            hamurTagGroupEmpty
            class="e1"
            [style.color]="color()"
            data-extra="empty"
            data-testid="empty"
          >
            none
          </div>
        </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b', 'c')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(root()).toHaveAttribute('aria-label', 'Filters')
    const tag = screen.getByTestId('tag')
    expect(tag).toHaveClass('t1', 't2')
    expect(tag).toHaveAttribute('data-extra', 'tag')
    expect(tag).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('content')).toHaveClass('c1')
    expect(screen.getByTestId('content')).toHaveAttribute('data-extra', 'content')
    expect(screen.getByTestId('text')).toHaveClass('x1')
    expect(screen.getByTestId('text')).toHaveAttribute('data-extra', 'text')
    expect(screen.getByTestId('remove')).toHaveClass('m1')
    expect(screen.getByTestId('remove')).toHaveAttribute('data-extra', 'remove')
    expect(screen.getByTestId('remove')).toHaveAttribute('aria-describedby', 'hint')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-extra', 'empty')
    expect(screen.getByTestId('empty').style.color).toBe('red')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(tag.style.color).toBe('blue')
    expect(screen.getByTestId('text').style.color).toBe('blue')
    expect(screen.getByTestId('remove').style.color).toBe('blue')
    expect(screen.getByTestId('empty').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [TagGroup],
      template: `<div
          hamurTagGroupRoot
          aria-label="Filters"
          selectable
          class="own"
          [className]="rootClass"
          [styleFn]="rootStyle"
          data-testid="root"
        >
          <div
            hamurTagGroupTag
            value="a"
            [className]="tagClass"
            [styleFn]="tagStyle"
            data-testid="tag"
          >
            <div hamurTagGroupTagContent [className]="contentClass" data-testid="content">
              <span hamurTagGroupTagText [className]="textClass" data-testid="text"></span>
              <button hamurTagGroupTagRemove [className]="removeClass" data-testid="remove">
                x
              </button>
            </div>
          </div>
        </div>
        <div hamurTagGroupRoot aria-label="Empty">
          <div
            hamurTagGroupEmpty
            [className]="emptyClass"
            [styleFn]="emptyStyle"
            data-testid="empty"
          >
            none
          </div>
        </div>`,
    })
    class Host {
      rootClass = (state: { selectable: boolean }) => (state.selectable ? 'sel' : 'plain')
      rootStyle = (state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' })
      tagClass = withState((state: { selected: boolean }) => (state.selected ? 'on' : 'off'))
      tagStyle = withState((state: { selected: boolean }) => ({
        outlineWidth: state.selected ? '2px' : '0',
      }))
      contentClass = withState((state: { removable: boolean }) => (state.removable ? 'rm' : 'keep'))
      textClass = withState((state: { disabled: boolean }) => (state.disabled ? 'dim' : 'lit'))
      removeClass = withState((state: { disabled: boolean }) => (state.disabled ? 'idle' : 'armed'))
      emptyClass = () => 'blank'
      emptyStyle = () => ({ opacity: '0.25' })
    }
    const { user } = await render(Host)
    expect(root()).toHaveClass('own', 'sel')
    expect(root()).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('tag')).toHaveClass('off')
    expect(screen.getByTestId('content')).toHaveClass('rm')
    expect(screen.getByTestId('text')).toHaveClass('lit')
    expect(screen.getByTestId('remove')).toHaveClass('idle')
    expect(screen.getByTestId('empty')).toHaveClass('blank')
    expect(screen.getByTestId('empty')).toHaveStyle({ opacity: '0.25' })
    await user.click(screen.getByTestId('tag'))
    expect(screen.getByTestId('tag')).toHaveClass('on')
    expect(screen.getByTestId('tag')).not.toHaveClass('off')
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const multiple = signal(false)
    @Component({
      imports: [TagGroup],
      template: `<div
          hamurTagGroupRoot
          aria-label="Filters"
          selectable
          disallowEmptySelection
          loopFocus
          allowMove
          data-testid="root"
        >
          <div hamurTagGroupTag value="a" data-testid="a">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
          </div>
          <div hamurTagGroupTag value="b" disabled data-testid="b">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText label="B"></span></div>
          </div>
          <div hamurTagGroupTag value="c" removable="false" selectable="false" data-testid="c">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
          </div>
        </div>
        <div hamurTagGroupRoot aria-label="Off" disabled data-testid="disabled">
          <div hamurTagGroupTag value="d" data-testid="d">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
          </div>
        </div>
        <div
          hamurTagGroupRoot
          aria-label="Bound"
          [selectable]="true"
          [multiple]="multiple()"
          data-testid="bound"
        >
          <div hamurTagGroupTag value="e">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
          </div>
        </div>`,
    })
    class Host {
      multiple = multiple
    }
    await render(Host)
    expect(root()).toHaveAttribute('data-selectable')
    expect(root()).not.toHaveAttribute('data-multiple')
    expect(root()).toHaveAttribute('role', 'grid')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('a')).toHaveAttribute('draggable', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('data-removable')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('c')).not.toHaveAttribute('data-removable')
    expect(screen.getByTestId('c')).not.toHaveAttribute('aria-selected')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('disabled')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('d')).not.toHaveAttribute('tabindex')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-multiple')
    multiple.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('data-multiple')
    expect(screen.getByTestId('bound')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('emits valueChange and itemMove with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    @Component({
      imports: [TagGroup],
      template: `<div
        hamurTagGroupRoot
        aria-label="Filters"
        selectable
        [defaultValue]="'a'"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        data-testid="root"
      >
        <div hamurTagGroupTag value="a" data-testid="a">
          <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
        </div>
        <div hamurTagGroupTag value="b" data-testid="b">
          <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
        </div>
      </div>`,
    })
    class Host {
      values = values
      refuse = true
    }
    const { user, component } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('b'))
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toBe('b')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'false')
    component.refuse = false
    await user.click(screen.getByTestId('b'))
    expect(values).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
  })

  it('applies a keyboard move on itemMove', async () => {
    const moves = vi.fn()
    @Component({
      imports: [TagGroup],
      template: `<div
        hamurTagGroupRoot
        aria-label="Filters"
        allowMove
        (itemMove)="moves($event.move, $event.details.reason)"
      >
        @for (tag of tags(); track tag) {
          <div hamurTagGroupTag [value]="tag" [attr.data-testid]="'tag-' + tag">
            <div hamurTagGroupTagContent><span hamurTagGroupTagText></span></div>
          </div>
        }
      </div>`,
    })
    class Host {
      moves = moves
      tags = signal(['a', 'b', 'c'])
    }
    const { user } = await render(Host)
    screen.getByTestId('tag-a').focus()
    await user.keyboard('{Control>}x{/Control}{ArrowRight}{Control>}v{/Control}')
    expect(moves).toHaveBeenCalledTimes(1)
    expect(moves.mock.calls[0][0]).toEqual(expect.objectContaining({ items: ['a'], target: 'b' }))
    expect(moves.mock.calls[0][1]).toBe('keyboard')
  })

  it('removes through the onRemove input from the keyboard and from TagRemove', async () => {
    const removed = vi.fn()
    @Component({
      imports: [TagGroup],
      template: `<div
        hamurTagGroupRoot
        aria-label="Filters"
        [onRemove]="onRemove"
        data-testid="root"
      >
        @for (tag of tags(); track tag) {
          <div hamurTagGroupTag [value]="tag" [attr.data-testid]="'tag-' + tag">
            <div hamurTagGroupTagContent>
              <span hamurTagGroupTagText></span>
              <button hamurTagGroupTagRemove [attr.data-testid]="'remove-' + tag">x</button>
            </div>
          </div>
        }
        <div hamurTagGroupEmpty data-testid="empty">none</div>
      </div>`,
    })
    class Host {
      tags = signal(['a', 'b'])
      onRemove = (values: string[], details: { reason: string }) => {
        removed(values, details.reason)
        this.tags.update((tags) => tags.filter((tag) => !values.includes(tag)))
      }
    }
    const { user } = await render(Host)
    expect(screen.queryByTestId('empty')).toBe(null)
    expect(screen.getByTestId('remove-a')).toHaveAttribute('aria-label', 'Remove')
    expect(screen.getByTestId('remove-a')).not.toHaveAttribute('aria-disabled')
    await user.click(screen.getByTestId('remove-a'))
    expect(removed).toHaveBeenCalledWith(['a'], expect.any(String))
    expect(screen.queryByTestId('tag-a')).toBe(null)
    screen.getByTestId('tag-b').focus()
    await user.keyboard('{Delete}')
    expect(removed).toHaveBeenLastCalledWith(['b'], 'keyboard')
    expect(screen.getByTestId('empty')).toBeInTheDocument()
    expect(root()).toHaveAttribute('role', 'group')
    expect(root()).toHaveAttribute('data-empty')
  })

  it('names TagRemove after the text and leaves it focusable but inert without onRemove', async () => {
    @Component({
      imports: [TagGroup],
      template: `<div hamurTagGroupRoot aria-label="Filters" data-testid="root">
        <div hamurTagGroupTag value="a" data-testid="tag">
          <div hamurTagGroupTagContent>
            <span hamurTagGroupTagText id="the-text"></span>
            <button hamurTagGroupTagRemove id="the-remove" data-testid="remove">x</button>
          </div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const remove = screen.getByTestId('remove')
    expect(screen.getByTestId('tag')).toHaveAttribute('aria-labelledby', 'the-text')
    expect(screen.getByTestId('tag')).toHaveAttribute('role', 'row')
    expect(remove).toHaveAttribute('aria-labelledby', 'the-remove the-text')
    expect(remove).toHaveAttribute('aria-disabled', 'true')
    expect(remove).toHaveAttribute('data-disabled')
    expect(document.getElementById('the-text')).toHaveTextContent('a')
  })

  it('writes the text of the value unless the template gives content, and the status region', async () => {
    @Component({
      imports: [TagGroup],
      template: `<div
        hamurTagGroupRoot
        aria-label="Filters"
        [onRemove]="onRemove"
        [labels]="labels"
        data-testid="root"
      >
        <div hamurTagGroupTag value="a" data-testid="a">
          <div hamurTagGroupTagContent>
            <span hamurTagGroupTagText data-testid="plain"></span>
            <button hamurTagGroupTagRemove data-testid="remove">x</button>
          </div>
        </div>
        <div hamurTagGroupTag value="b">
          <div hamurTagGroupTagContent>
            <span hamurTagGroupTagText data-testid="custom">Beta</span>
          </div>
        </div>
      </div>`,
    })
    class Host {
      onRemove = () => {}
      labels = { remove: 'Entfernen' }
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('plain')).toHaveTextContent('a')
    expect(screen.getByTestId('custom')).toHaveTextContent('Beta')
    expect(screen.getByTestId('remove')).toHaveAttribute('aria-label', 'Entfernen')
    const status = root().nextElementSibling as HTMLElement
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status.textContent).toBe('')
    await user.click(screen.getByTestId('remove'))
    await waitFor(() => expect(status).toHaveTextContent('a removed'))
  })

  it('refuses a part outside its Root with the Root-context message', async () => {
    @Component({
      imports: [TagGroup],
      template: `<div hamurTagGroupTag value="a"></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/TagGroupRootContext is missing/)
  })
})
