/**
 * `/ui/themes` (10 · Docs, BN-318): the preset themes (shadcn's base colors, the registry's
 * `theme-<name>` items) previewed on the built components, each token editable in light and dark,
 * and the CSS block and CLI command of the chosen preset. The editor and previews are
 * `app/ui-themes/ThemeEditor.tsx`; they render after hydration, as the component previews do.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiThemes } from '#server'
import { Suspense, lazy, useEffect, useState } from 'react'
import { UiLayout, addCommand } from '../../components/UiLayout'
import '../../lib/ui-tailwind.css'

const ThemeEditor = lazy(() =>
  import('../../ui-themes/ThemeEditor').then((mod) => ({ default: mod.ThemeEditor })),
)

function useHydrated() {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  return hydrated
}

export const reads = { page: read(getUiThemes) }

export default function UiThemes() {
  const { presets, origin, tools } = useData(reads).page
  useHead({ title: 'Themes · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  const hydrated = useHydrated()
  return (
    <UiLayout
      section="Getting started"
      title="Themes"
      lead="Five preset themes, shadcn/ui's base colors. Pick one, change any token in light and dark, and copy the result."
      toc={[
        { id: 'preview', label: 'Preview' },
        { id: 'tokens', label: 'Tokens' },
        { id: 'export', label: 'Export' },
      ]}
    >
      {(fw) => (
        <>
          <h2 id="preview" className="u-h2">
            Preview
          </h2>
          <p className="u-p">
            The previews are the registry's React components. Each preset is an item:{' '}
            {presets.map((p, i) => (
              <span key={p.name}>
                {i > 0 && ', '}
                <code>theme-{p.name}</code>
              </span>
            ))}
            . Light and Dark switch the site's theme, so the previews show the mode being edited.
          </p>
          {hydrated ? (
            <Suspense fallback={<p className="u-p">Loading the editor…</p>}>
              <ThemeEditor
                presets={presets}
                commandOf={(name) =>
                  addCommand(
                    fw.id,
                    `${origin}/r/${fw.id === 'svelte' ? 'shadcn-svelte' : fw.id}/theme-${name}.json`,
                    tools,
                  )
                }
              />
            </Suspense>
          ) : (
            <p className="u-p">Loading the editor…</p>
          )}
        </>
      )}
    </UiLayout>
  )
}
