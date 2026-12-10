import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { generate, OUT } from '../scripts/generate'

export default async function setup() {
  if (!existsSync(join(OUT, 'probes.ts'))) await generate()
}
