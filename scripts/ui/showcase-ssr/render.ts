/**
 * The server side of the check, loaded with `ssrLoadModule`: renders one example to a whole page.
 * The example sits in `.host` (the class the showcase check finds examples in), with the
 * showcase's example styles and the client script that hydrates it.
 */
import { loadExample } from './examples.ts'
import type { Framework } from './examples.ts'

export interface Rendered {
  html: string
  /** What the server logged as a warning or an error while it rendered. */
  messages: string[]
}

const page = (framework: string, component: string, head: string, host: string) =>
  '<!doctype html>' +
  '<html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  `<title>${component} · ${framework} · server rendered</title>` +
  '<link rel="stylesheet" href="/harness.css">' +
  head +
  '</head><body><main class="preview">' +
  // No whitespace inside the host: it is the hydration container.
  `<div class="host" data-framework="${framework}" data-component="${component}">${host}</div>` +
  '</main><script type="module" src="/client.ts"></script></body></html>'

async function renderHost(framework: Framework, component: string, Example: any) {
  switch (framework) {
    case 'react': {
      const { createElement } = await import('react')
      const { renderToString } = await import('react-dom/server')
      return { head: '', host: renderToString(createElement(Example)) }
    }
    case 'vue': {
      const { createSSRApp } = await import('vue')
      const { renderToString } = await import('vue/server-renderer')
      return { head: '', host: await renderToString(createSSRApp(Example)) }
    }
    case 'svelte': {
      const { render: renderSvelte } = await import('svelte/server')
      const { head, body } = renderSvelte(Example)
      return { head, host: body }
    }
    case 'solid': {
      // The hydration script goes in the page: `hydrate` reads the server's hydration keys from it.
      const { createComponent, generateHydrationScript, renderToString } =
        await import('@solidjs/web')
      return {
        head: generateHydrationScript(),
        host: renderToString(() => createComponent(Example, {})),
      }
    }
    case 'angular':
      return null
  }
  throw new Error(`Unknown framework ${framework satisfies never}`)
}

export async function render(framework: Framework, component: string): Promise<Rendered> {
  const messages: string[] = []
  const { error, warn } = console
  const record =
    (kind: string) =>
    (...args: unknown[]) =>
      messages.push(`${kind}: ${args.map(String).join(' ')}`)
  console.error = record('server error')
  console.warn = record('server warning')
  try {
    if (framework === 'angular') {
      // The examples are compiled just in time, so the compiler loads before the framework.
      await import('@angular/compiler')
      const [{ provideZonelessChangeDetection }, { bootstrapApplication, provideClientHydration }] =
        await Promise.all([import('@angular/core'), import('@angular/platform-browser')])
      const { provideServerRendering, renderApplication } = await import('@angular/platform-server')
      const { angularRoot } = await import('./angular-root.ts')
      const root = angularRoot(await loadExample(framework, component))
      const html = await renderApplication(
        (context) =>
          bootstrapApplication(
            root,
            {
              providers: [
                provideZonelessChangeDetection(),
                provideClientHydration(),
                provideServerRendering(),
              ],
            },
            context,
          ),
        { document: page(framework, component, '', '<app-root></app-root>'), url: '/' },
      )
      return { html, messages }
    }
    const { head, host } = (await renderHost(
      framework,
      component,
      await loadExample(framework, component),
    ))!
    return { html: page(framework, component, head, host), messages }
  } finally {
    console.error = error
    console.warn = warn
  }
}
