import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { MentionInput } from '../src/mention-input'
import { flush, render, screen, withState } from './helpers'

const input = () => screen.getByTestId('input') as HTMLTextAreaElement
const PEOPLE = ['Alice', 'Alan', 'Bob']

async function typeAtEnd(user: { keyboard(text: string): Promise<void> }, text: string) {
  const field = input()
  field.focus()
  field.setSelectionRange(field.value.length, field.value.length)
  await user.keyboard(text)
  await flush()
}

const POPUP = `<ng-template hamurMentionInputPortal>
    <div hamurMentionInputPositioner data-testid="positioner">
      <div hamurMentionInputPopup data-testid="popup">
        <div hamurMentionInputList data-testid="list" aria-label="People">
          <ng-template hamurMentionInputCollection let-item>
            <div hamurMentionInputItem [value]="item" data-testid="item">{{ item }}</div>
          </ng-template>
        </div>
        <div hamurMentionInputEmpty data-testid="empty">No people</div>
      </div>
    </div>
  </ng-template>`

describe('MentionInput idioms', () => {
  it('exposes the Root and the Input through exportAs with their state', async () => {
    @Component({
      imports: [MentionInput],
      template: `<ng-container
          hamurMentionInputRoot
          #r="hamurMentionInputRoot"
          defaultValue="Hi @al"
          [items]="people"
          required
        >
          <textarea hamurMentionInputInput data-testid="input"></textarea>
          ${POPUP}
        </ng-container>
        <output data-testid="out"
          >{{ r.state().value }}|{{ r.state().trigger }}|{{ r.state().required }}|{{
            r.state().disabled
          }}|{{ r.state().readOnly }}</output
        >`,
    })
    class Host {
      people = PEOPLE
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('Hi @al||true|false|false')
    await typeAtEnd(user, 'i')
    expect(screen.getByTestId('out').textContent).toBe('Hi @ali|@|true|false|false')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [MentionInput, NgClass],
      template: `<ng-container hamurMentionInputRoot defaultValue="@" [items]="people">
        <textarea
          hamurMentionInputInput
          class="i1"
          [class.i2]="true"
          [ngClass]="{ i3: true }"
          [style.color]="color()"
          placeholder="Write something"
          rows="3"
          data-extra="input"
          [attr.data-bound]="color()"
          data-testid="input"
        ></textarea>
        <ng-template hamurMentionInputPortal>
          <div
            hamurMentionInputPositioner
            class="p1"
            data-extra="positioner"
            data-testid="positioner"
          >
            <div
              hamurMentionInputPopup
              class="u1"
              [style.color]="color()"
              data-extra="popup"
              [attr.data-bound]="color()"
              data-testid="popup"
            >
              <div hamurMentionInputList class="l1" data-extra="list" data-testid="list">
                <ng-template hamurMentionInputCollection let-item>
                  <div
                    hamurMentionInputItem
                    [value]="item"
                    class="m1"
                    data-extra="item"
                    data-testid="item"
                  >
                    {{ item }}
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      color = color
      people = PEOPLE
    }
    const { user } = await render(Host)
    expect(input()).toHaveClass('i1', 'i2', 'i3')
    expect(input().style.color).toBe('red')
    expect(input()).toHaveAttribute('placeholder', 'Write something')
    expect(input()).toHaveAttribute('rows', '3')
    expect(input()).toHaveAttribute('data-extra', 'input')
    expect(input()).toHaveAttribute('data-bound', 'red')
    await typeAtEnd(user, 'a')
    expect(screen.getByTestId('positioner')).toHaveClass('p1')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-extra', 'positioner')
    expect(screen.getByTestId('popup')).toHaveClass('u1')
    expect(screen.getByTestId('popup').style.color).toBe('red')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('list')).toHaveClass('l1')
    expect(screen.getByTestId('list')).toHaveAttribute('data-extra', 'list')
    expect(screen.getAllByTestId('item')[0]).toHaveClass('m1')
    expect(screen.getAllByTestId('item')[0]).toHaveAttribute('data-extra', 'item')
    color.set('blue')
    await flush()
    expect(input().style.color).toBe('blue')
    expect(input()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('popup').style.color).toBe('blue')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of class and style on the parts, with the Root state beside their own', async () => {
    @Component({
      imports: [MentionInput],
      template: `<ng-container hamurMentionInputRoot defaultValue="Hi @" [items]="people">
        <textarea
          hamurMentionInputInput
          [className]="inputClass"
          [styleFn]="inputStyle"
          data-testid="input"
        ></textarea>
        <ng-template hamurMentionInputPortal>
          <div hamurMentionInputPositioner [className]="positionerClass" data-testid="positioner">
            <div
              hamurMentionInputPopup
              [className]="popupClass"
              [styleFn]="popupStyle"
              data-testid="popup"
            >
              <div hamurMentionInputList [className]="listClass" data-testid="list">
                <ng-template hamurMentionInputCollection let-item>
                  <div
                    hamurMentionInputItem
                    [value]="item"
                    [className]="itemClass"
                    data-testid="item"
                  >
                    {{ item }}
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
      inputClass = withState(
        (state: { open: boolean; value: string }) =>
          `${state.open ? 'open' : 'shut'}-${state.value.length}`,
      )
      inputStyle = withState((state: { trigger: string | null }) => ({
        outlineWidth: state.trigger ? '2px' : '0',
      }))
      positionerClass = withState((state: { open: boolean }) =>
        state.open ? 'pos-open' : 'pos-shut',
      )
      popupClass = withState(
        (state: { query: { trigger: string } | null }) => `query-${state.query?.trigger ?? 'none'}`,
      )
      popupStyle = withState((state: { value: string }) => ({ opacity: state.value ? '1' : '0.5' }))
      listClass = withState((state: { disabled: boolean }) => (state.disabled ? 'off' : 'on'))
      itemClass = withState(
        (state: { highlighted: boolean; trigger: string | null }) =>
          `${state.highlighted ? 'hl' : 'plain'}-${state.trigger}`,
      )
    }
    const { user } = await render(Host)
    expect(input()).toHaveClass('shut-4')
    await typeAtEnd(user, 'a')
    expect(input()).toHaveClass('open-5')
    expect(input()).toHaveStyle({ outlineWidth: '2px' })
    expect(screen.getByTestId('positioner')).toHaveClass('pos-open')
    expect(screen.getByTestId('popup')).toHaveClass('query-@')
    expect(screen.getByTestId('popup')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('list')).toHaveClass('on')
    expect(screen.getAllByTestId('item')[0]).toHaveClass('hl-@')
    expect(screen.getAllByTestId('item')[1]).toHaveClass('plain-@')
  })

  it('reads boolean, number, string and list inputs as attributes and as bindings', async () => {
    const readOnly = signal(false)
    @Component({
      imports: [MentionInput],
      template: `<ng-container
          hamurMentionInputRoot
          defaultValue="x @"
          [items]="people"
          trigger="@"
          insertSuffix=","
          limit="2"
          disabled
          required
          name="comment"
          form="the-form"
          id="comment-input"
        >
          <textarea hamurMentionInputInput data-testid="input"></textarea>
        </ng-container>
        <ng-container
          hamurMentionInputRoot
          [readOnly]="readOnly()"
          [trigger]="['@', '#']"
          autoHighlight
          [loopFocus]="false"
        >
          <textarea hamurMentionInputInput data-testid="other"></textarea>
        </ng-container>
        <ng-container hamurMentionInputRoot>
          <input hamurMentionInputInput data-testid="single" />
        </ng-container>`,
    })
    class Host {
      people = PEOPLE
      readOnly = readOnly
    }
    await render(Host)
    expect(input()).toBeDisabled()
    expect(input()).toBeRequired()
    expect(input().name).toBe('comment')
    expect(input().getAttribute('form')).toBe('the-form')
    expect(input().id).toBe('comment-input')
    expect(input().value).toBe('x @')
    const other = screen.getByTestId('other')
    expect(other).not.toHaveAttribute('readonly')
    readOnly.set(true)
    await flush()
    expect(other).toHaveAttribute('readonly')
    expect(other.id).not.toBe('')
    const single = screen.getByTestId('single')
    expect(single).toHaveAttribute('role', 'combobox')
    expect(single).toHaveAttribute('aria-expanded', 'false')
    expect(other).not.toHaveAttribute('role')
    expect(other).toHaveAttribute('aria-autocomplete', 'list')
    expect(other).toHaveAttribute('autocomplete', 'off')
  })

  it('emits valueChange, queryChange, itemInsert, openChange and itemHighlighted with their payloads', async () => {
    const values = vi.fn()
    const queries = vi.fn()
    const inserts = vi.fn()
    const opens = vi.fn()
    const highlights = vi.fn()
    @Component({
      imports: [MentionInput],
      template: `<ng-container
        hamurMentionInputRoot
        [items]="people"
        (valueChange)="values($event.value, $event.details.reason)"
        (queryChange)="queries($event.query?.trigger ?? null, $event.query?.text ?? null)"
        (itemInsert)="inserts($event.value, $event.details.reason)"
        (openChange)="opens($event.open)"
        (itemHighlighted)="highlights($event.value)"
      >
        <textarea hamurMentionInputInput data-testid="input"></textarea>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
      values = values
      queries = queries
      inserts = inserts
      opens = opens
      highlights = highlights
    }
    const { user } = await render(Host)
    await user.click(input())
    await user.keyboard('@al')
    expect(values).toHaveBeenLastCalledWith('@al', 'input-change')
    expect(queries).toHaveBeenCalledWith('@', 'al')
    expect(opens).toHaveBeenCalledWith(true)
    await user.keyboard('{ArrowDown}')
    expect(highlights).toHaveBeenLastCalledWith('Alan')
    await user.keyboard('{Enter}')
    expect(inserts).toHaveBeenCalledWith('Alan', 'item-press')
    expect(input().value).toBe('@Alan ')
    expect(values).toHaveBeenLastCalledWith('@Alan ', expect.any(String))
    expect(opens).toHaveBeenLastCalledWith(false)
    expect(queries).toHaveBeenLastCalledWith(null, null)
  })

  it('inserts a clicked item through itemToInsertText', async () => {
    const text = signal('')
    @Component({
      imports: [MentionInput],
      template: `<ng-container
        hamurMentionInputRoot
        [items]="people"
        [value]="text()"
        (valueChange)="text.set($event.value)"
        [itemToInsertText]="insertText"
        insertSuffix=""
      >
        <textarea hamurMentionInputInput data-testid="input"></textarea>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
      text = text
      insertText = (item: string, trigger: string) => `${trigger}[${item}]`
    }
    const { user } = await render(Host)
    await user.click(input())
    await user.keyboard('hello @bo')
    expect(text()).toBe('hello @bo')
    await user.click(screen.getAllByTestId('item')[0])
    expect(text()).toBe('hello @[Bob]')
    expect(input().value).toBe('hello @[Bob]')
  })

  it('keeps the text when itemInsert is cancelled', async () => {
    @Component({
      imports: [MentionInput],
      template: `<ng-container
        hamurMentionInputRoot
        [items]="people"
        (itemInsert)="$event.details.cancel()"
      >
        <textarea hamurMentionInputInput data-testid="input"></textarea>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
    }
    const { user } = await render(Host)
    await user.click(input())
    await user.keyboard('@al')
    await user.click(screen.getAllByTestId('item')[0])
    expect(input().value).toBe('@al')
  })

  it('takes actionsRef with close, unmount and insertTrigger', async () => {
    const actions: { current: any } = { current: null }
    @Component({
      imports: [MentionInput],
      template: `<ng-container hamurMentionInputRoot [items]="people" [actionsRef]="actions">
        <textarea hamurMentionInputInput data-testid="input"></textarea>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
      actions = actions
    }
    await render(Host)
    expect(actions.current).toEqual({
      close: expect.any(Function),
      insertTrigger: expect.any(Function),
      unmount: expect.any(Function),
    })
    actions.current.insertTrigger()
    await flush()
    expect(input().value).toBe('@')
    expect(input()).toHaveFocus()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    actions.current.close()
    await flush()
    expect(input()).toHaveAttribute('data-trigger', '@')
  })

  it('filters by the query, shows the empty part, and sets the positioner direction and alignment', async () => {
    @Component({
      imports: [MentionInput],
      template: `<ng-container hamurMentionInputRoot [items]="people" limit="2">
        <textarea hamurMentionInputInput data-testid="input"></textarea>
        ${POPUP}
      </ng-container>`,
    })
    class Host {
      people = PEOPLE
    }
    const { user } = await render(Host)
    await user.click(input())
    await user.keyboard('@a')
    expect(screen.getAllByTestId('item').map((item) => item.textContent?.trim())).toEqual([
      'Alice',
      'Alan',
    ])
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-align', 'start')
    expect(screen.getByTestId('positioner')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByTestId('list').id).toBe(input().getAttribute('aria-controls'))
    await user.keyboard('zzz')
    expect(screen.queryAllByTestId('item')).toHaveLength(0)
    expect(input()).toHaveAttribute('data-list-empty')
    expect(screen.getByTestId('empty')).toBeInTheDocument()
  })

  it('works inside a Field: the label and the description name the field, the name submits it', async () => {
    const received = signal<HTMLTextAreaElement | HTMLInputElement | null>(null)
    @Component({
      imports: [MentionInput, Field],
      template: `<div hamurFieldRoot name="comment" data-testid="field">
        <label hamurFieldLabel>Comment</label>
        <ng-container hamurMentionInputRoot [items]="people" [inputRef]="ref">
          <textarea hamurMentionInputInput data-testid="input"></textarea>
        </ng-container>
        <p hamurFieldDescription>Mention people with @</p>
      </div>`,
    })
    class Host {
      people = PEOPLE
      ref = {
        set current(value: HTMLTextAreaElement | HTMLInputElement | null) {
          received.set(value)
        },
      }
    }
    const { user } = await render(Host)
    expect(input().name).toBe('comment')
    expect(input()).toHaveAccessibleName('Comment')
    expect(input()).toHaveAccessibleDescription('Mention people with @')
    expect(received()).toBe(input())
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-touched')
    await user.type(input(), 'hi')
    await user.tab()
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
  })

  it('renders its status region after its content and announces the list', async () => {
    @Component({
      imports: [MentionInput],
      template: `<div data-testid="wrapper">
        <ng-container hamurMentionInputRoot [items]="people">
          <textarea hamurMentionInputInput data-testid="input"></textarea>
          ${POPUP}
        </ng-container>
      </div>`,
    })
    class Host {
      people = PEOPLE
    }
    await render(Host)
    const status = screen.getByRole('status')
    const wrapper = screen.getByTestId('wrapper')
    expect(status.parentElement).toBe(wrapper)
    expect(wrapper.lastElementChild).toBe(status)
    expect([...wrapper.children].indexOf(input())).toBeLessThan(
      [...wrapper.children].indexOf(status),
    )
  })

  it('refuses a part outside its Root', async () => {
    @Component({
      imports: [MentionInput],
      template: `<textarea hamurMentionInputInput></textarea>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/MentionInput/)
  })
})
