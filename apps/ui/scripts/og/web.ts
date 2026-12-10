import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { webFramework } from '../../app/lib/web-info'
import { ROOT } from './drawing'

const EXAMPLES = join(ROOT, '../ui-examples/app/islands/html')

export const hasWeb = (file: string | null | undefined) =>
  !!file && existsSync(join(EXAMPLES, `${file}.ts`))

export const withWeb = <T extends { label: string; color: string }>(list: readonly T[]) => [
  ...list,
  webFramework,
]
