/**
 * The site's drawn images as public files of the build: the share cards (`build.ts`, `/og/…`) and
 * the brand images (`brand.ts`, `/brand/…`). They are drawn once the pages are prerendered, so they
 * follow the site, and never enter git.
 */
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { defineModule, emitPublicAsset } from 'hamur/kit'

export default defineModule({
  meta: { name: 'site-images' },
  hooks: {
    async 'prerender:done'() {
      const out = await mkdtemp(join(tmpdir(), 'hamur-site-images-'))
      try {
        for (const script of ['build.ts', 'brand.ts']) {
          const run = Bun.spawnSync([process.execPath, join(import.meta.dirname, script), '--out', out], {
            stdout: 'inherit',
            stderr: 'inherit',
          })
          if (run.exitCode !== 0) throw new Error(`scripts/og/${script} exited with ${run.exitCode}`)
        }
        for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile()) continue
          const file = join(entry.parentPath, entry.name)
          emitPublicAsset(`/${relative(out, file).split(sep).join('/')}`, new Uint8Array(await readFile(file)))
        }
      } finally {
        await rm(out, { recursive: true, force: true })
      }
    },
  },
})
