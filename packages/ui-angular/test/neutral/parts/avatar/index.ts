import { AvatarFallback, AvatarImage, AvatarRoot } from '../../../../src/avatar'
import type { PartDef } from '../../renderer'

export const Avatar = {
  Root: { kind: 'part', directive: AvatarRoot, tag: 'span', outputs: {} } satisfies PartDef,
  Image: {
    kind: 'part',
    directive: AvatarImage,
    tag: 'img',
    outputs: {
      onLoadingStatusChange: ['loadingStatusChange', (status) => [status]],
    },
  } satisfies PartDef,
  Fallback: {
    kind: 'part',
    directive: AvatarFallback,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
