/** `/ui/introduction`: the page of `/ui` at its older address. */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiHome, getUiIntroduction, getUiItem, getUiThemes } from '#server'
import { UiStart } from '../../components/UiStart'

export const reads = {
  home: read(getUiHome),
  intro: read(getUiIntroduction),
  themes: read(getUiThemes),
  example: read(getUiItem, { name: 'switch' }),
}

export default function UiIntroduction() {
  const { home, intro, themes, example } = useData(reads)
  useHead({
    title: 'Introduction · UI',
    link: [{ rel: 'canonical', href: 'https://hamur.dev/ui' }],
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
