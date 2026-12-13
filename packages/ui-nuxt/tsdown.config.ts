import { defineConfig } from 'tsdown'
import { packageConfig } from '../../scripts/ui/release/tsdown.mts'

export default defineConfig(packageConfig({ entry: ['src/**/*.ts'], external: [/^@nuxt\//] }))
