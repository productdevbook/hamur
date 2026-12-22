/**
 * `/ui/create` (10 · Docs): build a theme for the styled layer on live components, and take it with
 * one command. The page is a screen of its own, outside the docs shell; the theme is in the address
 * (`?c=`, `lib/ui-create.ts`). The builder is `app/ui-create/Creator.tsx`, rendered after hydration.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiCreate } from '#server'
import { Suspense, lazy, useEffect, useState } from 'react'
import { PageToasts } from '../../components/LivePreview'
import '../../lib/component-page.css'
import '../../lib/ui-tailwind.css'
import '../../ui-create/fonts.css'
import '../../ui-create/create.css'

const Creator = lazy(() =>
  import('../../ui-create/Creator').then((mod) => ({ default: mod.Creator })),
)

const HEAD = {
  title: 'Create',
  titleTemplate: '%s %separator %site.name %separator Shape your own UI',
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
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  const loading = (
    <main className="uc uc-loading">
      <h1>Shape your own UI</h1>
      <p>Loading the builder…</p>
    </main>
  )
  return (
    <PageToasts>
      {hydrated ? (
        <Suspense fallback={loading}>
          <Creator data={data} />
        </Suspense>
      ) : (
        loading
      )}
    </PageToasts>
  )
}
