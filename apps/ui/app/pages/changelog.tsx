import { read, useData } from '@hamur/adapter-react'
import { getChangelog } from '#server'
import Changelog from '../home/Changelog'

export const reads = { page: read(getChangelog, { lang: 'en' }) }

export default function ChangelogPage() {
  return <Changelog {...useData(reads).page} />
}
