/**
 * Which showcase examples a change can affect (`showcase-check.ts --changed <ref>`, the CI's
 * `showcase ssr` jobs): the components `scripts/ui/affected.ts` reaches in each adapter package, the
 * examples a change names, and every example for a change to the check, the server, the site's
 * shared files or a package file the graph does not read.
 */
import { splitPackage } from './lib/layout'
import { affected, changedFiles, isGraphSource, kebab } from './affected'
import { isTestFile } from './lib/sources'

/** The adapter package each showcase framework runs. */
export const FRAMEWORK_PACKAGES: Record<string, string> = {
  react: 'react-next',
  vue: 'vue',
  svelte: 'svelte',
  angular: 'angular',
  solid: 'solid',
  web: 'web',
}

export interface Reached {
  components: { pkg: string; id: string }[]
}

/** `undefined` when every example is selected, else the component names per framework. */
export function selectExamples(
  files: string[],
  reached: (file: string) => Reached | undefined,
  components: string[],
  frameworks: string[],
): Map<string, Set<string>> | undefined {
  const picked = new Map(frameworks.map((framework) => [framework, new Set<string>()]))
  const byId = new Map(components.map((name) => [kebab(name), name]))
  for (const file of files) {
    const example = /^apps\/(?:ui-examples\/app\/islands|ui-showcase\/src\/examples)\/([^/]+)\/([^/.]+)\./.exec(file)
    if (example) {
      for (const name of components) {
        if (example[2].startsWith(name)) picked.get(example[1])?.add(name)
      }
      continue
    }
    if (
      file.startsWith('apps/ui-showcase/') ||
      file.startsWith('apps/ui-examples/') ||
      file.startsWith('scripts/ui/showcase-ssr/') ||
      file === 'scripts/ui/showcase-check.ts' ||
      file === 'scripts/ui/showcase-select.ts' ||
      file === 'bun.lock'
    ) {
      return undefined
    }
    const pkg = splitPackage(file)?.pkg
    if (!pkg || !['core', 'dom', 'utils', ...Object.values(FRAMEWORK_PACKAGES)].includes(pkg))
      continue
    if (isTestFile(file)) continue
    if (!isGraphSource(file)) return undefined
    for (const hit of reached(file)?.components ?? []) {
      const name = byId.get(hit.id)
      const framework = Object.keys(FRAMEWORK_PACKAGES).find(
        (f) => FRAMEWORK_PACKAGES[f] === hit.pkg,
      )
      if (name && framework) picked.get(framework)?.add(name)
    }
  }
  return picked
}

/** The selection for the changes since `ref`, as `showcase-check.ts` reads it. */
export function selectionSince(ref: string, components: string[], frameworks: string[]) {
  const files = changedFiles(ref)
  const reaches = affected(ref, files, components.map(kebab))
  return selectExamples(files, (file) => reaches.get(file), components, frameworks)
}
