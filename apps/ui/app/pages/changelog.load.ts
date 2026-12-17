import type { Load } from 'hamur/app'
import type { Share } from '../lib/blog'
import { CHANGELOG_LEAD, type ChangelogRelease } from '../lib/changelog'
import { loadChangelog } from '../lib/changelog-source'

export const searchKeys = []

export const load = (async (): Promise<{ releases: ChangelogRelease[]; share: Share }> => ({
  releases: loadChangelog(),
  share: { title: 'Changelog', text: CHANGELOG_LEAD },
})) satisfies Load
