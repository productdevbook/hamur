/**
 * `/ui/components/typography`: shadcn's Typography is a page of
 * class examples with no registry item. Each example is the element, its classes and the same
 * markup as code; the classes are the theme's utilities, so no file is added to an app.
 */
import { useHead } from '@hamur/adapter-react'
import { CodeBlock, Section, Wall } from '../../../components/parts'
import { Article, type TocItem } from '../../../components/Shell'
import { UiLayout, UiPager } from '../../../components/UiLayout'
import '../../../lib/component-page.css'
import '../../../lib/ui-tailwind.css'

interface Sample {
  id: string
  title: string
  tag: string
  classes: string
  text: string
}

const SAMPLES: Sample[] = [
  {
    id: 'h1',
    title: 'h1',
    tag: 'h1',
    classes: 'scroll-m-20 text-4xl font-extrabold tracking-tight text-balance',
    text: 'Taxing Laughter: The Joke Tax Chronicles',
  },
  {
    id: 'h2',
    title: 'h2',
    tag: 'h2',
    classes: 'scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0',
    text: 'The People of the Kingdom',
  },
  {
    id: 'h3',
    title: 'h3',
    tag: 'h3',
    classes: 'scroll-m-20 text-2xl font-semibold tracking-tight',
    text: 'The Joke Tax',
  },
  {
    id: 'h4',
    title: 'h4',
    tag: 'h4',
    classes: 'scroll-m-20 text-xl font-semibold tracking-tight',
    text: 'People stopped telling jokes',
  },
  {
    id: 'p',
    title: 'p',
    tag: 'p',
    classes: 'leading-7 [&:not(:first-child)]:mt-6',
    text: 'The king, seeing how much happier his subjects were, realized the error of his ways and repealed the joke tax.',
  },
  {
    id: 'blockquote',
    title: 'Blockquote',
    tag: 'blockquote',
    classes: 'mt-6 border-l-2 pl-6 italic',
    text: '"After all," he said, "everyone enjoys a good joke, so it\'s only fair that they should pay for the privilege."',
  },
  {
    id: 'inline-code',
    title: 'Inline code',
    tag: 'code',
    classes: 'bg-muted relative rounded px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold',
    text: '@radix-ui/react-alert-dialog',
  },
  {
    id: 'lead',
    title: 'Lead',
    tag: 'p',
    classes: 'text-muted-foreground text-xl',
    text: 'A modal dialog that interrupts the user with important content and expects a response.',
  },
  {
    id: 'large',
    title: 'Large',
    tag: 'div',
    classes: 'text-lg font-semibold',
    text: 'Are you absolutely sure?',
  },
  {
    id: 'small',
    title: 'Small',
    tag: 'small',
    classes: 'text-sm leading-none font-medium',
    text: 'Email address',
  },
  {
    id: 'muted',
    title: 'Muted',
    tag: 'p',
    classes: 'text-muted-foreground text-sm',
    text: 'Enter your email address.',
  },
]

const markup = (s: Sample) => `<${s.tag} class="${s.classes}">\n  ${s.text}\n</${s.tag}>`

const LIST = `<ul class="my-6 ml-6 list-disc [&>li]:mt-2">
  <li>1st level of puns: 5 gold coins</li>
  <li>2nd level of jokes: 10 gold coins</li>
  <li>3rd level of one-liners: 20 gold coins</li>
</ul>`

const TABLE = `<div class="my-6 w-full overflow-y-auto">
  <table class="w-full">
    <thead>
      <tr class="even:bg-muted m-0 border-t p-0">
        <th class="border px-4 py-2 text-left font-bold">King's Treasury</th>
        <th class="border px-4 py-2 text-left font-bold">People's happiness</th>
      </tr>
    </thead>
    <tbody>
      <tr class="even:bg-muted m-0 border-t p-0">
        <td class="border px-4 py-2 text-left">Empty</td>
        <td class="border px-4 py-2 text-left">Overflowing</td>
      </tr>
    </tbody>
  </table>
</div>`

function Stage({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="cp-stage cp-stage-example ui-surface" data-ui-typography={id}>
      {children}
    </div>
  )
}

export default function UiTypography() {
  useHead({
    title: 'Typography · UI',
    meta: [
      {
        name: 'description',
        content: 'Headings, text, lists and code styled with the theme’s classes.',
      },
      { name: 'robots', content: 'noindex' },
    ],
  })
  return (
    <UiLayout>
      {(fw) => (
        <>
          <Wall
            crumb={<a href="/ui/components">Styled components</a>}
            title="Typography"
            lead="There is no Typography item: the headings, text, list and code styles are classes you put on the elements."
          />
          <Article
            toc={[
              { id: 'usage', label: 'Usage' },
              { id: 'examples', label: 'Examples' },
              ...SAMPLES.map((s): TocItem => ({ id: `ty-${s.id}`, label: s.title, depth: 1 })),
              { id: 'ty-list', label: 'List', depth: 1 } satisfies TocItem,
              { id: 'ty-table', label: 'Table', depth: 1 } satisfies TocItem,
            ]}
          >
            <Section id="usage" title="Usage">
              <p data-ui-docs-only="typography">
                Typography adds no file to your app. Each example below is a plain element with the
                classes the theme&apos;s tokens style (<code>text-muted-foreground</code>,{' '}
                <code>bg-muted</code>, <code>border</code>). Copy the markup; write{' '}
                <code>{fw.id === 'react' || fw.id === 'solid' ? 'className' : 'class'}</code> where{' '}
                {fw.label} expects it, and every other part of the markup stays as shown.
              </p>
            </Section>
            <Section id="examples" title="Examples">
              {SAMPLES.map((s) => {
                const Tag = (/^h[1-6]$/.test(s.tag) ? 'div' : s.tag) as 'p'
                return (
                  <div key={s.id}>
                    <h3 id={`ty-${s.id}`}>{s.title}</h3>
                    <Stage id={s.id}>
                      <Tag className={s.classes}>{s.text}</Tag>
                    </Stage>
                    <CodeBlock code={markup(s)} lang="html" />
                  </div>
                )
              })}
              <h3 id="ty-list">List</h3>
              <Stage id="list">
                <ul className="my-6 ml-6 list-disc [&>li]:mt-2">
                  <li>1st level of puns: 5 gold coins</li>
                  <li>2nd level of jokes: 10 gold coins</li>
                  <li>3rd level of one-liners: 20 gold coins</li>
                </ul>
              </Stage>
              <CodeBlock code={LIST} lang="html" />
              <h3 id="ty-table">Table</h3>
              <Stage id="table">
                <div className="my-6 w-full overflow-y-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="even:bg-muted m-0 border-t p-0">
                        <th className="border px-4 py-2 text-left font-bold">
                          King&apos;s Treasury
                        </th>
                        <th className="border px-4 py-2 text-left font-bold">
                          People&apos;s happiness
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="even:bg-muted m-0 border-t p-0">
                        <td className="border px-4 py-2 text-left">Empty</td>
                        <td className="border px-4 py-2 text-left">Overflowing</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Stage>
              <CodeBlock code={TABLE} lang="html" />
              <p>
                For a styled table with parts, see <a href="/ui/components/table">Table</a>.
              </p>
            </Section>
            <UiPager prev={{ href: '/ui/components', label: 'All components' }} />
          </Article>
        </>
      )}
    </UiLayout>
  )
}
