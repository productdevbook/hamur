import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  FileUploadClear as FileUploadClearPrimitive,
  FileUploadDropzone as FileUploadDropzonePrimitive,
  FileUploadItem as FileUploadItemPrimitive,
  FileUploadItemError as FileUploadItemErrorPrimitive,
  FileUploadItemName as FileUploadItemNamePrimitive,
  FileUploadItemPreview as FileUploadItemPreviewPrimitive,
  FileUploadItemRemove as FileUploadItemRemovePrimitive,
  FileUploadItemSize as FileUploadItemSizePrimitive,
  FileUploadList as FileUploadListPrimitive,
  FileUploadRoot as FileUploadRootPrimitive,
  FileUploadTrigger as FileUploadTriggerPrimitive,
} from '@hamur/ui-angular/file-upload'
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
} from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10). The Trigger, ItemRemove and
// Clear take the `buttonVariants` the button item exports; they do not extend `Button`, whose
// host directive is the Base UI Button, not the file upload's.

/** `<div uiFileUpload multiple [maxFiles]="5" (valueChange)="files = $event.value">`. */
@Directive({
  selector: '[uiFileUpload]',
  hostDirectives: [
    {
      directive: FileUploadRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'accept',
        'multiple',
        'maxFiles',
        'maxSize',
        'minSize',
        'validate',
        'directory',
        'capture',
        'allowDrop',
        'allowPaste',
        'preventDocumentDrop',
        'disabled',
        'readOnly',
        'required',
        'labels',
        'locale',
        'name',
        'form',
        'id',
        'inputRef',
        'className',
        'styleFn',
        'actionsRef',
      ],
      outputs: ['valueChange', 'fileReject'],
    },
  ],
  host: { 'data-slot': 'file-upload', '[class]': 'computedClass()' },
})
class FileUpload {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fileUploadClassName, this.userClass()))
}

/** `<div uiFileUploadDropzone>`: lucide's Upload above the content, or a default text. */
@Component({
  selector: '[uiFileUploadDropzone]',
  hostDirectives: [
    {
      directive: FileUploadDropzonePrimitive,
      inputs: ['openOnPress', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'file-upload-dropzone', '[class]': 'computedClass()' },
  template: `
    <span [attr.class]="iconClassName">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12" />
        <path d="m17 8-5-5-5 5" />
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      </svg>
    </span>
    <ng-content>Drag files here or click to browse</ng-content>
  `,
})
class FileUploadDropzone {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = fileUploadDropzoneIconClassName
  protected readonly computedClass = computed(() =>
    cn(fileUploadDropzoneClassName, this.userClass()),
  )
}

/** `<button uiFileUploadTrigger>Browse</button>`, the button item's outline variant at size sm. */
@Directive({
  selector: '[uiFileUploadTrigger]',
  hostDirectives: [
    {
      directive: FileUploadTriggerPrimitive,
      inputs: ['nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'file-upload-trigger', '[class]': 'computedClass()' },
})
class FileUploadTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/**
 * `<ul uiFileUploadList #list="uiFileUploadList">` with an Item for each of `files()`:
 * `@for (file of list.files(); track file)`.
 */
@Directive({
  selector: '[uiFileUploadList]',
  exportAs: 'uiFileUploadList',
  hostDirectives: [
    { directive: FileUploadListPrimitive, inputs: ['rejected', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'file-upload-list', '[class]': 'computedClass()' },
})
class FileUploadList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The files the list shows, in order: the value, or the last attempt's rejections. */
  readonly files = inject(FileUploadListPrimitive).files
  protected readonly computedClass = computed(() => cn(fileUploadListClassName, this.userClass()))
}

/** `<li uiFileUploadItem [file]="file">`. */
@Directive({
  selector: '[uiFileUploadItem]',
  hostDirectives: [
    {
      directive: FileUploadItemPrimitive,
      inputs: ['file', 'status', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'file-upload-item', '[class]': 'computedClass()' },
})
class FileUploadItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fileUploadItemClassName, this.userClass()))
}

/** `<img uiFileUploadItemPreview>`, shown for an image file only. */
@Directive({
  selector: '[uiFileUploadItemPreview]',
  hostDirectives: [
    { directive: FileUploadItemPreviewPrimitive, inputs: ['alt', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'file-upload-item-preview', '[class]': 'computedClass()' },
})
class FileUploadItemPreview {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(fileUploadItemPreviewClassName, this.userClass()),
  )
}

/** `<span uiFileUploadItemName>`. */
@Directive({
  selector: '[uiFileUploadItemName]',
  hostDirectives: [{ directive: FileUploadItemNamePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'file-upload-item-name', '[class]': 'computedClass()' },
})
class FileUploadItemName {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(fileUploadItemNameClassName, this.userClass()),
  )
}

/** `<span uiFileUploadItemSize>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiFileUploadItemSize]',
  hostDirectives: [
    { directive: FileUploadItemSizePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'file-upload-item-size', '[class]': 'computedClass()' },
})
class FileUploadItemSize {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(fileUploadItemSizeClassName, this.userClass()),
  )
}

/** `<span uiFileUploadItemError>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiFileUploadItemError]',
  hostDirectives: [
    {
      directive: FileUploadItemErrorPrimitive,
      inputs: ['children', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'file-upload-item-error', '[class]': 'computedClass()' },
})
class FileUploadItemError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(fileUploadItemErrorClassName, this.userClass()),
  )
}

/** `<button uiFileUploadItemRemove>`: lucide's X unless it has content of its own. */
@Component({
  selector: '[uiFileUploadItemRemove]',
  hostDirectives: [
    { directive: FileUploadItemRemovePrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'file-upload-item-remove', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class FileUploadItemRemove {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      fileUploadItemRemoveClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiFileUploadClear>`: lucide's Trash 2 unless it has content of its own. */
@Component({
  selector: '[uiFileUploadClear]',
  hostDirectives: [
    {
      directive: FileUploadClearPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'file-upload-clear', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M10 11v6" />
        <path d="M14 11v6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M3 6h18" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </svg>
    </ng-content>
  `,
})
class FileUploadClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      fileUploadClearClassName,
      this.userClass(),
    ),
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
