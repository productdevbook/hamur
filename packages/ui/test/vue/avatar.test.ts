import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/avatar.ts'
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '../../vue/avatar'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inAvatar = (child: VNode) => h(Avatar, null, () => child)

describe('Avatar', () => {
  itRendersParts([
    {
      name: 'Avatar',
      Component: Avatar,
      slot: 'avatar',
      tag: 'span',
      className: styles.avatarClassName,
    },
    {
      name: 'AvatarFallback',
      Component: AvatarFallback,
      wrap: inAvatar,
      slot: 'avatar-fallback',
      tag: 'span',
      className: styles.avatarFallbackClassName,
    },
    {
      name: 'AvatarBadge',
      Component: AvatarBadge,
      slot: 'avatar-badge',
      tag: 'span',
      className: styles.avatarBadgeClassName,
    },
    {
      name: 'AvatarGroup',
      Component: AvatarGroup,
      slot: 'avatar-group',
      tag: 'div',
      className: styles.avatarGroupClassName,
    },
    {
      name: 'AvatarGroupCount',
      Component: AvatarGroupCount,
      slot: 'avatar-group-count',
      tag: 'div',
      className: styles.avatarGroupCountClassName,
    },
  ])

  it.each([{ size: 'default' as const }, { size: 'sm' as const }, { size: 'lg' as const }])(
    'size="$size" writes data-size, which the size classes key on',
    async ({ size }) => {
      await render(() => h(Avatar, { size: size === 'default' ? undefined : size }))
      expect(slot('avatar')!.getAttribute('data-size')).toBe(size)
    },
  )

  // jsdom loads no image, so Base UI keeps the image unmounted and shows the fallback.
  it('shows the fallback and not the image while the image has not loaded', async () => {
    await render(() =>
      h(Avatar, null, () => [
        h(AvatarImage, { src: 'https://example.com/a.png', alt: '' }),
        h(AvatarFallback, null, () => 'CN'),
      ]),
    )
    expect(slot('avatar-image')).toBe(null)
    expect(slot('avatar-fallback')!.textContent).toBe('CN')
  })
})
