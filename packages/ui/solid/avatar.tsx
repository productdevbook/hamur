import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Avatar as AvatarPrimitive } from '@hamur/ui-solid/avatar'
import type { AvatarFallbackProps, AvatarImageProps, AvatarRootProps } from '@hamur/ui-solid/avatar'
import {
  avatarBadgeClassName,
  avatarClassName,
  avatarFallbackClassName,
  avatarGroupClassName,
  avatarGroupCountClassName,
  avatarImageClassName,
} from '../styles/avatar.ts'
import { cn } from '../styles/utils.ts'

function Avatar(props: AvatarRootProps & { size?: 'default' | 'sm' | 'lg' }) {
  const rest = omit(props, 'class', 'size')
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={props.size ?? 'default'}
      class={cn(avatarClassName, props.class)}
      {...rest}
    />
  )
}

function AvatarImage(props: AvatarImageProps) {
  const rest = omit(props, 'class')
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      class={cn(avatarImageClassName, props.class)}
      {...rest}
    />
  )
}

function AvatarFallback(props: AvatarFallbackProps) {
  const rest = omit(props, 'class')
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      class={cn(avatarFallbackClassName, props.class)}
      {...rest}
    />
  )
}

function AvatarBadge(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return <span data-slot="avatar-badge" class={cn(avatarBadgeClassName, props.class)} {...rest} />
}

function AvatarGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="avatar-group" class={cn(avatarGroupClassName, props.class)} {...rest} />
}

function AvatarGroupCount(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="avatar-group-count"
      class={cn(avatarGroupCountClassName, props.class)}
      {...rest}
    />
  )
}

export { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage }
