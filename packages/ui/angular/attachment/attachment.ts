import { Directive, ElementRef, computed, inject, input } from '@angular/core'
import { Button as ButtonPrimitive } from '@hamur/ui-angular/button'
import { useRender } from '@hamur/ui-angular/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  attachmentActionsClassName,
  attachmentContentClassName,
  attachmentDescriptionClassName,
  attachmentGroupClassName,
  attachmentMediaVariants,
  attachmentTitleClassName,
  attachmentTriggerClassName,
  attachmentVariants,
} from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type AttachmentVariants = VariantProps<typeof attachmentVariants>
type AttachmentMediaVariants = VariantProps<typeof attachmentMediaVariants>
type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

/** `<div uiAttachment state="uploading" size="sm" orientation="vertical">`. */
@Directive({
  selector: '[uiAttachment]',
  host: {
    'data-slot': 'attachment',
    '[attr.data-state]': 'state()',
    '[attr.data-size]': 'size()',
    '[attr.data-orientation]': 'orientation()',
    '[class]': 'computedClass()',
  },
})
class Attachment {
  readonly state = input<'idle' | 'uploading' | 'processing' | 'error' | 'done'>('done')
  readonly size = input<AttachmentVariants['size']>('default')
  readonly orientation = input<AttachmentVariants['orientation']>('horizontal')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      attachmentVariants({ size: this.size(), orientation: this.orientation() }),
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiAttachmentMedia]',
  host: {
    'data-slot': 'attachment-media',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class AttachmentMedia {
  readonly variant = input<AttachmentMediaVariants['variant']>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(attachmentMediaVariants({ variant: this.variant() }), this.userClass()),
  )
}

@Directive({
  selector: '[uiAttachmentContent]',
  host: { 'data-slot': 'attachment-content', '[class]': 'computedClass()' },
})
class AttachmentContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(attachmentContentClassName, this.userClass()),
  )
}

/** `<span uiAttachmentTitle>`. */
@Directive({
  selector: '[uiAttachmentTitle]',
  host: { 'data-slot': 'attachment-title', '[class]': 'computedClass()' },
})
class AttachmentTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(attachmentTitleClassName, this.userClass()))
}

/** `<span uiAttachmentDescription>`. */
@Directive({
  selector: '[uiAttachmentDescription]',
  host: { 'data-slot': 'attachment-description', '[class]': 'computedClass()' },
})
class AttachmentDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(attachmentDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAttachmentActions]',
  host: { 'data-slot': 'attachment-actions', '[class]': 'computedClass()' },
})
class AttachmentActions {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(attachmentActionsClassName, this.userClass()),
  )
}

/**
 * `<button uiAttachmentAction aria-label="Remove">`: a Base UI button styled as the button item's
 * ghost variant at size `icon-xs` by default.
 */
@Directive({
  selector: '[uiAttachmentAction]',
  hostDirectives: [
    {
      directive: ButtonPrimitive,
      inputs: [
        'disabled',
        'focusableWhenDisabled',
        'nativeButton',
        'className',
        'styleFn',
        'clickAction',
        'onActionError',
      ],
    },
  ],
  host: { 'data-slot': 'attachment-action', '[class]': 'computedClass()' },
})
class AttachmentAction {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/**
 * `<button uiAttachmentTrigger aria-label="Open report.pdf">`, the attachment's whole area. The
 * state of `useRender` gives `data-slot`; React's `render={<a />}` is the element the template
 * writes: `<a uiAttachmentTrigger href="/report.pdf">`. A `button` without a `type` gets
 * `type="button"`.
 */
@Directive({ selector: '[uiAttachmentTrigger]' })
class AttachmentTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly type =
    this.element.tagName === 'BUTTON' ? (this.element.getAttribute('type') ?? 'button') : undefined

  constructor() {
    useRender({
      state: { slot: 'attachment-trigger' },
      props: () => ({
        type: this.type,
        className: cn(attachmentTriggerClassName, this.userClass()),
      }),
    })
  }
}

@Directive({
  selector: '[uiAttachmentGroup]',
  host: { 'data-slot': 'attachment-group', '[class]': 'computedClass()' },
})
class AttachmentGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(attachmentGroupClassName, this.userClass()))
}

export {
  Attachment,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
  AttachmentTrigger,
}
