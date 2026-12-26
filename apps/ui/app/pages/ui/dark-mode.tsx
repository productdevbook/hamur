/**
 * `/ui/dark-mode`: the two value sets, the `.dark` class and the `dark:` variant (read
 * from `packages/ui/tokens/base.css` at build time), the color mode store, its script in the
 * framework's page shell, and a toggle in that framework.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiDarkMode } from '#server'
import { getColorModePrehydrationScript } from '@hamur/ui-react/color-mode'
import { Cap } from '../../components/Cap'
import { Case, CodeBlock, Section, Wall } from '../../components/parts'
import { Article, type TocItem } from '../../components/Shell'
import { FileBlock, UI_CRUMB, UiLayout, UiPager, uiLinks } from '../../components/UiLayout'
import { useTheme, useThemeChoice } from '../../lib/theme'
import { Invite } from '../../ui-themes/Invite'

const headScript = (storageKey?: string) => `<script>
  ${getColorModePrehydrationScript({ storageKey })}
</script>`

/** The file whose `<head>` runs before the app, per framework. */
const SHELL: Record<string, string> = {
  react: 'index.html',
  vue: 'index.html',
  solid: 'index.html',
  svelte: 'src/app.html',
  angular: 'src/index.html',
}

const TOGGLE: Record<string, { file: string; lang: string; code: string }> = {
  react: {
    file: 'src/components/theme-toggle.tsx',
    lang: 'tsx',
    code: `import { Button } from '@/components/ui/button'
import { useColorMode } from '@hamur/ui-react/color-mode'
import { colorMode } from '@/lib/color-mode'

export function ThemeToggle() {
  const { mode, setPreference } = useColorMode(colorMode)
  return (
    <Button
      variant="outline"
      aria-pressed={mode === 'dark'}
      onClick={() => setPreference(mode === 'dark' ? 'light' : 'dark')}
    >
      Dark mode
    </Button>
  )
}
`,
  },
  vue: {
    file: 'src/components/ThemeToggle.vue',
    lang: 'vue',
    code: `<script setup lang="ts">
import { useColorMode } from '@hamur/ui-vue/color-mode'
import { Button } from '@/components/ui/button'
import { colorMode } from '@/lib/color-mode'

const { mode, setPreference } = useColorMode(colorMode)
</script>

<template>
  <Button
    variant="outline"
    :aria-pressed="mode === 'dark'"
    @click="setPreference(mode === 'dark' ? 'light' : 'dark')"
  >
    Dark mode
  </Button>
</template>
`,
  },
  svelte: {
    file: 'src/lib/components/theme-toggle.svelte',
    lang: 'svelte',
    code: `<script lang="ts">
  import { useColorMode } from '@hamur/ui-svelte/color-mode'
  import { Button } from '#lib/components/ui/button/index.js'
  import { colorMode } from '#lib/color-mode.js'

  const color = useColorMode(colorMode)
</script>

<Button
  variant="outline"
  aria-pressed={color.mode === 'dark'}
  onclick={() => color.setPreference(color.mode === 'dark' ? 'light' : 'dark')}
>
  Dark mode
</Button>
`,
  },
  angular: {
    file: 'src/app/theme-toggle.ts',
    lang: 'typescript',
    code: `import { Component } from '@angular/core'
import { useColorMode } from '@hamur/ui-angular/color-mode'
import { Button } from '@/components/ui/button/button'
import { colorMode } from '@/lib/color-mode'

@Component({
  selector: 'app-theme-toggle',
  imports: [Button],
  template: \`
    <button uiButton variant="outline" [attr.aria-pressed]="color.mode() === 'dark'" (click)="toggle()">
      Dark mode
    </button>
  \`,
})
export class ThemeToggle {
  readonly color = useColorMode(colorMode)

  toggle() {
    this.color.setPreference(this.color.mode() === 'dark' ? 'light' : 'dark')
  }
}
`,
  },
  solid: {
    file: 'src/components/theme-toggle.tsx',
    lang: 'tsx',
    code: `import { useColorMode } from '@hamur/ui-solid/color-mode'
import { Button } from '@/components/ui/button'
import { colorMode } from '@/lib/color-mode'

export function ThemeToggle() {
  const { mode, setPreference } = useColorMode(colorMode)
  return (
    <Button
      variant="outline"
      aria-pressed={mode() === 'dark' ? 'true' : 'false'}
      onClick={() => setPreference(mode() === 'dark' ? 'light' : 'dark')}
    >
      Dark mode
    </Button>
  )
}
`,
  },
}

const storeCode = (fw: string) => `import { createColorMode } from '@hamur/ui-${fw}/color-mode'

export const colorMode = createColorMode()
`

const TOC: TocItem[] = [
  { id: 'modes', label: 'Light and dark' },
  { id: 'variant', label: 'The dark: variant' },
  { id: 'store', label: 'The color mode store' },
  { id: 'first-paint', label: 'Before the first paint' },
  { id: 'toggle', label: 'A toggle' },
  { id: 'system', label: 'Following the system' },
]

const MODES = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'System'],
] as const

export const reads = { page: read(getUiDarkMode) }

