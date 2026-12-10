import type { Plugin } from 'vite'

const PREFIX = '\0portal-removed:'

/** The migration note's CSS for an unpositioned popup in the top layer (decision 91). */
export const POPOVER_RESET =
  ':where([popover]) { inset: auto; width: auto; height: auto; margin: 0; padding: 0; border: 0; ' +
  'overflow: visible; background: none; color: inherit }'

/**
 * `BASE_UI_PORTAL_REMOVED=drawer,dialog`: an upstream test file's `<X.Portal>` of those components
 * renders its children where it is written, so their suites run in place, in the top layer
 * (decision 91), with the migration note's CSS on the page.
 */
export function portalRemoved(): Plugin {
  const names = (process.env.BASE_UI_PORTAL_REMOVED ?? '').split(',').filter(Boolean)
  return {
    name: 'portal-removed',
    enforce: 'pre',
    async resolveId(source, importer) {
      const file = importer?.split('?')[0]
      if (!names.length || !file?.includes('/tests/ui-upstream/react/src/') || !/\.test\.tsx?$/.test(file))
        return undefined
      // After the aliases: `@base-ui/react/<name>`, upstream's directory or an adapter's entry.
      const name = names.find((candidate) =>
        new RegExp(`/${candidate}(?:/index\\.tsx?)?$`).test(source),
      )
      if (!name) return undefined
      const resolved = await this.resolve(source, importer, { skipSelf: true })
      return resolved ? `${PREFIX}${name}:${resolved.id}` : undefined
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return undefined
      const [name, ...rest] = id.slice(PREFIX.length).split(':')
      const path = JSON.stringify(rest.join(':'))
      const namespace = name.replace(/(?:^|-)(\w)/g, (_, c: string) => c.toUpperCase())
      return (
        `import * as real from ${path}\nexport * from ${path}\n` +
        `const Portal = (props) => props.children ?? null\n` +
        `const style = document.createElement('style')\n` +
        `style.textContent = ${JSON.stringify(POPOVER_RESET)}\n` +
        `document.head.append(style)\n` +
        `export const ${namespace} = { ...real.${namespace}, Portal }\n`
      )
    },
  }
}
