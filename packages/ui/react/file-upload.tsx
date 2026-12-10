'use client'

import type * as React from 'react'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-react/file-upload'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10).
function FileUpload({ className, ...props }: FileUploadPrimitive.Root.Props) {
  return (
    <FileUploadPrimitive.Root
      data-slot="file-upload"
      className={cn(fileUploadClassName, className)}
      {...props}
    />
  )
}

function FileUploadDropzone({ className, children, ...props }: FileUploadPrimitive.Dropzone.Props) {
  return (
    <FileUploadPrimitive.Dropzone
      data-slot="file-upload-dropzone"
      className={cn(fileUploadDropzoneClassName, className)}
      {...props}
    >
      <span className={fileUploadDropzoneIconClassName}>
        <SvgIcon>
          <path d="M12 3v12" />
          <path d="m17 8-5-5-5 5" />
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        </SvgIcon>
      </span>
      {children ?? 'Drag files here or click to browse'}
    </FileUploadPrimitive.Dropzone>
  )
}

function FileUploadTrigger({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: FileUploadPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <FileUploadPrimitive.Trigger
      data-slot="file-upload-trigger"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

function FileUploadList({ className, ...props }: FileUploadPrimitive.List.Props) {
  return (
    <FileUploadPrimitive.List
      data-slot="file-upload-list"
      className={cn(fileUploadListClassName, className)}
      {...props}
    />
  )
}

function FileUploadItem({ className, ...props }: FileUploadPrimitive.Item.Props) {
  return (
    <FileUploadPrimitive.Item
      data-slot="file-upload-item"
      className={cn(fileUploadItemClassName, className)}
      {...props}
    />
  )
}

function FileUploadItemPreview({ className, ...props }: FileUploadPrimitive.ItemPreview.Props) {
  return (
    <FileUploadPrimitive.ItemPreview
      data-slot="file-upload-item-preview"
      className={cn(fileUploadItemPreviewClassName, className)}
      {...props}
    />
  )
}

function FileUploadItemName({ className, ...props }: FileUploadPrimitive.ItemName.Props) {
  return (
    <FileUploadPrimitive.ItemName
      data-slot="file-upload-item-name"
      className={cn(fileUploadItemNameClassName, className)}
      {...props}
    />
  )
}

function FileUploadItemSize({ className, ...props }: FileUploadPrimitive.ItemSize.Props) {
  return (
    <FileUploadPrimitive.ItemSize
      data-slot="file-upload-item-size"
      className={cn(fileUploadItemSizeClassName, className)}
      {...props}
    />
  )
}

function FileUploadItemError({ className, ...props }: FileUploadPrimitive.ItemError.Props) {
  return (
    <FileUploadPrimitive.ItemError
      data-slot="file-upload-item-error"
      className={cn(fileUploadItemErrorClassName, className)}
      {...props}
    />
  )
}

function FileUploadItemRemove({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: FileUploadPrimitive.ItemRemove.Props & ButtonVariants) {
  return (
    <FileUploadPrimitive.ItemRemove
      data-slot="file-upload-item-remove"
      className={cn(buttonVariants({ variant, size }), fileUploadItemRemoveClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </FileUploadPrimitive.ItemRemove>
  )
}

function FileUploadClear({
  className,
  children,
  variant = 'ghost',
  size = 'sm',
  ...props
}: FileUploadPrimitive.Clear.Props & ButtonVariants) {
  return (
    <FileUploadPrimitive.Clear
      data-slot="file-upload-clear"
      className={cn(buttonVariants({ variant, size }), fileUploadClearClassName, className)}
      {...props}
    >
      {children ?? (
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
