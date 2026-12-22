/**
 * `/handbook/:slug`: a guide of `content/handbook` in the docs shell. Its code and notes for one
 * framework sit in `data-fw` blocks; all of them are in the HTML and the page shows the chosen
 * framework's, so a switch needs no request.
 */
import { Link, param, read, useData, useHead } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getGuide, listGuideParams } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam, type RailLink } from '../../components/DocsLayout'
import { useCopyCode } from '../../lib/copy-code'
import { HANDBOOK, handbookHref } from '../../lib/handbook'
import '../../lib/blog.css'
import '../../lib/handbook.css'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listGuideParams
export const reads = { page: read(getGuide, { slug: param('slug') }) }

export default function HandbookGuide() {
  const guide = useData(reads).page
  useHead({ title: guide.label, meta: [{ name: 'description', content: guide.text }] })
  const [fw, setFramework] = useFrameworkParam()
  const [copied, onProseClick] = useCopyCode()
  const at = HANDBOOK.findIndex((page) => page.slug === guide.slug)
  const before = HANDBOOK[at - 1]
  const after = HANDBOOK[at + 1]
  const links: RailLink[] = [
    {
      href: `${GITHUB_URL}/blob/HEAD/apps/ui/content/handbook/${guide.slug}.md`,
      label: 'Edit this page',
      icon: 'edit',
    },
    { href: GITHUB_URL, label: 'Source on GitHub', icon: 'code' },
  ]
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={guide.toc} links={links}>
      <article className="bl-post">
        <header>
          <p className="u-row u-eyebrow">
            Guide <span aria-hidden="true">·</span>
            <b className="u-row hb-fw">
              <span className="ds-dot" style={{ background: fw.color }} aria-hidden="true" />
              {fw.label}
            </b>
          </p>
          <h1 className="u-h1 bl-title" data-size="big">
            {guide.label}
          </h1>
          <p className="u-lead" data-wide="">
            {guide.text}
          </p>
        </header>

        {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
        <div
          className="bl-prose hb-prose"
          data-framework={fw.id}
          onClick={(event) => {
            onProseClick(event)
            // The text's links name no framework; the reader's goes with them.
            const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="/"]')
            if (link) link.search = `?framework=${fw.id}`
          }}
          dangerouslySetInnerHTML={{ __html: guide.html }}
        />
        <span role="status" className="sr">
          {copied ? 'Code copied' : ''}
        </span>
      </article>

      <nav aria-label="Guides" className="u-pager bl-pager">
        {before ? (
          <Link to={handbookHref(fw.id, before.slug)} rel="prev">
            <span>Previous</span>
            {before.label}
          </Link>
        ) : (
          <span />
        )}
        {after && (
          <Link to={handbookHref(fw.id, after.slug)} rel="next">
            <span>Next</span>
            {after.label}
          </Link>
        )}
      </nav>
    </DocsLayout>
  )
}
