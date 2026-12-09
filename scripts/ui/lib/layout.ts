/** Where the UI packages sit: `packages/ui-<name>/`, and `packages/ui/` for the styled layer. */
export const PACKAGE_DIR = /^packages\/(ui|ui-[^/]+)\//

/** The name the reports and suites give a package: `core`, `dom`, `react-next`, `vue`, ..., `ui`. */
export const packageName = (dir: string) =>
  dir === 'ui' ? 'ui' : dir === 'ui-react' ? 'react-next' : dir.replace(/^ui-/, '')

/** The folder of a package under `packages/`. */
export const packageDir = (name: string) =>
  name === 'ui' ? 'ui' : `ui-${name === 'react-next' ? 'react' : name}`

/** The package a file (from the root) belongs to, and its path inside it. */
export function splitPackage(file: string): { pkg: string; inside: string } | undefined {
  const dir = PACKAGE_DIR.exec(file)?.[1]
  return dir ? { pkg: packageName(dir), inside: file.slice(`packages/${dir}/`.length) } : undefined
}
