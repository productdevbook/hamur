import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { webFramework } from '../../app/lib/web-info'
import { ROOT } from './drawing'

const EXAMPLES = join(ROOT, '../ui-showcase/src/examples/web')

export const hasWeb = (file: string | null | undefined) =>
  !!file && existsSync(join(EXAMPLES, `${file}.${webFramework.ext}`))

export const withWeb = <T extends { label: string; color: string }>(list: readonly T[]) => [
  ...list,
  webFramework,
]
