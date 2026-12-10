import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Field } from '../src/field'
import { TagsInput } from '../src/tags-input'
import { flush, render, screen, withState } from './helpers'

const root = () => screen.getByTestId('root')
const input = () => screen.getByTestId('input') as HTMLInputElement

describe('TagsInput idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [TagsInput],
      template: `<div hamurTagsInputRoot #r="hamurTagsInputRoot" [defaultValue]="['a']" max="1">
          <div hamurTagsInputList aria-label="Topics">
            <div hamurTagsInputTag #t="hamurTagsInputTag" value="a">
              <div hamurTagsInputTagContent>
                <span hamurTagsInputTagText></span>
                <input hamurTagsInputTagEditInput />
                <button hamurTagsInputTagRemove #m="hamurTagsInputTagRemove">x</button>
              </div>
            </div>
          </div>
          <input hamurTagsInputInput #i="hamurTagsInputInput" />
          <button hamurTagsInputClear #k="hamurTagsInputClear" aria-label="Clear"></button>
        </div>
        <output data-testid="out"
          >{{ r.state().empty }}|{{ r.state().full }}|{{ r.state().filled }}|{{
            t.state().editing
          }}|{{ t.state().removable }}|{{ m.state().disabled }}|{{ i.state().rejected }}|{{
            k.state().visible
          }}|{{ k.state().disabled }}</output
        >`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(
      'false|true|true|false|true|false||true|false',
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [TagsInput, NgClass],
      template: `<div
        hamurTagsInputRoot
        [defaultValue]="['a']"
        class="r1"
        [class.r2]="true"
        [ngClass]="{ r3: true }"
        [style.color]="color()"
        data-extra="root"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div
          hamurTagsInputList
          aria-label="Topics"
          class="l1"
          [style.color]="color()"
          data-extra="list"
          data-testid="list"
        >
          <div
            hamurTagsInputTag
            value="a"
            class="t1"
            [class.t2]="true"
            [style.color]="color()"
            data-extra="tag"
            [attr.data-bound]="color()"
            data-testid="tag"
          >
            <div
              hamurTagsInputTagContent
              class="c1"
              [style.color]="color()"
              data-extra="content"
              data-testid="content"
            >
              <span hamurTagsInputTagText class="x1" data-extra="text" data-testid="text"></span>
              <input hamurTagsInputTagEditInput class="e1" data-extra="edit" data-testid="edit" />
              <button
                hamurTagsInputTagRemove
                class="m1"
                data-extra="remove"
                aria-describedby="hint"
                data-testid="remove"
              >
                x
              </button>
            </div>
          </div>
        </div>
        <input
          hamurTagsInputInput
          class="i1"
          [style.color]="color()"
          placeholder="Add a topic"
          data-extra="input"
          [attr.data-bound]="color()"
          data-testid="input"
        />
        <button
          hamurTagsInputClear
          class="k1"
          [style.color]="color()"
          aria-label="Clear all"
          data-extra="clear"
          data-testid="clear"
        ></button>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(root()).toHaveClass('r1', 'r2', 'r3')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'root')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('list')).toHaveClass('l1')
    expect(screen.getByTestId('list')).toHaveAttribute('data-extra', 'list')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-label', 'Topics')
    expect(screen.getByTestId('tag')).toHaveClass('t1', 't2')
    expect(screen.getByTestId('tag')).toHaveAttribute('data-extra', 'tag')
    expect(screen.getByTestId('tag')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('content')).toHaveClass('c1')
    expect(screen.getByTestId('text')).toHaveClass('x1')
    expect(screen.getByTestId('text')).toHaveAttribute('data-extra', 'text')
    expect(screen.getByTestId('remove')).toHaveClass('m1')
    expect(screen.getByTestId('remove')).toHaveAttribute('data-extra', 'remove')
    expect(screen.getByTestId('remove')).toHaveAttribute('aria-describedby', 'hint')
    expect(input()).toHaveClass('i1')
    expect(input()).toHaveAttribute('placeholder', 'Add a topic')
    expect(input()).toHaveAttribute('data-extra', 'input')
    expect(input()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('clear')).toHaveClass('k1')
    expect(screen.getByTestId('clear')).toHaveAttribute('data-extra', 'clear')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('tag').style.color).toBe('blue')
    expect(input().style.color).toBe('blue')
    expect(input()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('clear').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [TagsInput],
      template: `<div
        hamurTagsInputRoot
        [defaultValue]="['a']"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div hamurTagsInputList aria-label="Topics" [className]="listClass" data-testid="list">
          <div hamurTagsInputTag value="a" [className]="tagClass" data-testid="tag">
            <div hamurTagsInputTagContent [className]="contentClass" data-testid="content">
              <span hamurTagsInputTagText [className]="textClass" data-testid="text"></span>
              <input hamurTagsInputTagEditInput [className]="editClass" data-testid="edit" />
              <button hamurTagsInputTagRemove [className]="removeClass" data-testid="remove">
                x
              </button>
            </div>
          </div>
        </div>
        <input
          hamurTagsInputInput
          [className]="inputClass"
          [styleFn]="inputStyle"
          data-testid="input"
        />
        <button
          hamurTagsInputClear
          [className]="clearClass"
          aria-label="Clear"
          data-testid="clear"
        ></button>
      </div>`,
    })
    class Host {
      rootClass = (state: { empty: boolean }) => (state.empty ? 'none' : 'some')
      rootStyle = (state: { filled: boolean }) => ({ opacity: state.filled ? '1' : '0.5' })
      listClass = (state: { filled: boolean }) => (state.filled ? 'list-filled' : 'list-empty')
      tagClass = withState((state: { editing: boolean }) => (state.editing ? 'editing' : 'shown'))
      contentClass = withState((state: { removable: boolean }) => (state.removable ? 'rm' : 'keep'))
      textClass = withState((state: { disabled: boolean }) => (state.disabled ? 'dim' : 'lit'))
      editClass = withState((state: { editing: boolean }) => (state.editing ? 'open' : 'shut'))
      removeClass = withState((state: { disabled: boolean }) => (state.disabled ? 'idle' : 'armed'))
      inputClass = (state: { rejected: string | null }) => (state.rejected ? 'bad' : 'fine')
      inputStyle = (state: { filled: boolean }) => ({ outlineWidth: state.filled ? '2px' : '0' })
      clearClass = (state: { visible: boolean }) => (state.visible ? 'seen' : 'gone')
    }
    await render(Host)
    expect(root()).toHaveClass('own', 'some')
    expect(root()).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('list')).toHaveClass('list-filled')
    expect(screen.getByTestId('tag')).toHaveClass('shown')
    expect(screen.getByTestId('content')).toHaveClass('rm')
    expect(screen.getByTestId('text')).toHaveClass('lit')
    expect(screen.getByTestId('remove')).toHaveClass('armed')
    expect(input()).toHaveClass('fine')
    expect(screen.getByTestId('clear')).toHaveClass('seen')
    expect(input()).toHaveStyle({ outlineWidth: '2px' })
  })

  it('reads boolean, number and string inputs as attributes and as bindings', async () => {
    const readOnly = signal(false)
    @Component({
      imports: [TagsInput],
      template: `<div
          hamurTagsInputRoot
          [defaultValue]="['a', 'b']"
          disabled
          required
          max="2"
          name="topics"
          form="the-form"
          data-testid="root"
        >
          <div hamurTagsInputList aria-label="Topics">
            <div hamurTagsInputTag value="a" data-testid="tag">
              <div hamurTagsInputTagContent><span hamurTagsInputTagText></span></div>
            </div>
            <div hamurTagsInputTag value="b">
              <div hamurTagsInputTagContent><span hamurTagsInputTagText></span></div>
            </div>
          </div>
          <input hamurTagsInputInput data-testid="input" />
          <button
            hamurTagsInputClear
            aria-label="Clear"
            keepMounted="true"
            data-testid="clear"
          ></button>
        </div>
        <div
          hamurTagsInputRoot
          [readOnly]="readOnly()"
          editable
          allowMove
          [addOnBlur]="false"
          data-testid="other"
        >
          <div hamurTagsInputList aria-label="Other"></div>
          <input hamurTagsInputInput data-testid="otherInput" />
          <button
            hamurTagsInputClear
            aria-label="Clear"
            keepMounted
            data-testid="otherClear"
          ></button>
        </div>`,
    })
    class Host {
      readOnly = readOnly
    }
    await render(Host)
    expect(root()).toHaveAttribute('data-disabled')
    expect(root()).toHaveAttribute('data-required')
    expect(root()).toHaveAttribute('data-full')
    expect(input()).toBeDisabled()
    expect(input()).toHaveAttribute('aria-required', 'true')
    expect(screen.getByTestId('tag')).not.toHaveAttribute('tabindex')
    const hidden = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="topics"]'),
    )
    expect(hidden.map((element) => element.value)).toEqual(['a', 'b'])
    expect(hidden.every((element) => element.getAttribute('form') === 'the-form')).toBe(true)
    expect(hidden.every((element) => element.disabled)).toBe(true)
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('other')).not.toHaveAttribute('data-readonly')
    expect(screen.getByTestId('otherClear')).not.toHaveAttribute('data-disabled')
    readOnly.set(true)
    await flush()
    expect(screen.getByTestId('otherClear')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('other')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('otherInput')).toHaveAttribute('readonly')
  })

  it('emits valueChange, inputValueChange and tagReject with their payloads', async () => {
    const values = vi.fn()
    const typed = vi.fn()
    const rejected = vi.fn()
    @Component({
      imports: [TagsInput],
      template: `<div
        hamurTagsInputRoot
        [defaultValue]="['a']"
        max="2"
        [validateTag]="validate"
        (valueChange)="
          values($event.value, $event.details.reason, $event.details.added, $event.details.removed)
        "
        (inputValueChange)="typed($event.value, $event.details.reason)"
        (tagReject)="rejected($event.rejections, $event.details.reason)"
      >
        <div hamurTagsInputList aria-label="Topics"></div>
        <input hamurTagsInputInput data-testid="input" />
      </div>`,
    })
    class Host {
      values = values
      typed = typed
      rejected = rejected
      validate = (text: string) => (text === 'bad' ? 'No bad tags' : true)
    }
    const { user } = await render(Host)
    await user.type(input(), 'b{Enter}')
    expect(values).toHaveBeenCalledWith(['a', 'b'], 'keyboard', ['b'], [])
    expect(typed).toHaveBeenCalledWith('b', 'input-change')
    await user.type(input(), 'c{Enter}')
    expect(values).toHaveBeenCalledTimes(1)
    expect(rejected).toHaveBeenLastCalledWith(
      [{ text: 'c', errors: ['too-many-tags'], message: undefined }],
      expect.any(String),
    )
    await user.clear(input())
    await user.type(input(), 'bad{Enter}')
    expect(rejected).toHaveBeenLastCalledWith(
      [{ text: 'bad', errors: expect.arrayContaining(['invalid']), message: 'No bad tags' }],
      expect.any(String),
    )
    expect(input()).toHaveAttribute('aria-invalid', 'true')
  })

  it('refuses a change with details.cancel() and adds a pick through actionsRef', async () => {
    const actions: { current: { add(text: string): boolean } | null } = { current: null }
    const values = vi.fn()
    @Component({
      imports: [TagsInput],
      template: `<div
        hamurTagsInputRoot
        [actionsRef]="actions"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        data-testid="root"
      >
        <div hamurTagsInputList aria-label="Topics"></div>
        <input hamurTagsInputInput data-testid="input" />
      </div>`,
    })
    class Host {
      actions = actions
      values = values
      refuse = true
    }
    const { user, component } = await render(Host)
    expect(actions.current).not.toBe(null)
    await user.type(input(), 'x,')
    expect(values).toHaveBeenCalledWith(['x'], expect.any(String))
    expect(root()).toHaveAttribute('data-empty')
    component.refuse = false
    expect(actions.current!.add('y')).toBe(true)
    await flush()
    expect(values).toHaveBeenLastCalledWith(['y'], 'imperative-action')
    expect(root()).not.toHaveAttribute('data-empty')
  })

  it('takes delimiters, a controlled value and a controlled input text as bindings', async () => {
    const tags = signal<string[]>([])
    const text = signal('')
    @Component({
      imports: [TagsInput],
      template: `<div
        hamurTagsInputRoot
        [value]="tags()"
        (valueChange)="tags.set($event.value)"
        [inputValue]="text()"
        (inputValueChange)="text.set($event.value)"
        [delimiters]="[';']"
      >
        <div hamurTagsInputList aria-label="Topics"></div>
        <input hamurTagsInputInput data-testid="input" />
      </div>`,
    })
    class Host {
      tags = tags
      text = text
    }
    const { user } = await render(Host)
    await user.type(input(), 'a;b;c')
    expect(tags()).toEqual(['a', 'b'])
    expect(text()).toBe('c')
    expect(input().value).toBe('c')
    text.set('typed from outside')
    await flush()
    expect(input().value).toBe('typed from outside')
    tags.set(['z'])
    await flush()
    expect(screen.getByTestId('input')).toHaveAccessibleDescription('1 tag')
  })

  it('puts the validation input and one hidden input per tag after the content, and the status after the Root', async () => {
    @Component({
      imports: [TagsInput, Field],
      template: `<div hamurFieldRoot name="topics">
        <label hamurFieldLabel>Topics</label>
        <div hamurTagsInputRoot [defaultValue]="['a', 'b']" required data-testid="root">
          <div hamurTagsInputList>
            <div hamurTagsInputTag value="a">
              <div hamurTagsInputTagContent><span hamurTagsInputTagText></span></div>
            </div>
            <div hamurTagsInputTag value="b">
              <div hamurTagsInputTagContent><span hamurTagsInputTagText></span></div>
            </div>
          </div>
          <input hamurTagsInputInput data-testid="input" />
        </div>
        <div hamurFieldDescription>Press Enter</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const children = Array.from(root().children)
    const tail = children.slice(-3) as HTMLInputElement[]
    expect(tail.map((element) => element.tagName)).toEqual(['INPUT', 'INPUT', 'INPUT'])
    expect(tail[0]).toHaveAttribute('aria-hidden', 'true')
    expect(tail[0]).not.toBeRequired()
    expect(tail.slice(1).map((element) => [element.type, element.name, element.value])).toEqual([
      ['hidden', 'topics', 'a'],
      ['hidden', 'topics', 'b'],
    ])
    expect(root().nextElementSibling).toHaveAttribute('role', 'status')
    expect(screen.getByRole('grid', { name: 'Topics' })).toBeInTheDocument()
    expect(input()).toHaveAccessibleName('Topics')
    expect(input()).toHaveAccessibleDescription('2 tags Press Enter')
    expect(input().id).not.toBe('')
  })

  it('edits a tag in place and removes it with the remove button and the keyboard', async () => {
    @Component({
      imports: [TagsInput],
      template: `<div
        hamurTagsInputRoot
        [value]="tags()"
        (valueChange)="tags.set($event.value)"
        editable
      >
        <div hamurTagsInputList aria-label="Topics">
          @for (tag of tags(); track $index) {
            <div hamurTagsInputTag [value]="tag" [attr.data-testid]="'tag-' + tag">
              <div hamurTagsInputTagContent>
                <span hamurTagsInputTagText [attr.data-testid]="'text-' + tag"></span>
                <input hamurTagsInputTagEditInput [attr.data-testid]="'edit-' + tag" />
                <button hamurTagsInputTagRemove [attr.data-testid]="'remove-' + tag">x</button>
              </div>
            </div>
          }
        </div>
        <input hamurTagsInputInput data-testid="input" />
      </div>`,
    })
    class Host {
      tags = signal(['a', 'b', 'c'])
    }
    const { user, component } = await render(Host)
    expect(screen.queryByTestId('edit-a')).toBe(null)
    expect(screen.getByTestId('text-a')).toBeInTheDocument()
    await user.dblClick(screen.getByTestId('tag-a'))
    const edit = screen.getByTestId('edit-a') as HTMLInputElement
    expect(edit).toHaveFocus()
    expect(edit).toHaveAttribute('aria-label', 'Edit a')
    expect(screen.queryByTestId('text-a')).toBe(null)
    await user.keyboard('{Control>}a{/Control}z{Enter}')
    expect(component.tags()).toEqual(['z', 'b', 'c'])
    await user.click(screen.getByTestId('remove-b'))
    expect(component.tags()).toEqual(['z', 'c'])
    screen.getByTestId('tag-z').focus()
    await user.keyboard('{Delete}')
    expect(component.tags()).toEqual(['c'])
    expect(screen.getByTestId('tag-c')).toHaveAttribute('tabindex', '0')
  })

  it('does not ask for a name for a List the Field label names', async () => {
    reset()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [TagsInput, Field],
      template: `<div hamurFieldRoot name="topics">
        <label hamurFieldLabel>Topics</label>
        <div hamurTagsInputRoot [value]="[]">
          <div hamurTagsInputList></div>
          <input hamurTagsInputInput />
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    await new Promise((resolve) => setTimeout(resolve, 20))
    const messages = [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))
    warn.mockRestore()
    error.mockRestore()
    expect(messages.filter((message) => message.includes('no accessible name'))).toEqual([])
  })

  it('refuses a part outside its Root with the Root-context message', async () => {
    @Component({
      imports: [TagsInput],
      template: `<div hamurTagsInputList></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/TagsInputRootContext is missing/)
  })
})
