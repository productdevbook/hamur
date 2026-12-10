import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { Basic, compositionStart, edit, focus, isOpen, options, ported, type } from './fixtures'

/**
 * Row 31 on Android, where composition events are unreliable: the query is refiltered while an
 * IME composes. The platform module is mocked for the whole file, as upstream's
 * `ComboboxInput.android.test.tsx` does.
 */

// By path: this package has no `@hamur/ui-utils` to resolve the bare id from, and every adapter's
// `@hamur/ui-utils/platform` resolves to this file.
vi.mock('../../../../packages/ui-utils/src/platform/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../packages/ui-utils/src/platform/index.ts')>()
  return {
    ...actual,
    platform: {
      ...actual.platform,
      os: {
        ...actual.platform.os,
        android: true,
      },
    },
  }
})

describe.skipIf(!ported)('<MentionInput /> on Android', () => {
  const { render } = createRenderer()

  it('refilters the list while composing', async () => {
    await render(<Basic />)
    await focus()
    await type('Hi @')
    expect(isOpen()).toBe(true)
    expect(options()).toHaveLength(5)

    await compositionStart()
    await edit('Hi @al', { inputType: 'insertCompositionText', data: 'al', isComposing: true })

    expect(options()).toEqual(['Alice', 'Alan'])
  })
})
