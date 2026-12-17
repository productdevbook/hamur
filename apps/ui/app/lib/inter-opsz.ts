import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FontFaceData, FontProvider } from '@hamur/fonts'

const files = dirname(fileURLToPath(import.meta.resolve('@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2')))

/** Inter with the optical-size axis: the module's `npm` provider reads the `wght` files of `@fontsource-variable/inter`, which have no `opsz`. */
export default {
  name: 'inter-opsz',
  async resolveFont(family, { subsets }) {
    if (family !== 'Inter') return undefined
    const ranges: Record<string, string> = JSON.parse(await readFile(join(files, '..', 'unicode.json'), 'utf8'))
    const fonts: FontFaceData[] = subsets.map((subset) => ({
      src: [{ url: join(files, `inter-${subset}-opsz-normal.woff2`), format: 'woff2' }],
      weight: '100 900',
      style: 'normal',
      subset,
      ...(ranges[subset] ? { unicodeRange: ranges[subset] } : {}),
    }))
    return { fonts }
  },
} satisfies FontProvider
