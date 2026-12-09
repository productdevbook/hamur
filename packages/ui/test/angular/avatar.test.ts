// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '../../angular/avatar/avatar.ts'
import * as styles from '../../styles/avatar.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Avatar, AvatarImage, AvatarFallback, AvatarBadge, AvatarGroup, AvatarGroupCount]

describe('Avatar', () => {
  itRendersParts([
    {
      name: 'Avatar',
      imports: parts,
      template: `<span uiAvatar class="mt-7"></span>`,
      slot: 'avatar',
      tag: 'span',
      className: styles.avatarClassName,
    },
    {
      name: 'AvatarFallback',
      imports: parts,
      template: `<span uiAvatar><span uiAvatarFallback class="mt-7"></span></span>`,
      slot: 'avatar-fallback',
      tag: 'span',
      className: styles.avatarFallbackClassName,
    },
    {
      name: 'AvatarBadge',
      imports: parts,
      template: `<span uiAvatarBadge class="mt-7"></span>`,
      slot: 'avatar-badge',
      tag: 'span',
      className: styles.avatarBadgeClassName,
    },
    {
      name: 'AvatarGroup',
      imports: parts,
      template: `<div uiAvatarGroup class="mt-7"></div>`,
      slot: 'avatar-group',
      tag: 'div',
      className: styles.avatarGroupClassName,
    },
    {
      name: 'AvatarGroupCount',
      imports: parts,
      template: `<div uiAvatarGroupCount class="mt-7"></div>`,
      slot: 'avatar-group-count',
      tag: 'div',
      className: styles.avatarGroupCountClassName,
    },
  ])

  it.each([{ size: 'default' as const }, { size: 'sm' as const }, { size: 'lg' as const }])(
    'size="$size" writes data-size, which the size classes key on',
    async ({ size }) => {
      const attribute = size === 'default' ? '' : ` [size]="'${size}'"`
      await renderTemplate(parts, `<span uiAvatar${attribute}></span>`)
      expect(slot('avatar')!.getAttribute('data-size')).toBe(size)
    },
  )

  // jsdom loads no image, so Base UI keeps the image out of the page and shows the fallback.
  it('shows the fallback and not the image while the image has not loaded', async () => {
    await renderTemplate(
      parts,
      `<span uiAvatar>
        <img uiAvatarImage [src]="'https://example.com/a.png'" alt="" />
        <span uiAvatarFallback>CN</span>
      </span>`,
    )
    expect(slot('avatar-image')).toBe(null)
    expect(slot('avatar-fallback')!.textContent).toBe('CN')
  })
})
