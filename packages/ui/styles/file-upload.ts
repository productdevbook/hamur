// No shadcn item: hamur's File Upload, with its component ID as slug (BN-331, question 10;
// docs/design/log/file-upload.md, decision 22). The Dropzone is a dashed card that turns `primary`
// under `data-dragging` and `destructive` under `data-drag-reject`; the Trigger, ItemRemove and
// Clear take `button`'s `buttonVariants` (in the framework files). Each Item is laid out as the
// `attachment` item's horizontal card (styles/attachment.ts): the preview as its image media, the
// name as its title, the size or the error as its description, the remove button as its action,
// keyed on the Item's own `data-rejected` and `data-status` instead of `data-state`.

export const fileUploadClassName = 'flex w-full min-w-0 flex-col gap-3'

export const fileUploadDropzoneClassName =
  'flex w-full min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input px-6 py-8 text-center text-sm text-muted-foreground transition-[color,background-color,border-color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-dragging:border-primary data-dragging:bg-muted/50 data-dragging:text-foreground data-drag-reject:border-destructive data-drag-reject:bg-destructive/5 data-drag-reject:text-destructive data-invalid:border-destructive data-disabled:cursor-not-allowed data-disabled:opacity-50 [&[role=button]]:cursor-pointer [&[role=button]]:hover:bg-muted/50 [&[role=button]]:data-disabled:cursor-not-allowed [&[role=button]]:data-readonly:cursor-default dark:bg-input/30 dark:data-drag-reject:bg-destructive/10'

/** The round badge of the upload icon, at the top of the Dropzone. */
export const fileUploadDropzoneIconClassName =
  'flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground [&_svg]:pointer-events-none [&_svg]:size-5'

export const fileUploadListClassName = 'flex w-full min-w-0 flex-col gap-2 data-empty:hidden'

/**
 * A grid: the preview spans both rows of the first column, the name and the size or error stack in
 * the next, the remove button spans both rows of the last.
 */
export const fileUploadItemClassName =
  'group/file-upload-item relative grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl border bg-card px-2.5 py-2 text-sm text-card-foreground transition-colors has-data-[slot=file-upload-item-preview]:grid-cols-[auto_minmax(0,1fr)_auto] has-data-[slot=file-upload-item-preview]:p-2 data-rejected:border-destructive/30 data-[status=error]:border-destructive/30 data-[status=idle]:border-dashed'

export const fileUploadItemPreviewClassName =
  'row-span-2 aspect-square w-10 shrink-0 overflow-hidden rounded-lg bg-muted object-cover group-data-[status=processing]/file-upload-item:opacity-60 group-data-[status=uploading]/file-upload-item:opacity-60'

export const fileUploadItemNameClassName =
  'col-start-1 block max-w-full min-w-0 truncate leading-tight font-medium group-has-data-[slot=file-upload-item-preview]/file-upload-item:col-start-2 group-data-[status=processing]/file-upload-item:motion-safe:animate-pulse group-data-[status=uploading]/file-upload-item:motion-safe:animate-pulse'

export const fileUploadItemSizeClassName =
  'col-start-1 mt-0.5 block max-w-full min-w-0 truncate text-xs leading-tight text-muted-foreground tabular-nums group-has-data-[slot=file-upload-item-preview]/file-upload-item:col-start-2'

export const fileUploadItemErrorClassName =
  'col-start-1 mt-0.5 block max-w-full min-w-0 truncate text-xs leading-tight text-destructive/80 group-has-data-[slot=file-upload-item-preview]/file-upload-item:col-start-2'

/** Placed in the last column over both rows, wherever the Item writes it. */
export const fileUploadItemRemoveClassName =
  'col-start-2 row-span-2 row-start-1 group-has-data-[slot=file-upload-item-preview]/file-upload-item:col-start-3'

export const fileUploadClearClassName = 'self-end'
