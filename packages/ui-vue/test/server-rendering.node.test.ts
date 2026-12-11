// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, Fragment, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compositions } from './server/compositions'
import { showcaseExamples } from './server/showcase'

// BN-175: the parts render on a server, where there is no `document` or `window` at all
// (`test/server-rendering.test.ts` renders the same trees in jsdom and hydrates them).
describe('server rendering without a DOM', () => {
  it('runs with no DOM globals', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof window).toBe('undefined')
  })

  it.each([...compositions, ...showcaseExamples])(
    '$name: renders to a string',
    async ({ render }) => {
      const warnings: string[] = []
      const errors: unknown[] = []
      const app = createSSRApp(
        defineComponent({
          setup: () => () => {
            const result = render()
            return Array.isArray(result) ? h(Fragment, result) : result
          },
        }),
      )
      app.config.warnHandler = (message) => {
        warnings.push(message)
      }
      app.config.errorHandler = (err: any) => {
        errors.push(err)
      }

      const html = await renderToString(app)

      expect(errors).toEqual([])
      expect(warnings).toEqual([])
      expect(html).not.toBe('')
    },
  )

  it('Splitter: renders the inline flex sizes and logs no warning on the server', async () => {
    const composition = compositions.find(({ name }) => name === 'Splitter')!
    const warn = vi.spyOn(console, 'warn')
    try {
      const html = await renderToString(
        createSSRApp(defineComponent({ setup: () => composition.render })),
      )
      await new Promise((resolve) => {
        setTimeout(resolve, 10)
      })

      expect(html).toContain('flex:0 0 200px;min-width:120px;')
      expect(html).toContain('flex:70 1 0px;')
      expect(html).toContain('flex:30 1 0px;')
      expect(html).toMatch(/<div[^>]*role="separator"[^>]*tabindex="0"/)
      expect(html).toContain('aria-valuenow=')
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('Composite: renders the tab stop on the starting Item on the server', async () => {
    const composition = compositions.find(({ name }) => name === 'Composite')!
    const html = await renderToString(
      createSSRApp(defineComponent({ setup: () => composition.render })),
    )

    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(html).toMatch(/<button[^>]*tabindex="0"[^>]*>Italic</)
    expect(html).toMatch(/<button[^>]*tabindex="-1"[^>]*>Bold</)
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Underline</)
  })

  it('Breadcrumb: renders the collapsed trail and logs no warning on the server', async () => {
    const composition = compositions.find(({ name }) => name === 'Breadcrumb')!
    const warn = vi.spyOn(console, 'warn')
    try {
      const html = await renderToString(
        createSSRApp(defineComponent({ setup: () => composition.render })),
      )
      await new Promise((resolve) => {
        setTimeout(resolve, 10)
      })

      expect(html).toContain('<nav data-slot="breadcrumb" aria-label="Breadcrumb">')
      expect(html).toContain('aria-label="Show hidden levels"')
      expect(html).toContain(
        '<span data-slot="breadcrumb-page" aria-current="page">Breadcrumb</span>',
      )
      expect(html).not.toContain('>Docs<')
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('Rating in a Field: logs no warning on the server', async () => {
    const composition = compositions.find(({ name }) => name === 'Rating in a Field')!
    const warn = vi.spyOn(console, 'warn')
    try {
      await renderToString(createSSRApp(defineComponent({ setup: () => composition.render })))
      await new Promise((resolve) => {
        setTimeout(resolve, 10)
      })

      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
