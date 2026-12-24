/**
 * `/ui/create`: build a theme for the styled layer on live components, and take it with
 * one command. The theme is in the address (`?c=`, `lib/ui-create.ts`). The builder is
 * `app/ui-create/Creator.tsx`, rendered after hydration.
 */
import { read, useData, useHead, useHydrated } from '@hamur/adapter-react'
import { getUiCreate } from '#server'
import { Shell } from '../../components/Shell'
import { Case } from '../../components/parts'
import { Down } from '../../components/Down'
import { Wait } from '../../components/Wait'
import { later } from '../../lib/later'
import { creator, creatorKeys } from '../../lib/shapes/create'
import { useUiFramework } from '../../lib/ui-framework'
import '../../lib/component-page.css'
import '../../lib/ui-tailwind.css'
import '../../ui-create/fonts.css'
import '../../ui-create/create.css'

const Creator = later(() =>
  import('../../ui-create/Creator').then((mod) => ({ default: mod.Creator })),
)

const HEAD = {
  title: 'Create',
  titleTemplate: '%s %separator %site.name %separator Make a theme',
  meta: [
    {
      name: 'description',
      content:
        'Pick the style, colors, fonts, icons and radius of your components on a live preview, and add the theme to your app with one command.',
    },
    { name: 'robots', content: 'noindex' },
  ],
}

export const reads = { page: read(getUiCreate) }

export default function UiCreate() {
  const data = useData(reads).page
  useHead(HEAD)
  const hydrated = useHydrated()
  const framework = useUiFramework()
  return (
    <Shell area="styled" side={false} framework={framework}>
      <Wait
        shape={creator}
        pending={!hydrated}
        around={(late) => (
          <header className="u-wall uc-make">
            <div className="uc-top">
              <h1>Make a theme</h1>
              <Case join className="uc-keys" style={{ padding: 0 }}>
                <Down shape={creatorKeys} />
              </Case>
            </div>
            <div className="uc-frame uc-late">{late}</div>
          </header>
        )}
      >
        <Creator data={data} fw={framework[0]} setFramework={framework[1]} />
      </Wait>
    </Shell>
  )
}
