import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FileUpload } from '../src/file-upload'
import { flush, render, screen } from './helpers'

describe('FileUpload smoke', () => {
  it('lists the files from a template, removes one with its button and announces it', async () => {
    const onValueChange = vi.fn()
    const a = new File(['a'], 'a.pdf', { type: 'application/pdf' })
    const b = new File(['bb'], 'b.pdf', { type: 'application/pdf' })
    @Component({
      imports: [FileUpload],
      template: `<div
        hamurFileUploadRoot
        data-testid="root"
        multiple
        [defaultValue]="files"
        (valueChange)="onValueChange($event)"
      >
        <div hamurFileUploadDropzone data-testid="dropzone">Drag files here</div>
        <ul hamurFileUploadList #list="hamurFileUploadList">
          @for (file of list.files(); track file) {
            <li hamurFileUploadItem [file]="file" data-testid="item">
              <span hamurFileUploadItemName data-testid="name"></span>
              <span hamurFileUploadItemSize data-testid="size"></span>
              <button hamurFileUploadItemRemove></button>
            </li>
          }
        </ul>
        <button hamurFileUploadClear></button>
      </div>`,
    })
    class Host {
      files = [a, b]
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    expect(screen.getByRole('button', { name: 'Drag files here' })).toBe(
      screen.getByTestId('dropzone'),
    )
    expect(screen.getAllByTestId('name').map((name) => name.textContent)).toEqual([
      'a.pdf',
      'b.pdf',
    ])
    expect(screen.getAllByTestId('size')[1].textContent).toBe(
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'byte',
        unitDisplay: 'short',
        maximumSignificantDigits: 3,
      }).format(2),
    )
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.parentElement).toBe(screen.getByTestId('root'))
    expect(input.tabIndex).toBe(-1)

    await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toEqual([b])
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('item-remove-press')
    expect(screen.getAllByTestId('item')).toHaveLength(1)
    expect(screen.getByRole('status').textContent).toBe('a.pdf removed')
    expect(screen.getByRole('button', { name: 'Remove b.pdf' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Remove all files' }))
    await flush()
    expect(onValueChange.mock.calls[1][0].value).toEqual([])
    expect(screen.queryAllByTestId('item')).toHaveLength(0)
  })
})
