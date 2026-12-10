import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-solid/file-upload'
import type {
  FileUploadClearProps,
  FileUploadDropzoneProps,
  FileUploadItemErrorProps,
  FileUploadItemNameProps,
  FileUploadItemPreviewProps,
  FileUploadItemProps,
  FileUploadItemRemoveProps,
  FileUploadItemSizeProps,
  FileUploadListProps,
  FileUploadRootProps,
  FileUploadTriggerProps,
} from '@hamur/ui-solid/file-upload'
import type { VariantProps } from 'class-variance-authority'
import {
  fileUploadClassName,
  fileUploadClearClassName,
  fileUploadDropzoneClassName,
  fileUploadDropzoneIconClassName,
  fileUploadItemClassName,
  fileUploadItemErrorClassName,
  fileUploadItemNameClassName,
  fileUploadItemPreviewClassName,
  fileUploadItemRemoveClassName,
  fileUploadItemSizeClassName,
  fileUploadListClassName,
} from '../styles/file-upload.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10). `file` is passed explicitly
// (`omit`'s rest type loses it); a List's function child reaches the Base UI part untouched.
function FileUpload(props: FileUploadRootProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.Root
      data-slot="file-upload"
      class={cn(fileUploadClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadDropzone(props: FileUploadDropzoneProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <FileUploadPrimitive.Dropzone
      data-slot="file-upload-dropzone"
      class={cn(fileUploadDropzoneClassName, props.class)}
      {...rest}
    >
      <span class={fileUploadDropzoneIconClassName}>
        <SvgIcon>
          <path d="M12 3v12" />
          <path d="m17 8-5-5-5 5" />
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        </SvgIcon>
      </span>
      {props.children ?? 'Drag files here or click to browse'}
    </FileUploadPrimitive.Dropzone>
  )
}

function FileUploadTrigger(props: FileUploadTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <FileUploadPrimitive.Trigger
      data-slot="file-upload-trigger"
      class={cn(
        buttonVariants({
          variant: props.variant ?? 'outline',
          size: props.size ?? 'sm',
          class: props.class,
        }),
      )}
      {...rest}
    />
  )
}

function FileUploadList(props: FileUploadListProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.List
      data-slot="file-upload-list"
      class={cn(fileUploadListClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItem(props: FileUploadItemProps) {
  const rest = omit(props, 'class', 'file')
  return (
    <FileUploadPrimitive.Item
      file={props.file}
      data-slot="file-upload-item"
      class={cn(fileUploadItemClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItemPreview(props: FileUploadItemPreviewProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.ItemPreview
      data-slot="file-upload-item-preview"
      class={cn(fileUploadItemPreviewClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItemName(props: FileUploadItemNameProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.ItemName
      data-slot="file-upload-item-name"
      class={cn(fileUploadItemNameClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItemSize(props: FileUploadItemSizeProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.ItemSize
      data-slot="file-upload-item-size"
      class={cn(fileUploadItemSizeClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItemError(props: FileUploadItemErrorProps) {
  const rest = omit(props, 'class')
  return (
    <FileUploadPrimitive.ItemError
      data-slot="file-upload-item-error"
      class={cn(fileUploadItemErrorClassName, props.class)}
      {...rest}
    />
  )
}

function FileUploadItemRemove(props: FileUploadItemRemoveProps & ButtonVariants) {
  const rest = omit(props, 'class', 'children', 'variant', 'size')
  return (
    <FileUploadPrimitive.ItemRemove
      data-slot="file-upload-item-remove"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        fileUploadItemRemoveClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </FileUploadPrimitive.ItemRemove>
  )
}

function FileUploadClear(props: FileUploadClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'children', 'variant', 'size')
  return (
    <FileUploadPrimitive.Clear
      data-slot="file-upload-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'sm' }),
        fileUploadClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M10 11v6" />
          <path d="M14 11v6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
          <path d="M3 6h18" />
          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </SvgIcon>
      )}
    </FileUploadPrimitive.Clear>
  )
}

export {
  FileUpload,
  FileUploadClear,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemError,
  FileUploadItemName,
  FileUploadItemPreview,
  FileUploadItemRemove,
  FileUploadItemSize,
  FileUploadList,
  FileUploadTrigger,
}
