import { Directive, computed, input } from '@angular/core'
import {
  AvatarFallback as AvatarFallbackPrimitive,
  AvatarImage as AvatarImagePrimitive,
  AvatarRoot as AvatarRootPrimitive,
} from '@hamur/ui-angular/avatar'
import {
  avatarBadgeClassName,
  avatarClassName,
  avatarFallbackClassName,
  avatarGroupClassName,
  avatarGroupCountClassName,
  avatarImageClassName,
} from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<span uiAvatar size="sm">`: the sizes key on `data-size`. */
@Directive({
  selector: '[uiAvatar]',
  hostDirectives: [{ directive: AvatarRootPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'avatar', '[attr.data-size]': 'size()', '[class]': 'computedClass()' },
})
class Avatar {
  readonly size = input<'default' | 'sm' | 'lg'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarClassName, this.userClass()))
}

/** `<img uiAvatarImage src="/a.png" alt="">`: Base UI keeps it out of the page until it loads. */
@Directive({
  selector: '[uiAvatarImage]',
  hostDirectives: [
    {
      directive: AvatarImagePrimitive,
      inputs: [
        'src',
        'srcSet',
        'sizes',
        'crossOrigin',
        'referrerPolicy',
        'keepMounted',
        'className',
        'styleFn',
      ],
      outputs: ['loadingStatusChange'],
    },
  ],
  host: { 'data-slot': 'avatar-image', '[class]': 'computedClass()' },
})
class AvatarImage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarImageClassName, this.userClass()))
}

@Directive({
  selector: '[uiAvatarFallback]',
  hostDirectives: [
    { directive: AvatarFallbackPrimitive, inputs: ['delay', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'avatar-fallback', '[class]': 'computedClass()' },
})
class AvatarFallback {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarFallbackClassName, this.userClass()))
}

/** `<span uiAvatarBadge>`: a plain element, as in base-vega. */
@Directive({
  selector: '[uiAvatarBadge]',
  host: { 'data-slot': 'avatar-badge', '[class]': 'computedClass()' },
})
class AvatarBadge {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarBadgeClassName, this.userClass()))
}

@Directive({
  selector: '[uiAvatarGroup]',
  host: { 'data-slot': 'avatar-group', '[class]': 'computedClass()' },
})
class AvatarGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiAvatarGroupCount]',
  host: { 'data-slot': 'avatar-group-count', '[class]': 'computedClass()' },
})
class AvatarGroupCount {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(avatarGroupCountClassName, this.userClass()))
}

export { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage }
