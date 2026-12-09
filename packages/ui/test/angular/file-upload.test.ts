// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '../../angular/attachment/attachment.ts'
import {
  FileUpload,
  FileUploadClear,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemName,
  FileUploadItemRemove,
  FileUploadItemSize,
  FileUploadList,
  FileUploadTrigger,
} from '../../angular/file-upload/file-upload.ts'
import * as attachment from '../../styles/attachment.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const report = new File(['report'], 'report.pdf', { type: 'application/pdf', lastModified: 1 })

describe('Attachment', () => {
  itRendersParts([
    {
      name: 'Attachment',
      imports: [Attachment],
      template: `<div uiAttachment class="mt-7"></div>`,
      slot: 'attachment',
      tag: 'div',
      className: attachment.attachmentVariants({ size: 'default', orientation: 'horizontal' }),
    },
    {
      name: 'AttachmentMedia',
      imports: [AttachmentMedia],
      template: `<div uiAttachmentMedia class="mt-7"></div>`,
      slot: 'attachment-media',
      tag: 'div',
      className: attachment.attachmentMediaVariants({ variant: 'icon' }),
    },
    {
      name: 'AttachmentContent',
      imports: [AttachmentContent],
      template: `<div uiAttachmentContent class="mt-7"></div>`,
      slot: 'attachment-content',
      tag: 'div',
      className: attachment.attachmentContentClassName,
    },
    {
      name: 'AttachmentTitle',
      imports: [AttachmentTitle],
      template: `<span uiAttachmentTitle class="mt-7"></span>`,
      slot: 'attachment-title',
      tag: 'span',
      className: attachment.attachmentTitleClassName,
    },
    {
      name: 'AttachmentDescription',
      imports: [AttachmentDescription],
      template: `<span uiAttachmentDescription class="mt-7"></span>`,
      slot: 'attachment-description',
      tag: 'span',
      className: attachment.attachmentDescriptionClassName,
    },
    {
      name: 'AttachmentActions',
      imports: [AttachmentActions],
      template: `<div uiAttachmentActions class="mt-7"></div>`,
      slot: 'attachment-actions',
      tag: 'div',
      className: attachment.attachmentActionsClassName,
    },
    {
      name: 'AttachmentAction',
      imports: [AttachmentAction],
      template: `<button uiAttachmentAction class="mt-7"></button>`,
      slot: 'attachment-action',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    },
    {
      name: 'AttachmentTrigger',
      imports: [AttachmentTrigger],
      template: `<button uiAttachmentTrigger class="mt-7"></button>`,
      slot: 'attachment-trigger',
      tag: 'button',
      className: attachment.attachmentTriggerClassName,
    },
    {
      name: 'AttachmentGroup',
      imports: [AttachmentGroup],
      template: `<div uiAttachmentGroup class="mt-7"></div>`,
      slot: 'attachment-group',
      tag: 'div',
      className: attachment.attachmentGroupClassName,
    },
  ])

  it('writes state, size and orientation to data attributes, done and horizontal by default', async () => {
    await renderTemplate(
      [Attachment],
      `<div uiAttachment></div>
      <div uiAttachment state="uploading" size="sm" orientation="vertical"></div>`,
    )
    const [plain, uploading] = document.querySelectorAll('[data-slot="attachment"]')
    expect(plain.getAttribute('data-state')).toBe('done')
    expect(plain.getAttribute('data-size')).toBe('default')
    expect(plain.getAttribute('data-orientation')).toBe('horizontal')
    expect(uploading.getAttribute('data-state')).toBe('uploading')
    expect(classes(uploading)).toEqual(
      classesOf(cn(attachment.attachmentVariants({ size: 'sm', orientation: 'vertical' }))),
    )
  })

  it('gives a button trigger type="button" and keeps the type it has', async () => {
    await renderTemplate(
      [AttachmentTrigger],
      `<button uiAttachmentTrigger aria-label="Open report.pdf"></button>
      <button uiAttachmentTrigger type="submit" aria-label="Send report.pdf"></button>`,
    )
    const [open, send] = document.querySelectorAll('[data-slot="attachment-trigger"]')
    expect(open.getAttribute('type')).toBe('button')
    expect(send.getAttribute('type')).toBe('submit')
  })
})

@Component({
  selector: 'ui-file-upload-example',
  imports: [
    FileUpload,
    FileUploadClear,
    FileUploadDropzone,
    FileUploadItem,
    FileUploadItemName,
    FileUploadItemRemove,
    FileUploadItemSize,
    FileUploadList,
    FileUploadTrigger,
  ],
  template: `
    <div uiFileUpload multiple [defaultValue]="files" [class]="'mt-7'">
      <div uiFileUploadDropzone></div>
      <button uiFileUploadTrigger>Browse</button>
      <ul uiFileUploadList #list="uiFileUploadList">
        @for (file of list.files(); track file) {
          <li uiFileUploadItem [file]="file">
            <span uiFileUploadItemName></span>
            <span uiFileUploadItemSize></span>
            <button uiFileUploadItemRemove></button>
          </li>
        }
      </ul>
      <button uiFileUploadClear></button>
    </div>
  `,
})
class Example {
  readonly files = [report]
}

describe('FileUpload', () => {
  it('renders every part with its classes, the Dropzone a button with the upload icon', async () => {
    await render(Example)
    expect(classes(slot('file-upload')!)).toEqual(classesOf(cn(styles.fileUploadClassName, 'mt-7')))
    const dropzone = slot('file-upload-dropzone')!
    expect(dropzone.getAttribute('role')).toBe('button')
    expect(classes(dropzone)).toEqual(classesOf(styles.fileUploadDropzoneClassName))
    expect(dropzone.textContent!.trim()).toBe('Drag files here or click to browse')
    const icon = dropzone.querySelector('span')!
    expect(icon.getAttribute('class')).toBe(styles.fileUploadDropzoneIconClassName)
    expect(icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(classes(slot('file-upload-trigger')!)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'outline', size: 'sm' }))),
    )
    expect(classes(slot('file-upload-list')!)).toEqual(classesOf(styles.fileUploadListClassName))
    expect(classes(slot('file-upload-item')!)).toEqual(classesOf(styles.fileUploadItemClassName))
    expect(slot('file-upload-item-name')!.textContent).toBe('report.pdf')
    expect(classes(slot('file-upload-item-size')!)).toEqual(
      classesOf(styles.fileUploadItemSizeClassName),
    )
    expect(classes(slot('file-upload-item-remove')!)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
          styles.fileUploadItemRemoveClassName,
        ),
      ),
    )
    expect(classes(slot('file-upload-clear')!)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'sm' }), styles.fileUploadClearClassName),
      ),
    )
  })

  it('names the icon buttons with Base UI labels and removes the file on press', async () => {
    await render(Example)
    const remove = slot('file-upload-item-remove')!
    expect(remove.getAttribute('aria-label')).toBe('Remove report.pdf')
    expect(slot('file-upload-clear')!.getAttribute('aria-label')).toBe('Remove all files')
    expect(slot('file-upload-list')!.hasAttribute('data-empty')).toBe(false)
    remove.click()
    await flush()
    expect(slot('file-upload-item')).toBeNull()
    expect(slot('file-upload-list')!.hasAttribute('data-empty')).toBe(true)
  })
})