export default function UiDarkMode() {
  const { variant } = useData(reads).page
  useHead({ title: 'Dark mode · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  return (
    <UiLayout>
      {(fw) => {
        const toggle = TOGGLE[fw.id] ?? TOGGLE.react
        return (
          <>
            <div className="ui-split">
              <Wall
                crumb={UI_CRUMB}
                title="One class turns it dark"
                lead="Each token has a light and a dark value. A class on the root element picks the dark ones, for every component at once."
              >
                <Invite />
                <Modes />
              </Wall>
            </div>
            <Article toc={TOC} links={uiLinks('apps/ui/app/pages/ui/dark-mode.tsx')}>
              <Section id="modes" title="Light and dark">
                <p>
                  The theme writes every token twice. The values on <code>:root</code> are the light
                  mode and always apply. The values on <code>.dark</code> are the dark mode: once{' '}
                  <code>&lt;html class=&quot;dark&quot;&gt;</code> is set, they win:{' '}
                  <code>.dark</code> weighs the same as <code>:root</code> and comes after it.
                  Nothing in a component changes: a Dialog paints <code>bg-popover</code> in both
                  modes, and <code>--popover</code> is what moves.
                </p>
                <p>
                  A token without a dark value keeps its light one. The table on{' '}
                  <a href="/ui/theming">Theming</a> shows both columns.
                </p>
              </Section>
              <Section id="variant" title="The dark: variant">
                <p>
                  Tailwind CSS&apos;s own <code>dark:</code> variant follows the operating
                  system&apos;s setting. The theme redefines it to follow the same class as the
                  tokens, so the reader&apos;s choice decides both. This line comes from{' '}
                  <code>packages/ui/tokens/base.css</code>:
                </p>
                <div data-ui-variant="">
                  <CodeBlock code={variant} lang="css" />
                </div>
                <p>
                  <code>&amp;:is(.dark *)</code> matches any element inside the dark root, so{' '}
                  <code>dark:shadow-none</code> in your own markup turns on with the tokens.
                </p>
              </Section>
              <Section id="store" title="The color mode store">
                <p>
                  A page that only follows the operating system needs no script: CSS{' '}
                  <code>color-scheme: light dark</code> with <code>light-dark()</code> or a{' '}
                  <code>prefers-color-scheme</code> query does it. The registry's theme picks dark
                  by class, and a reader who can choose needs that choice kept, so create one{' '}
                  <a href={`/docs/color-mode?framework=${fw.id}`}>color mode</a> store. It puts{' '}
                  <code>.dark</code> on <code>&lt;html&gt;</code>:
                </p>
                <FileBlock name="src/lib/color-mode.ts" code={storeCode(fw.id)} lang="typescript" />
              </Section>
              <Section id="first-paint" title="Before the first paint">
                <p>
                  Set the class before the page draws, or a reader who chose dark sees one light
                  frame. Put this classic script in the <code>&lt;head&gt;</code> of{' '}
                  <code data-ui-shell={fw.id}>{SHELL[fw.id] ?? 'index.html'}</code>. It is the text
                  of <code>getColorModePrehydrationScript()</code> for the default options; a server
                  that writes the document calls the function instead and adds its nonce to the tag.
                </p>
                <FileBlock name={SHELL[fw.id] ?? 'index.html'} code={headScript()} lang="vue" />
              </Section>
              <Section id="toggle" title="A toggle">
                <p>
                  A button bound to the store, written with the registry&apos;s Button for{' '}
                  {fw.label}. A menu of Light, Dark and System lets the reader return to the
                  system&apos;s setting; see{' '}
                  <a href={`/docs/color-mode?framework=${fw.id}`}>Color Mode</a>.
                </p>
                <FileBlock name={toggle.file} code={toggle.code} lang={toggle.lang} />
              </Section>
              <Section id="system" title="Following the system">
                <p>
                  Until the reader chooses, the store follows the system while the page is open, and
                  it keeps other tabs in step. An app that kept <code>light</code> or{' '}
                  <code>dark</code> under <code>theme</code> creates the store with{' '}
                  <code>createColorMode(&#123; storageKey: &apos;theme&apos; &#125;)</code>, and
                  puts this script in <code>{SHELL[fw.id] ?? 'index.html'}</code> in place of the
                  one above. It is the text of{' '}
                  <code>
                    getColorModePrehydrationScript(&#123; storageKey: &apos;theme&apos; &#125;)
                  </code>
                  :
                </p>
                <FileBlock
                  name={SHELL[fw.id] ?? 'index.html'}
                  code={headScript('theme')}
                  lang="vue"
                />
                <p>The previews on this site follow its own theme toggle.</p>
              </Section>
              <UiPager
                prev={{ href: '/ui/theming', label: 'Theming' }}
                next={{ href: '/ui/agents', label: 'Agents' }}
              />
            </Article>
          </>
        )
      }}
    </UiLayout>
  )
}

/** The site's own theme as keys, and the class an app's root has in it. */
function Modes() {
  const [theme] = useTheme()
  const [choice, choose] = useThemeChoice()
  return (
    <Case join className="ui-bar">
      <div className="ui-caps" role="group" aria-label="Color mode">
        {MODES.map(([id, label]) => (
          <Cap
            key={id}
            size={58}
            aria-pressed={choice === id}
            data-ui-mode={id}
            style={{ width: 'auto' }}
            onClick={() => choose(id)}
          >
            {label}
          </Cap>
        ))}
      </div>
      <code data-ui-html="">{theme === 'dark' ? '<html class="dark">' : '<html>'}</code>
    </Case>
  )
}
