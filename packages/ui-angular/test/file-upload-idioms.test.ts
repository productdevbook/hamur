import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { FileUpload } from '../src/file-upload'
import { flush, render, screen } from './helpers'

const root = () => screen.getByTestId('root')
const fileInput = () => document.querySelector<HTMLInputElement>('input[type="file"]')!
const pdf = (name: string, size = 1) =>
  new File([new Uint8Array(size)], name, { type: 'application/pdf' })

describe('FileUpload idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        #r="hamurFileUploadRoot"
        multiple
        [defaultValue]="files"
        maxFiles="1"
      >
        <div hamurFileUploadDropzone #d="hamurFileUploadDropzone">Drop</div>
        <button hamurFileUploadTrigger #t="hamurFileUploadTrigger">Pick</button>
        <ul hamurFileUploadList #l="hamurFileUploadList">
          @for (file of l.files(); track file) {
            <li hamurFileUploadItem #i="hamurFileUploadItem" [file]="file" status="done">
              <img hamurFileUploadItemPreview />
              <button hamurFileUploadItemRemove></button>
              <output data-testid="out"
                >{{ r.state().maxReached }}|{{ r.state().dragging }}|{{ d.state().dragging }}|{{
                  d.state().dragVerdict
                }}|{{ t.state().readOnly }}|{{ l.state().empty }}|{{ l.state().rejected }}|{{
                  i.state().name
                }}|{{ i.state().status }}|{{ i.state().index }}|{{ i.state().rejected }}</output
              >
            </li>
          }
        </ul>
        <button hamurFileUploadClear></button>
      </div>`,
    })
    class Host {
      files = [pdf('a.pdf')]
    }
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(
      'true|false|false||false|false|false|a.pdf|done|0|false',
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    const a = pdf('a.pdf')
    @Component({
      imports: [FileUpload, NgClass],
      template: `<div
        hamurFileUploadRoot
        [defaultValue]="files"
        class="r1"
        [class.r2]="true"
        [ngClass]="{ r3: true }"
        [style.color]="color()"
        data-extra="root"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div
          hamurFileUploadDropzone
          class="d1"
          [style.color]="color()"
          data-extra="dropzone"
          [attr.data-bound]="color()"
          data-testid="dropzone"
        >
          Drop
        </div>
        <button
          hamurFileUploadTrigger
          class="t1"
          [style.color]="color()"
          data-extra="trigger"
          data-testid="trigger"
        >
          Pick
        </button>
        <ul
          hamurFileUploadList
          #l="hamurFileUploadList"
          class="l1"
          [style.color]="color()"
          data-extra="list"
          data-testid="list"
        >
          @for (file of l.files(); track file) {
            <li
              hamurFileUploadItem
              [file]="file"
              class="i1"
              [style.color]="color()"
              data-extra="item"
              [attr.data-bound]="color()"
              data-testid="item"
            >
              <span hamurFileUploadItemName class="n1" data-extra="name" data-testid="name"></span>
              <span hamurFileUploadItemSize class="s1" data-extra="size" data-testid="size"></span>
              <button
                hamurFileUploadItemRemove
                class="m1"
                data-extra="remove"
                aria-describedby="hint"
                data-testid="remove"
              ></button>
            </li>
          }
        </ul>
        <button
          hamurFileUploadClear
          class="k1"
          [style.color]="color()"
          data-extra="clear"
          data-testid="clear"
        ></button>
      </div>`,
    })
    class Host {
      color = color
      files = [a]
    }
    await render(Host)
    expect(root()).toHaveClass('r1', 'r2', 'r3')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'root')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('dropzone')).toHaveClass('d1')
    expect(screen.getByTestId('dropzone')).toHaveAttribute('data-extra', 'dropzone')
    expect(screen.getByTestId('dropzone')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('trigger')).toHaveClass('t1')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-extra', 'trigger')
    expect(screen.getByTestId('list')).toHaveClass('l1')
    expect(screen.getByTestId('list')).toHaveAttribute('data-extra', 'list')
    expect(screen.getByTestId('item')).toHaveClass('i1')
    expect(screen.getByTestId('item')).toHaveAttribute('data-extra', 'item')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('name')).toHaveClass('n1')
    expect(screen.getByTestId('name')).toHaveAttribute('data-extra', 'name')
    expect(screen.getByTestId('size')).toHaveClass('s1')
    expect(screen.getByTestId('remove')).toHaveClass('m1')
    expect(screen.getByTestId('remove')).toHaveAttribute('aria-describedby', 'hint')
    expect(screen.getByTestId('clear')).toHaveClass('k1')
    expect(screen.getByTestId('clear')).toHaveAttribute('data-extra', 'clear')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('dropzone').style.color).toBe('blue')
    expect(screen.getByTestId('dropzone')).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('item').style.color).toBe('blue')
    expect(screen.getByTestId('clear').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    const a = pdf('a.pdf')
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        [defaultValue]="files"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div hamurFileUploadDropzone [className]="zoneClass" data-testid="dropzone">Drop</div>
        <button hamurFileUploadTrigger [className]="triggerClass" data-testid="trigger">
          Pick
        </button>
        <ul hamurFileUploadList #l="hamurFileUploadList" [className]="listClass" data-testid="list">
          @for (file of l.files(); track file) {
            <li
              hamurFileUploadItem
              [file]="file"
              status="done"
              [className]="itemClass"
              data-testid="item"
            >
              <span hamurFileUploadItemName [className]="plain" data-testid="name"></span>
              <span hamurFileUploadItemSize [className]="plain" data-testid="size"></span>
              <button
                hamurFileUploadItemRemove
                [className]="removeClass"
                data-testid="remove"
              ></button>
            </li>
          }
        </ul>
        <button hamurFileUploadClear [className]="clearClass" data-testid="clear"></button>
      </div>`,
    })
    class Host {
      files = [a]
      plain = () => 'plain'
      rootClass = (state: { maxReached: boolean }) => (state.maxReached ? 'max' : 'room')
      rootStyle = (state: { dragging: boolean }) => ({ opacity: state.dragging ? '0.5' : '1' })
      zoneClass = (state: { dragging: boolean }) => (state.dragging ? 'over' : 'idle')
      triggerClass = (state: { readOnly: boolean }) => (state.readOnly ? 'locked' : 'open')
      listClass = (state: { empty: boolean }) => (state.empty ? 'empty' : 'filled')
      itemClass = (state: { status: string | undefined }) => `item-${state.status}`
      removeClass = (state: { disabled: boolean }) => (state.disabled ? 'dim' : 'lit')
      clearClass = (state: { disabled: boolean }) => (state.disabled ? 'none' : 'some')
    }
    await render(Host)
    expect(root()).toHaveClass('own', 'room')
    expect(root()).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('dropzone')).toHaveClass('idle')
    expect(screen.getByTestId('trigger')).toHaveClass('open')
    expect(screen.getByTestId('list')).toHaveClass('filled')
    expect(screen.getByTestId('item')).toHaveClass('item-done')
    expect(screen.getByTestId('name')).toHaveClass('plain')
    expect(screen.getByTestId('size')).toHaveClass('plain')
    expect(screen.getByTestId('remove')).toHaveClass('lit')
    expect(screen.getByTestId('clear')).toHaveClass('some')
  })

  it('reads boolean, number and string inputs as attributes and as bindings', async () => {
    const readOnly = signal(false)
    @Component({
      imports: [FileUpload],
      template: `<div
          hamurFileUploadRoot
          multiple
          disabled
          required
          directory
          accept="application/pdf"
          capture="environment"
          maxFiles="3"
          maxSize="100"
          minSize="2"
          name="docs"
          form="the-form"
          id="docs-input"
          data-testid="root"
        >
          <button hamurFileUploadTrigger data-testid="trigger">Pick</button>
          <button hamurFileUploadClear data-testid="clear"></button>
        </div>
        <div hamurFileUploadRoot [readOnly]="readOnly()" [multiple]="false" data-testid="other">
          <button hamurFileUploadTrigger data-testid="otherTrigger">Pick</button>
        </div>`,
    })
    class Host {
      readOnly = readOnly
    }
    await render(Host)
    const [input, other] = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="file"]'),
    )
    expect(root()).toHaveAttribute('data-disabled')
    expect(root()).toHaveAttribute('data-required')
    expect(input.multiple).toBe(true)
    expect(input.disabled).toBe(true)
    expect(input.required).toBe(true)
    expect(input.getAttribute('accept')).toBe('application/pdf')
    expect(input.getAttribute('capture')).toBe('environment')
    expect(input.hasAttribute('webkitdirectory')).toBe(true)
    expect(input.name).toBe('docs')
    expect(input.getAttribute('form')).toBe('the-form')
    expect(input.id).toBe('docs-input')
    expect(screen.getByTestId('trigger')).toBeDisabled()
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    expect(other.multiple).toBe(false)
    expect(screen.getByTestId('other')).not.toHaveAttribute('data-readonly')
    expect(screen.getByTestId('otherTrigger')).not.toHaveAttribute('aria-disabled')
    readOnly.set(true)
    await flush()
    expect(screen.getByTestId('other')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('otherTrigger')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('otherTrigger')).not.toBeDisabled()
  })

  it('emits valueChange with added and removed and fileReject with the errors', async () => {
    const values = vi.fn()
    const rejected = vi.fn()
    const first = pdf('a.pdf')
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        multiple
        maxFiles="1"
        [defaultValue]="files"
        (valueChange)="
          values($event.value, $event.details.reason, $event.details.added, $event.details.removed)
        "
        (fileReject)="rejected($event.rejections, $event.details.reason)"
        data-testid="root"
      >
        <ul hamurFileUploadList #l="hamurFileUploadList">
          @for (file of l.files(); track file) {
            <li hamurFileUploadItem [file]="file">
              <button hamurFileUploadItemRemove data-testid="remove"></button>
            </li>
          }
        </ul>
        <button hamurFileUploadClear data-testid="clear"></button>
      </div>`,
    })
    class Host {
      values = values
      rejected = rejected
      files = [first]
    }
    const { user } = await render(Host)
    await user.upload(fileInput(), pdf('b.pdf'))
    expect(values).not.toHaveBeenCalled()
    expect(rejected).toHaveBeenCalledTimes(1)
    expect(
      rejected.mock.calls[0][0].map((entry: any) => [
        entry.file.name,
        entry.errors.map((error: any) => error.code),
      ]),
    ).toEqual([['b.pdf', ['too-many-files']]])
    expect(rejected.mock.calls[0][1]).toBe('input-change')
    await user.click(screen.getByTestId('remove'))
    expect(values).toHaveBeenCalledWith([], 'item-remove-press', [], [first])
  })

  it('keeps the value and the files when valueChange is cancelled', async () => {
    const a = pdf('a.pdf')
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        multiple
        [defaultValue]="files"
        (valueChange)="$event.details.cancel()"
      >
        <ul hamurFileUploadList #l="hamurFileUploadList">
          @for (file of l.files(); track file) {
            <li hamurFileUploadItem [file]="file" data-testid="item"></li>
          }
        </ul>
        <button hamurFileUploadClear data-testid="clear"></button>
      </div>`,
    })
    class Host {
      files = [a]
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('clear'))
    expect(screen.getAllByTestId('item')).toHaveLength(1)
    await user.upload(fileInput(), pdf('b.pdf'))
    expect(screen.getAllByTestId('item')).toHaveLength(1)
  })

  it('shows rejections in a rejected list with their errors, and dismisses one', async () => {
    @Component({
      imports: [FileUpload],
      template: `<div hamurFileUploadRoot maxSize="5" data-testid="root">
        <ul hamurFileUploadList #l="hamurFileUploadList" rejected data-testid="rejected">
          @for (file of l.files(); track file) {
            <li hamurFileUploadItem [file]="file" data-testid="item">
              <span hamurFileUploadItemName></span>
              <span hamurFileUploadItemError data-testid="error"></span>
              <button hamurFileUploadItemRemove data-testid="dismiss"></button>
            </li>
          }
        </ul>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('rejected')).toHaveAttribute('data-empty')
    await user.upload(fileInput(), pdf('big.pdf', 50))
    expect(screen.getByTestId('rejected')).toHaveAttribute('data-rejected')
    expect(screen.getByTestId('rejected')).not.toHaveAttribute('data-empty')
    expect(screen.getByTestId('item')).toHaveAttribute('data-rejected')
    const error = screen.getByTestId('error')
    expect(error.textContent).toContain('smaller than')
    expect(error.id).not.toBe('')
    expect(screen.getByTestId('dismiss')).toHaveAttribute('aria-describedby', error.id)
    expect(screen.getByTestId('dismiss')).toHaveAttribute('aria-label', 'Dismiss big.pdf')
    await user.click(screen.getByTestId('dismiss'))
    expect(screen.queryByTestId('item')).toBe(null)
  })

  describe('preview', () => {
    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:preview')
      URL.revokeObjectURL = vi.fn()
    })
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('shows the image of an image file and not of another file', async () => {
      const image = new File(['x'], 'photo.png', { type: 'image/png' })
      @Component({
        imports: [FileUpload],
        template: `<div hamurFileUploadRoot multiple [defaultValue]="files">
          <ul hamurFileUploadList #l="hamurFileUploadList">
            @for (file of l.files(); track file) {
              <li hamurFileUploadItem [file]="file" data-testid="item">
                <img hamurFileUploadItemPreview alt="Preview" class="p1" data-testid="preview" />
              </li>
            }
          </ul>
        </div>`,
      })
      class Host {
        files = [image, pdf('a.pdf')]
      }
      await render(Host)
      await flush()
      expect(screen.getAllByTestId('preview')).toHaveLength(1)
      const [shown, hidden] = screen.getAllByTestId('item').map((item) => item.querySelector('img'))
      expect(shown?.getAttribute('src')).toBe('blob:preview')
      expect(shown?.getAttribute('alt')).toBe('Preview')
      expect(shown?.getAttribute('data-status')).toBe('loading')
      expect(shown).toHaveClass('p1')
      expect(hidden).toBe(null)
      shown?.dispatchEvent(new Event('load'))
      await flush()
      expect(shown?.getAttribute('data-status')).toBe('loaded')
    })
  })

  it('opens the picker from the Dropzone, a Trigger inside it, and names them', async () => {
    @Component({
      imports: [FileUpload],
      template: `<div hamurFileUploadRoot>
          <div hamurFileUploadDropzone data-testid="plain" id="plain-zone">Drag here</div>
        </div>
        <div hamurFileUploadRoot>
          <div hamurFileUploadDropzone [openOnPress]="false" data-testid="passive">Drag here</div>
        </div>
        <div hamurFileUploadRoot>
          <div hamurFileUploadDropzone data-testid="holder">
            <button hamurFileUploadTrigger data-testid="trigger">Pick</button>
          </div>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'))
    const clicks = inputs.map((input) => {
      const click = vi.fn((event: Event) => event.preventDefault())
      input.addEventListener('click', click)
      return click
    })
    const plain = screen.getByTestId('plain')
    expect(plain).toHaveAttribute('role', 'button')
    expect(plain).toHaveAttribute('tabindex', '0')
    expect(plain.id).toBe('plain-zone')
    expect(screen.getByTestId('passive')).not.toHaveAttribute('role')
    expect(screen.getByTestId('holder')).not.toHaveAttribute('role')
    expect(screen.getByTestId('trigger').id).toMatch(/^base-ui-/)
    await user.click(plain)
    expect(clicks.map((click) => click.mock.calls.length)).toEqual([1, 0, 0])
    await user.click(screen.getByTestId('passive'))
    await user.click(screen.getByTestId('holder'))
    expect(clicks.map((click) => click.mock.calls.length)).toEqual([1, 0, 0])
    await user.click(screen.getByTestId('trigger'))
    expect(clicks.map((click) => click.mock.calls.length)).toEqual([1, 0, 1])
  })

  it('adds dropped files to a Dropzone and reports its drag state', async () => {
    const values = vi.fn()
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        multiple
        (valueChange)="values($event.value, $event.details.reason)"
      >
        <div hamurFileUploadDropzone data-testid="dropzone">Drop</div>
      </div>`,
    })
    class Host {
      values = values
    }
    await render(Host)
    const zone = screen.getByTestId('dropzone')
    const file = pdf('a.pdf')
    const transfer = { files: [file], items: [], types: ['Files'], dropEffect: 'none' }
    const enter = new Event('dragenter', { bubbles: true, cancelable: true })
    Object.defineProperty(enter, 'dataTransfer', { value: transfer })
    zone.dispatchEvent(enter)
    await flush()
    expect(zone).toHaveAttribute('data-dragging')
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { value: transfer })
    zone.dispatchEvent(drop)
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flush()
    expect(values).toHaveBeenCalledWith([file], 'drop')
    expect(zone).not.toHaveAttribute('data-dragging')
  })

  it('works inside a Field: the label names the control, the value fills and dirties it', async () => {
    @Component({
      imports: [FileUpload, Field],
      template: `<div hamurFieldRoot name="docs" data-testid="field">
        <label hamurFieldLabel>Documents</label>
        <div hamurFileUploadRoot multiple data-testid="root">
          <div hamurFileUploadDropzone data-testid="dropzone">Drop</div>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(fileInput().name).toBe('docs')
    expect(screen.getByTestId('dropzone')).toHaveAccessibleName('Documents Drop')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
    await user.upload(fileInput(), pdf('a.pdf'))
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
  })

  it('announces a removal in the status region after the hidden file input', async () => {
    @Component({
      imports: [FileUpload],
      template: `<div hamurFileUploadRoot multiple [defaultValue]="files" data-testid="root">
        <ul hamurFileUploadList #l="hamurFileUploadList">
          @for (file of l.files(); track file) {
            <li hamurFileUploadItem [file]="file">
              <button hamurFileUploadItemRemove data-testid="remove"></button>
            </li>
          }
        </ul>
      </div>`,
    })
    class Host {
      files = [pdf('a.pdf')]
    }
    const { user } = await render(Host)
    const input = fileInput()
    expect(input.parentElement).toBe(root())
    expect(input.style.position).toBe('fixed')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.nextElementSibling).toBe(screen.getByRole('status'))
    await user.click(screen.getByTestId('remove'))
    expect(screen.getByRole('status').textContent).toBe('a.pdf removed')
  })

  it('refuses a part outside its Root, and an item part outside its Item', async () => {
    @Component({
      imports: [FileUpload],
      template: `<ul hamurFileUploadList></ul>`,
    })
    class Outside {}
    await expect(render(Outside)).rejects.toThrow(/FileUploadRootContext is missing/)
    @Component({
      imports: [FileUpload],
      template: `<div hamurFileUploadRoot><span hamurFileUploadItemName></span></div>`,
    })
    class NoItem {}
    await expect(render(NoItem)).rejects.toThrow(/FileUploadItemContext is missing/)
  })
})
