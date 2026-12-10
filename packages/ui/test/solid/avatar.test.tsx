import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '../../solid/avatar.tsx'
import * as styles from '../../styles/avatar.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const inAvatar = (child: () => JSX.Element) => <Avatar>{child()}</Avatar>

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
      await render(() => <Avatar size={size === 'default' ? undefined : size} />)
      expect(slot('avatar')!.getAttribute('data-size')).toBe(size)
    },
  )

  // jsdom loads no image, so Base UI keeps the image unmounted and shows the fallback.
  it('shows the fallback and not the image while the image has not loaded', async () => {
    await render(() => (
      <Avatar>
        <AvatarImage src="https://example.com/a.png" alt="" />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>
    ))
    expect(slot('avatar-image')).toBe(null)
    expect(slot('avatar-fallback')!.textContent).toBe('CN')
  })
})
