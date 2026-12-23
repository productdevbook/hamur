/** `/ui`: the styled layer's first page (`components/UiStart.tsx`). */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiHome, getUiIntroduction, getUiItem, getUiThemes } from '#server'
import { UiStart } from '../../components/UiStart'

export const reads = {
  home: read(getUiHome),
  intro: read(getUiIntroduction),
  themes: read(getUiThemes),
  example: read(getUiItem, { name: 'switch' }),
}

export default function UiHome() {
  const { home, intro, themes, example } = useData(reads)
  useHead({
    title: 'UI',
    titleTemplate: '%s %separator %site.name %separator Styled components for every framework',
    meta: [
      {
        name: 'description',
        content:
          'Styled components you copy into your app, on the same headless parts in React, Vue, Svelte, Solid and Angular.',
      },
      { name: 'robots', content: 'noindex' },
    ],
  })
  return (
    <UiStart
      items={home.items}
      origin={home.origin}
      tools={home.tools}
      switchItem={example.item}
      presets={themes.presets}
      notice={intro.notice}
    />
  )
}
