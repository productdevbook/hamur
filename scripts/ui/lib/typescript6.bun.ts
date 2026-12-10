import { createRequire } from 'node:module'

const typescript = createRequire(import.meta.url)('typescript')

Bun.plugin({
  name: 'typescript6',
  setup(build) {
    build.module('typescript', () => ({ exports: { ...typescript, default: typescript }, loader: 'object' }))
  },
})
