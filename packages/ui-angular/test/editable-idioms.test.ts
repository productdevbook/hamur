import { NgClass } from '@angular/common'
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Editable } from '../src/editable'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { flush, render, screen } from './helpers'

const root = () => screen.getByTestId('root')

describe('Editable idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Editable],
      template: `<div
        hamurEditableRoot
        #r="hamurEditableRoot"
        defaultValue="Ada"
        data-testid="root"
      >
        <span hamurEditablePreview #p="hamurEditablePreview" data-testid="preview"></span>
        <input hamurEditableInput #i="hamurEditableInput" aria-label="Name" />
        <button hamurEditableEditTrigger #e="hamurEditableEditTrigger">e</button>
        <button hamurEditableSubmitTrigger #s="hamurEditableSubmitTrigger">s</button>
        <button hamurEditableCancelTrigger #c="hamurEditableCancelTrigger">c</button>
        <output data-testid="out"
          >{{ r.state().editing }}|{{ p.state().empty }}|{{ e.state().disabled }}</output
        >
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('false|false|false')
    await user.click(screen.getByTestId('preview'))
    expect(screen.getByTestId('out').textContent).toBe('true|false|false')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    const label = signal('Preview label')
    @Component({
      imports: [Editable, NgClass],
      template: `<div
        hamurEditableRoot
        defaultValue="Ada"
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <span
          hamurEditablePreview
          role="link"
          [attr.aria-label]="label()"
          data-testid="preview"
        ></span>
        <input hamurEditableInput aria-label="Name" />
      </div>`,
    })
    class Host {
      color = color
      label = label
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b', 'c')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    const preview = screen.getByTestId('preview')
    expect(preview).toHaveAttribute('role', 'link')
    expect(preview).toHaveAttribute('aria-label', 'Preview label')
    expect(preview).not.toHaveAttribute('aria-labelledby')
    label.set('Next label')
    await flush()
    expect(preview).toHaveAttribute('aria-label', 'Next label')
  })

  it('takes the function forms of class and style beside the template ones', async () => {
    @Component({
      imports: [Editable],
      template: `<div
        hamurEditableRoot
        defaultValue="Ada"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <span hamurEditablePreview data-testid="preview"></span>
        <input hamurEditableInput aria-label="Name" data-testid="input" />
      </div>`,
    })
    class Host {
      cls = (state: { editing: boolean }) => (state.editing ? 'on' : 'off')
      style = (state: { editing: boolean }) => ({ opacity: state.editing ? '1' : '0.5' })
    }
    const { user } = await render(Host)
    expect(root()).toHaveClass('own', 'off')
    expect(root()).toHaveStyle({ opacity: '0.5' })
    await user.click(screen.getByTestId('preview'))
    expect(root()).toHaveClass('own', 'on')
    expect(root()).not.toHaveClass('off')
    expect(root()).toHaveStyle({ opacity: '1' })
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const mode = signal<'click' | 'dblclick'>('dblclick')
    @Component({
      imports: [Editable],
      template: `<div
          hamurEditableRoot
          defaultValue="Ada"
          readOnly
          required
          autoResize
          data-testid="root"
        >
          <span hamurEditablePreview></span>
          <input hamurEditableInput aria-label="Name" />
        </div>
        <div hamurEditableRoot defaultValue="Ada" disabled data-testid="disabled">
          <span hamurEditablePreview></span>
          <input hamurEditableInput aria-label="Name" />
        </div>
        <div
          hamurEditableRoot
          defaultValue="Ada"
          [activationMode]="mode()"
          selectOnFocus="false"
          data-testid="mode"
        >
          <span hamurEditablePreview data-testid="modePreview"></span>
          <input hamurEditableInput aria-label="Name" data-testid="modeInput" />
        </div>`,
    })
    class Host {
      mode = mode
    }
    const { user } = await render(Host)
    expect(root()).toHaveAttribute('data-readonly')
    expect(root()).toHaveAttribute('data-required')
    expect(root()).toHaveAttribute('data-autoresize')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('modePreview'))
    expect(screen.queryByTestId('modeInput')).toBe(null)
    await user.dblClick(screen.getByTestId('modePreview'))
    const input = screen.getByTestId('modeInput') as HTMLInputElement
    expect(input).toHaveFocus()
    expect(input.selectionStart).toBe(input.selectionEnd)
    mode.set('click')
    await flush()
  })

  it('emits the change outputs with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    const drafts = vi.fn()
    const editings = vi.fn()
    @Component({
      imports: [Editable],
      template: `<div
        hamurEditableRoot
        defaultValue="Ada"
        (valueChange)="values($event.value, $event.details); $event.details.cancel()"
        (inputValueChange)="drafts($event.value, $event.details.reason)"
        (editingChange)="editings($event.editing, $event.details.reason)"
      >
        <span hamurEditablePreview data-testid="preview"></span>
        <input hamurEditableInput aria-label="Name" data-testid="input" />
      </div>`,
    })
    class Host {
      values = values
      drafts = drafts
      editings = editings
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('preview'))
    expect(editings).toHaveBeenCalledWith(true, expect.any(String))
    expect(drafts).toHaveBeenCalledWith('Ada', expect.any(String))
    await user.keyboard('{End}x{Enter}')
    expect(values).toHaveBeenCalledWith('Adax', expect.objectContaining({ reason: 'keyboard' }))
    expect(drafts).toHaveBeenCalledWith('Adax', 'input-change')
    expect(screen.getByTestId('input')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/.+/)
  })

  it('hands { edit, submit, cancel } to actionsRef and takes a function finalFocus', async () => {
    const actions: { current: { edit(): boolean; submit(): boolean; cancel(): boolean } | null } = {
      current: null,
    }
    @Component({
      imports: [Editable],
      template: `<div
          hamurEditableRoot
          defaultValue="Ada"
          [actionsRef]="actions"
          [finalFocus]="target"
        >
          <span hamurEditablePreview data-testid="preview"></span>
          <input hamurEditableInput aria-label="Name" data-testid="input" />
        </div>
        <button data-testid="target">t</button>`,
    })
    class Host {
      actions = actions
      target = () => document.querySelector<HTMLElement>('[data-testid="target"]')
    }
    await render(Host)
    expect(actions.current).not.toBe(null)
    actions.current!.edit()
    await flush()
    expect(screen.getByTestId('input')).toHaveFocus()
    actions.current!.cancel()
    await flush()
    expect(screen.queryByTestId('input')).toBe(null)
    expect(screen.getByTestId('target')).toHaveFocus()
  })

  it('removes the Preview while editing and the Input otherwise, leaving no stale node', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada" data-testid="root">
        <span hamurEditablePreview data-testid="preview"></span>
        <input hamurEditableInput aria-label="Name" data-testid="input" />
        <button hamurEditableEditTrigger data-testid="edit">e</button>
        <button hamurEditableSubmitTrigger data-testid="submit">s</button>
        <button hamurEditableCancelTrigger data-testid="cancel">c</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.queryByTestId('input')).toBe(null)
    expect(screen.queryByTestId('submit')).toBe(null)
    expect(screen.queryByTestId('cancel')).toBe(null)
    expect(screen.getByTestId('preview')).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('edit')).toHaveAttribute('aria-label', 'Edit')
    await user.click(screen.getByTestId('edit'))
    expect(screen.queryByTestId('preview')).toBe(null)
    expect(screen.queryByTestId('edit')).toBe(null)
    expect(screen.getByTestId('input')).toHaveFocus()
    expect(screen.getByTestId('submit')).toHaveAttribute('aria-label', 'Save')
    expect(screen.getByTestId('cancel')).toHaveAttribute('aria-label', 'Cancel')
    await user.click(screen.getByTestId('cancel'))
    expect(screen.getByTestId('preview')).toBeInTheDocument()
    expect(screen.getByTestId('edit')).toHaveFocus()
  })

  it('puts the hidden inputs last in the Root and the status region next to it', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada" name="who" data-testid="root">
        <span hamurEditablePreview></span>
        <input hamurEditableInput aria-label="Name" />
      </div>`,
    })
    class Host {}
    await render(Host)
    const children = [...root().children]
    const validation = children[children.length - 2] as HTMLInputElement
    const named = children[children.length - 1] as HTMLInputElement
    expect(validation.tagName).toBe('INPUT')
    expect(validation).toHaveAttribute('aria-hidden', 'true')
    expect(validation).toHaveAttribute('tabindex', '-1')
    expect(validation.value).toBe('Ada')
    expect(named).toHaveAttribute('type', 'hidden')
    expect(named).toHaveAttribute('name', 'who')
    expect(named.value).toBe('Ada')
    const status = root().nextElementSibling as HTMLElement
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
  })

  it('renders no name input without a name', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada" data-testid="root">
        <span hamurEditablePreview></span>
        <input hamurEditableInput aria-label="Name" />
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(root().querySelector('input[type="hidden"]')).toBe(null)
  })

  it('shows the value, then the placeholder while empty, unless the template has content', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot placeholder="Type here">
          <span hamurEditablePreview data-testid="empty"></span>
          <input hamurEditableInput aria-label="Name" />
        </div>
        <div hamurEditableRoot defaultValue="Ada" placeholder="Type here">
          <span hamurEditablePreview data-testid="own"><b>mine</b></span>
          <input hamurEditableInput aria-label="Name" />
        </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('empty').textContent).toBe('Type here')
    expect(screen.getByTestId('own').textContent).toBe('mine')
  })

  it('drops a name and a value written on the Input and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada">
        <span hamurEditablePreview></span>
        <input hamurEditableInput aria-label="Name" name="x" value="y" data-testid="input" />
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByRole('button'))
    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input).not.toHaveAttribute('name')
    expect(input.value).toBe('Ada')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('refuses a part outside its Root with the Root-context message', async () => {
    @Component({
      imports: [Editable],
      template: `<span hamurEditablePreview></span>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/EditableRootContext is missing/)
  })

  it('renders triggers outside a Root as disabled buttons that do nothing', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
    const clicks = vi.fn()
    @Component({
      imports: [Editable],
      template: `<button hamurEditableEditTrigger data-testid="edit" (click)="clicks()">e</button>
        <button hamurEditableSubmitTrigger data-testid="submit" aria-label="Own">s</button>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('edit')).toBeDisabled()
    expect(screen.getByTestId('edit')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('edit')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('submit')).toHaveAttribute('aria-label', 'Own')
    await user.click(screen.getByTestId('edit'))
    expect(clicks).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('does not call the author listeners of a disabled trigger', async () => {
    const clicks = vi.fn()
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada" disabled>
        <span hamurEditablePreview></span>
        <input hamurEditableInput aria-label="Name" />
        <button hamurEditableEditTrigger data-testid="edit" (click)="clicks()">e</button>
      </div>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('edit')).toBeDisabled()
    await user.click(screen.getByTestId('edit'))
    expect(clicks).not.toHaveBeenCalled()
  })

  it('names the Preview and the triggers from the Field label and describes it', async () => {
    @Component({
      imports: [Editable, Field],
      template: `<div hamurFieldRoot name="displayName" data-testid="field">
        <label hamurFieldLabel>Display name</label>
        <div hamurEditableRoot defaultValue="Ada" data-testid="root">
          <span hamurEditablePreview data-testid="preview"></span>
          <input hamurEditableInput data-testid="input" />
          <button hamurEditableEditTrigger data-testid="edit">e</button>
        </div>
        <p hamurFieldDescription>Shown to others</p>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('preview')).toHaveAccessibleName('Display name Ada')
    expect(screen.getByTestId('preview')).toHaveAccessibleDescription('Shown to others')
    expect(screen.getByTestId('edit')).toHaveAccessibleName('Edit Display name')
    await user.click(screen.getByTestId('edit'))
    const input = screen.getByTestId('input')
    expect(input).toHaveAccessibleName('Display name')
    expect(input).toHaveAccessibleDescription('Shown to others')
    expect(screen.getByTestId('field')).toHaveAttribute('data-focused')
    expect(screen.getByTestId('root')).toHaveAttribute('data-focused')
    await user.keyboard('{Backspace}x{Enter}')
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
  })

  it('validates the committed value through the Field and the Form', async () => {
    const submitted = vi.fn()
    @Component({
      imports: [Editable, Field, Form],
      template: `<form hamurForm (formSubmit)="submitted($event.values)">
        <div hamurFieldRoot name="displayName" data-testid="field">
          <label hamurFieldLabel>Display name</label>
          <div hamurEditableRoot required data-testid="root">
            <span hamurEditablePreview data-testid="preview"></span>
            <input hamurEditableInput />
          </div>
          <span hamurFieldError match="valueMissing" data-testid="error">Required</span>
        </div>
        <button type="submit" data-testid="send">send</button>
      </form>`,
    })
    class Host {
      submitted = submitted
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('send'))
    expect(submitted).not.toHaveBeenCalled()
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
  })

  it('submits the value under the Field name in a form', async () => {
    const submitted = vi.fn()
    @Component({
      imports: [Editable, Field, Form],
      template: `<form hamurForm (formSubmit)="submitted($event.values)">
        <div hamurFieldRoot name="displayName">
          <div hamurEditableRoot defaultValue="Ada">
            <span hamurEditablePreview></span>
            <input hamurEditableInput aria-label="Name" />
          </div>
        </div>
        <button type="submit" data-testid="send">send</button>
      </form>`,
    })
    class Host {
      submitted = submitted
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('send'))
    expect(submitted).toHaveBeenCalledTimes(1)
    expect(submitted.mock.calls[0]![0]).toEqual({ displayName: 'Ada' })
  })

  it('keeps a multiline Input as a textarea', async () => {
    @Component({
      imports: [Editable],
      template: `<div hamurEditableRoot defaultValue="Ada">
        <span hamurEditablePreview data-testid="preview"></span>
        <textarea hamurEditableInput aria-label="Bio" data-testid="input"></textarea>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('preview'))
    const input = screen.getByTestId('input') as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')
    expect(input).not.toHaveAttribute('type')
    expect(input.value).toBe('Ada')
  })

  it('works on an OnPush host with controlled value, inputValue and editing', async () => {
    const value = signal('Ada')
    const draft = signal('Ada')
    const editing = signal(false)
    @Component({
      imports: [Editable],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `<div
        hamurEditableRoot
        [value]="value()"
        (valueChange)="value.set($event.value)"
        [inputValue]="draft()"
        (inputValueChange)="draft.set($event.value)"
        [editing]="editing()"
        (editingChange)="editing.set($event.editing)"
      >
        <span hamurEditablePreview data-testid="preview"></span>
        <input hamurEditableInput aria-label="Name" data-testid="input" />
      </div>`,
    })
    class Host {
      value = value
      draft = draft
      editing = editing
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('preview'))
    expect(editing()).toBe(true)
    expect(screen.getByTestId('input')).toHaveFocus()
    await user.keyboard('{End}bc{Enter}')
    expect(value()).toBe('Adabc')
    expect(editing()).toBe(false)
    expect(screen.getByTestId('preview').textContent).toBe('Adabc')
  })
})
