import { merge, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { useRender } from '@hamur/ui-solid/use-render'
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
} from '../styles/attachment.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

function Attachment(
  props: ComponentProps<'div'> &
    VariantProps<typeof attachmentVariants> & {
      state?: 'idle' | 'uploading' | 'processing' | 'error' | 'done'
    },
) {
  const rest = omit(props, 'class', 'state', 'size', 'orientation')
  return (
    <div
      data-slot="attachment"
      data-state={props.state ?? 'done'}
      data-size={props.size ?? 'default'}
      data-orientation={props.orientation ?? 'horizontal'}
      class={cn(
        attachmentVariants({
          size: props.size ?? 'default',
          orientation: props.orientation ?? 'horizontal',
        }),
        props.class,
      )}
      {...rest}
    />
  )
}

function AttachmentMedia(
  props: ComponentProps<'div'> & VariantProps<typeof attachmentMediaVariants>,
) {
  const rest = omit(props, 'class', 'variant')
  return (
    <div
      data-slot="attachment-media"
      data-variant={props.variant ?? 'icon'}
      class={cn(attachmentMediaVariants({ variant: props.variant ?? 'icon' }), props.class)}
      {...rest}
    />
  )
}

function AttachmentContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="attachment-content"
      class={cn(attachmentContentClassName, props.class)}
      {...rest}
    />
  )
}

function AttachmentTitle(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      data-slot="attachment-title"
      class={cn(attachmentTitleClassName, props.class)}
      {...rest}
    />
  )
}

function AttachmentDescription(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      data-slot="attachment-description"
      class={cn(attachmentDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function AttachmentActions(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="attachment-actions"
      class={cn(attachmentActionsClassName, props.class)}
      {...rest}
    />
  )
}

function AttachmentAction(props: ComponentProps<typeof Button>) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <Button
      data-slot="attachment-action"
      variant={props.variant ?? 'ghost'}
      size={props.size ?? 'icon-xs'}
      class={cn(props.class)}
      {...rest}
    />
  )
}

function AttachmentTrigger(
  props: Omit<ComponentProps<'button'>, 'ref'> &
    Pick<useRender.Parameters<{ slot: string }, HTMLButtonElement, undefined>, 'ref' | 'render'>,
) {
  const rest = omit(props, 'class', 'type', 'render', 'ref')
  return useRender({
    defaultTagName: 'button',
    props: merge(rest, {
      get type() {
        return props.render ? props.type : (props.type ?? 'button')
      },
      get class() {
        return cn(attachmentTriggerClassName, props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: { slot: 'attachment-trigger' },
  })
}

function AttachmentGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="attachment-group" class={cn(attachmentGroupClassName, props.class)} {...rest} />
  )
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
