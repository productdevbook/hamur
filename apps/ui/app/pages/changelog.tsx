/**
 * `/changelog`: the versions of the UI packages, the newest first. A version and its date stay
 * beside its changes while they scroll; a new component is a card that opens its docs page.
 */
import { useData, useHead } from '@hamur/adapter-react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import {
  DocsLayout,
  SERVER_URL,
  useFrameworkParam,
  type RailLink,
} from '../components/DocsLayout'
import { longDate } from '../lib/blog'
import {
  CHANGELOG_LEAD,
  type ChangelogGroup,
  type ChangelogItem,
  type ChangelogRelease,
} from '../lib/changelog'
import { hrefOf } from '../lib/sections'
import '../lib/changelog.css'

const LINKS: RailLink[] = [
  { href: `${GITHUB_URL}/releases`, label: 'Releases on GitHub', icon: 'list' },
  { href: GITHUB_URL, label: 'Source on GitHub', icon: 'code' },
]

export default function Changelog() {
  const { releases } = useData<{ releases: ChangelogRelease[] }>()
  useHead({ title: 'Changelog', meta: [{ name: 'description', content: CHANGELOG_LEAD }] })
  const [fw, setFramework] = useFrameworkParam()
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      toc={releases.map(({ version }) => ({ id: `v${version}`, label: version }))}
      links={LINKS}
    >
      <div className="cl-page">
        <p className="u-row u-eyebrow">
          Changelog <span aria-hidden="true">·</span> <b>{releases[0].version}</b>
        </p>
        <h1 className="u-h1" data-size="big">
          Changelog
        </h1>
        <p className="u-lead" data-wide="">
          {CHANGELOG_LEAD}
        </p>
        <p className="u-note">
          hamur server has versions of its own: <a href={`${SERVER_URL}/changelog`}>its changelog</a>.
        </p>
        {releases.map((release, i) => (
          <Release key={release.version} release={release} latest={i === 0} fw={fw.id} />
        ))}
      </div>
    </DocsLayout>
  )
}

function Release({
  release,
  latest,
  fw,
}: {
  release: ChangelogRelease
  latest: boolean
  fw: string
}) {
  const id = `v${release.version}`
  return (
    <article className="cl-release" aria-labelledby={id}>
      <header className="cl-head">
        <h2 id={id}>
          <a href={`#${id}`}>{release.version}</a>
        </h2>
        <time dateTime={release.date}>{longDate(release.date)}</time>
        {latest && <span className="cl-mark">Latest</span>}
      </header>
      <div className="cl-body">
        <p className="cl-summary" dangerouslySetInnerHTML={{ __html: release.summary }} />
        {release.groups.map((group) => (
          <Group key={group.title} group={group} fw={fw} />
        ))}
        <p className="u-more">
          <a href={`${GITHUB_URL}/releases/tag/ui-v${release.version}`} rel="noreferrer">
            Every commit of {release.version} on GitHub
          </a>
        </p>
      </div>
    </article>
  )
}

function Group({ group, fw }: { group: ChangelogGroup; fw: string }) {
  return (
    <section className="cl-group">
      <h3>{group.title}</h3>
      {group.items.every((item) => item.name) ? (
        <ul className="u-list cl-cards">
          {group.items.map((item) => (
            <li key={item.name}>
              <Card item={item} fw={fw} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="u-list cl-lines">
          {group.items.map((item) => (
            <li key={item.html} dangerouslySetInnerHTML={{ __html: item.html }} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Card({ item, fw }: { item: ChangelogItem; fw: string }) {
  return (
    <div className="cl-card">
      <h4>{item.page ? <a href={hrefOf(fw, item.page)}>{item.name}</a> : item.name}</h4>
      <p dangerouslySetInnerHTML={{ __html: item.html }} />
    </div>
  )
}
