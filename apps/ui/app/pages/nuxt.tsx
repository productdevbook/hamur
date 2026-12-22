/**
 * `/nuxt`: the Nuxt module `@hamur/ui-nuxt`, how to install and configure it, and what it promises
 * for server rendering and the bundle.
 */
import { useHead } from '@hamur/adapter-react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import { Code } from '../components/LivePreview'
import '../lib/info-pages.css'

const DESCRIPTION =
  'Use the Vue components in Nuxt: install @hamur/ui-nuxt, and every component and composable is auto-imported, rendered on the server and hydrated.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Nuxt', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'install', label: 'Install' },
  { id: 'use', label: 'Use' },
  { id: 'options', label: 'Options' },
  { id: 'ssr', label: 'Server rendering' },
  { id: 'bundle', label: 'Bundle' },
  { id: 'starter', label: 'Starter' },
]

const CONFIG = `export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
})`

const USE = `<template>
  <DialogRoot>
    <DialogTrigger>Open</DialogTrigger>
    <DialogPortal>
      <DialogBackdrop />
      <DialogPopup>
        <DialogTitle>Discard draft?</DialogTitle>
        <DialogClose>Keep editing</DialogClose>
      </DialogPopup>
    </DialogPortal>
  </DialogRoot>
</template>`

const PREFIX = `export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
  hamurUi: { prefix: 'H' },
})`

const STARTER_URL = `${GITHUB_URL}/tree/main/apps/ui-nuxt-starter`

export default function Nuxt() {
  useHead({ title: 'Nuxt', meta: [{ name: 'description', content: DESCRIPTION }] })
  const [fw, setFramework] = useFrameworkParam()
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      toc={TOC}
      links={[{ href: `${GITHUB_URL}/tree/main/packages/ui-nuxt`, label: 'Source on GitHub', icon: 'code' }]}
    >
      <div className="ip-prose">
        <p className="u-row u-eyebrow">
          Frameworks <span aria-hidden="true">·</span> Nuxt
        </p>
        <h1 className="u-h1" data-size="big">
          Nuxt
        </h1>
        <p className="u-lead" data-wide="">
          The Vue components in a Nuxt 4 app, with no import: <code>@hamur/ui-nuxt</code> registers each
          one, and the app&apos;s bundle holds only the ones it uses.
        </p>

        <h2 id="install" className="u-h2">
          Install
        </h2>
        <Code code="npm install @hamur/ui-nuxt" lang="bash" />
        <p className="u-p">
          Then list the module in <code>nuxt.config.ts</code>:
        </p>
        <Code code={CONFIG} lang="typescript" />
        <p className="u-p">
          <code>@hamur/ui-vue</code> installs with it; <code>nuxt</code> and <code>@nuxt/kit</code>{' '}
          <code>^4.7.1</code> are peer dependencies.
        </p>

        <h2 id="use" className="u-h2">
          Use
        </h2>
        <p className="u-p">
          Each part is a component named after its component and part: <code>Dialog.Root</code> is{' '}
          <code>&lt;DialogRoot&gt;</code>, <code>Switch.Thumb</code> is <code>&lt;SwitchThumb&gt;</code>,
          and a component with no parts keeps its name (<code>&lt;CheckboxGroup&gt;</code>,{' '}
          <code>&lt;Form&gt;</code>).
        </p>
        <Code code={USE} lang="vue" />
        <p className="u-p">
          The composables are auto-imported by their names, such as <code>useToastManager()</code>. The
          imports the component pages show, <code>import {'{ Dialog }'} from &apos;@hamur/ui-vue/dialog&apos;</code>,
          work beside them. A component or composable of the app with the same name wins over the
          module&apos;s, and so does the <code>useColorMode</code> of <code>@nuxtjs/color-mode</code> or
          VueUse: import ours from <code>@hamur/ui-vue/color-mode</code> there.
        </p>

        <h2 id="options" className="u-h2">
          Options
        </h2>
        <p className="u-p">
          <code>prefix</code> (default <code>&apos;&apos;</code>) goes before each component&apos;s name: with{' '}
          <code>&apos;H&apos;</code>, <code>DialogRoot</code> is <code>&lt;HDialogRoot&gt;</code>. The
          composables take no prefix.
        </p>
        <Code code={PREFIX} lang="typescript" />
        <p className="u-p">The components are headless and ship no CSS, so the module has no CSS option.</p>

        <h2 id="ssr" className="u-h2">
          Server rendering
        </h2>
        <p className="u-p">
          Every component renders on the server and hydrates with no mismatch, popups such as Dialog,
          Menu, Popover, Tooltip and Toast included: a popup&apos;s content renders once the page is in the
          browser, and the ids come from Vue&apos;s <code>useId</code>, the same on the server and in the
          browser. An app with <code>ssr: false</code> and one built with <code>nuxt generate</code> work
          the same way.
        </p>

        <h2 id="bundle" className="u-h2">
          Bundle
        </h2>
        <p className="u-p">
          Nuxt imports a component from the entry point that holds it, such as{' '}
          <code>@hamur/ui-vue/dialog</code>, and only when a template uses it. The other entry points
          stay out of the app&apos;s bundle.
        </p>

        <h2 id="starter" className="u-h2">
          Starter
        </h2>
        <p className="u-p">
          <a href={STARTER_URL}>apps/ui-nuxt-starter</a> is a Nuxt app with the module and a page with a
          Field, a Switch, a Tooltip and a Dialog. The repository builds it on every change to the
          components, and checks that its page hydrates with no warning, that its bundle holds those
          components and none it does not use, and that every Vue example of these docs hydrates in Nuxt.
        </p>
      </div>
    </DocsLayout>
  )
}
