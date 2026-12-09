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
} from '../../solid/attachment.tsx'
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
} from '../../solid/file-upload.tsx'
import * as attachment from '../../styles/attachment.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const report = new File(['report'], 'report.pdf', { type: 'application/pdf', lastModified: 1 })

describe('Attachment', () => {
  itRendersParts([
    {
      name: 'Attachment',
      Component: Attachment,
      slot: 'attachment',
      tag: 'div',
      className: attachment.attachmentVariants({ size: 'default', orientation: 'horizontal' }),
    },
    {
      name: 'AttachmentMedia',
      Component: AttachmentMedia,
      slot: 'attachment-media',
      tag: 'div',
      className: attachment.attachmentMediaVariants({ variant: 'icon' }),
    },
    {
      name: 'AttachmentContent',
      Component: AttachmentContent,
      slot: 'attachment-content',
      tag: 'div',
      className: attachment.attachmentContentClassName,
    },
    {
      name: 'AttachmentTitle',
      Component: AttachmentTitle,
      slot: 'attachment-title',
      tag: 'span',
      className: attachment.attachmentTitleClassName,
    },
    {
      name: 'AttachmentDescription',
      Component: AttachmentDescription,
      slot: 'attachment-description',
      tag: 'span',
      className: attachment.attachmentDescriptionClassName,
    },
    {
      name: 'AttachmentActions',
      Component: AttachmentActions,
      slot: 'attachment-actions',
      tag: 'div',
      className: attachment.attachmentActionsClassName,
    },
    {
      name: 'AttachmentAction',
      Component: AttachmentAction,
      slot: 'attachment-action',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    },
    {
      name: 'AttachmentTrigger',
      Component: AttachmentTrigger,
      slot: 'attachment-trigger',
      tag: 'button',
      className: attachment.attachmentTriggerClassName,
    },
    {
      name: 'AttachmentGroup',
      Component: AttachmentGroup,
      slot: 'attachment-group',
      tag: 'div',
      className: attachment.attachmentGroupClassName,
    },
  ])

  it('writes state, size and orientation to data attributes, done and horizontal by default', async () => {
    await render(() => (
      <>
        <Attachment />
        <Attachment state="uploading" size="sm" orientation="vertical" />
      </>
    ))
    const [plain, uploading] = document.querySelectorAll('[data-slot="attachment"]')
    expect(plain.getAttribute('data-state')).toBe('done')
    expect(plain.getAttribute('data-size')).toBe('default')
    expect(plain.getAttribute('data-orientation')).toBe('horizontal')
    expect(uploading.getAttribute('data-state')).toBe('uploading')
    expect(uploading.getAttribute('class')).toBe(
      cn(attachment.attachmentVariants({ size: 'sm', orientation: 'vertical' })),
    )
  })

  it('gives the trigger type="button"', async () => {
    await render(() => <AttachmentTrigger aria-label="Open report.pdf" />)
    expect(slot('attachment-trigger')!.getAttribute('type')).toBe('button')
  })
})

function Example() {
  return (
    <FileUpload multiple defaultValue={[report]} class="mt-7">
      <FileUploadDropzone />
      <FileUploadTrigger>Browse</FileUploadTrigger>
      <FileUploadList>
        {(file: File) => (
          <FileUploadItem file={file}>
            <FileUploadItemName />
            <FileUploadItemSize />
            <FileUploadItemRemove />
          </FileUploadItem>
        )}
      </FileUploadList>
      <FileUploadClear />
    </FileUpload>
  )
}

describe('FileUpload', () => {
  it('renders every part with its classes, the Dropzone a button with the upload icon', async () => {
    await render(() => <Example />)
    expect(slot('file-upload')!.getAttribute('class')).toBe(cn(styles.fileUploadClassName, 'mt-7'))
    const dropzone = slot('file-upload-dropzone')!
    expect(dropzone.getAttribute('role')).toBe('button')
    expect(dropzone.getAttribute('class')).toBe(styles.fileUploadDropzoneClassName)
    expect(dropzone.textContent!.trim()).toBe('Drag files here or click to browse')
    const icon = dropzone.querySelector('span')!
    expect(icon.getAttribute('class')).toBe(styles.fileUploadDropzoneIconClassName)
    expect(icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('file-upload-trigger')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'outline', size: 'sm' })),
    )
    expect(slot('file-upload-list')!.getAttribute('class')).toBe(styles.fileUploadListClassName)
    expect(slot('file-upload-item')!.getAttribute('class')).toBe(styles.fileUploadItemClassName)
    expect(slot('file-upload-item-name')!.textContent).toBe('report.pdf')
    expect(slot('file-upload-item-size')!.getAttribute('class')).toBe(
      styles.fileUploadItemSizeClassName,
    )
    expect(slot('file-upload-item-remove')!.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        styles.fileUploadItemRemoveClassName,
      ),
    )
    expect(slot('file-upload-clear')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), styles.fileUploadClearClassName),
    )
  })

  it('names the icon buttons with Base UI labels and removes the file on press', async () => {
    await render(() => <Example />)
    const remove = slot('file-upload-item-remove')!
    expect(remove.getAttribute('aria-label')).toBe('Remove report.pdf')
    expect(slot('file-upload-clear')!.getAttribute('aria-label')).toBe('Remove all files')
    expect(slot('file-upload-list')!.hasAttribute('data-empty')).toBe(false)
    await interact(() => remove.click())
    expect(slot('file-upload-item')).toBeNull()
    expect(slot('file-upload-list')!.hasAttribute('data-empty')).toBe(true)
  })
})
