/**
 * `/brand`: the logo and the mark for dark and light backgrounds (`lib/brand.ts`, the files that
 * `scripts/og/brand.ts` writes to `/brand/`), the clear space and the smallest sizes, the colors,
 * the type, the project's images, and how to use them.
 */
import { useHead } from '@hamur/adapter-react'
import { Button } from '@hamur/ui-react/button'
import { useEffect, useState, type ReactNode } from 'react'
import { frameworks } from '../../../ui-showcase/src/site'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import {
  BRAND_NAMES,
  GROUNDS,
  LOGO,
  MARK,
  brandFile,
  brandSvg,
  copyText,
  pngSize,
  type BrandAsset,
  type Ground,
} from '../lib/brand'
import { pages } from '../lib/pages'
import paperMono from '../assets/paper-mono.woff2'
import '../lib/info-pages.css'

const DESCRIPTION =
  'The hamur logo and mark, the colors, the type and the project images, to copy or download.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Brand', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'logo', label: 'Logo' },
  { id: 'space', label: 'Clear space and size' },
  { id: 'colors', label: 'Colors' },
  { id: 'type', label: 'Typography' },
  { id: 'images', label: 'Images' },
  { id: 'usage', label: 'Usage' },
]

const VARIANTS: [BrandAsset, Ground][] = [
  ['logo', 'dark'],
  ['logo', 'light'],
  ['mark', 'dark'],
  ['mark', 'light'],
]

const NEUTRALS: [string, string][] = [
  ['Ink', '#111111'],
  ['Paper', '#e6e6e2'],
  ['Grey', '#1a1a1a'],
  ['Grey', '#2c2c2c'],
  ['Grey', '#4a4a48'],
  ['Grey', '#6a6a67'],
  ['Grey', '#8f8f8c'],
  ['Grey', '#a3a3a0'],
  ['Grey', '#c9c9c5'],
]

/** The images of `scripts/og/brand.ts` and the site's share card, at their sizes. */
const CATALOG_HEIGHT = 40 + 44 + Math.ceil(pages.length / 6) * 142 + 40
const IMAGES: { file: string; name: string; width: number; height: number }[] = [
  { file: '/brand/readme-dark.png', name: 'README, dark', width: 1280, height: 640 },
  { file: '/brand/readme-light.png', name: 'README, light', width: 1280, height: 640 },
  { file: '/brand/github.png', name: 'Repository preview', width: 1280, height: 640 },
  { file: '/og.png', name: 'Share card', width: 1200, height: 630 },
  { file: '/brand/layers-dark.png', name: 'Layers, dark', width: 1280, height: 520 },
  { file: '/brand/layers-light.png', name: 'Layers, light', width: 1280, height: 520 },
  { file: '/brand/catalog-dark.png', name: 'Catalog, dark', width: 1280, height: CATALOG_HEIGHT },
  { file: '/brand/catalog-light.png', name: 'Catalog, light', width: 1280, height: CATALOG_HEIGHT },
]

const ON_PAGE = { ink: 'currentColor', fill: 'var(--bg)' }

const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** The last copy: which control, and whether it worked; it clears after a moment. */
function useCopied() {
  const [copied, setCopied] = useState<{ key: string; ok: boolean } | null>(null)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = (key: string, run: () => Promise<void>) =>
    run().then(
      () => setCopied({ key, ok: true }),
      () => setCopied({ key, ok: false }),
    )
  return [copied, copy] as const
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-ip-section={id}>
      <h2 id={id} className="u-h2">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** The logo with its clear space, and the two smallest sizes at their size. */
function SpaceDiagram() {
  const scale = 4
  const x = LOGO.height * scale
  const half = x / 2
  const w = LOGO.width * scale
  const left = (640 - w - x) / 2
  const top = 40
  return (
    <svg
      className="ip-space"
      viewBox="0 0 640 230"
      role="img"
      aria-label="The logo with clear space of half the mark's height on every side"
    >
      <rect className="ip-dash" x={left} y={top} width={w + x} height={x + x} rx="2" />
      <rect className="ip-dot" x={left + half} y={top + half} width={w} height={x} />
      <g
        transform={`translate(${left + half} ${top + half})`}
        dangerouslySetInnerHTML={{ __html: brandSvg('logo', ON_PAGE, scale) }}
      />
      <path
        className="ip-dim"
        d={`M${left - 14} ${top + half}v${x}M${left - 18} ${top + half}h8M${left - 18} ${top + half + x}h8`}
      />
      <text className="ip-dim-t" x={left - 24} y={top + half + x / 2 + 4} textAnchor="end">
        x
      </text>
      <path
        className="ip-dim"
        d={`M${left + half + w / 2} ${top}v${half}M${left + half + w / 2 - 4} ${top}h8M${left + half + w / 2 - 4} ${top + half}h8`}
      />
      <text className="ip-dim-t" x={left + half + w / 2 + 10} y={top + half / 2 + 4}>
        x/2
      </text>
      <path
        className="ip-dim"
        d={`M${left + w + half} ${top + half + x / 2}h${half}M${left + w + half} ${top + half + x / 2 - 4}v8M${left + w + x} ${top + half + x / 2 - 4}v8`}
      />
      <text
        className="ip-dim-t"
        x={left + w + x - half / 2}
        y={top + half + x / 2 - 10}
        textAnchor="middle"
      >
        x/2
      </text>
      <text className="ip-dim-t" x="320" y="222" textAnchor="middle">
        x = the mark&apos;s height
      </text>
    </svg>
  )
}

function Smallest({ asset, size, note }: { asset: BrandAsset; size: number; note: string }) {
  const scale = asset === 'mark' ? size / MARK.height : size / LOGO.width
  return (
    <figure className="ip-small">
      <span
        className="ip-small-art"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: brandSvg(asset, ON_PAGE, scale) }}
      />
      <figcaption>
        <b>{BRAND_NAMES[asset]}</b> {note}
      </figcaption>
    </figure>
  )
}

export default function Brand() {
  useHead({ title: 'Brand', meta: [{ name: 'description', content: DESCRIPTION }] })
  const [fw, setFramework] = useFrameworkParam()
  const [copied, copy] = useCopied()
  const label = (key: string, idle: string) =>
    copied?.key === key ? (copied.ok ? 'Copied' : 'Could not copy') : idle
  const swatch = (name: string, hex: string, key: string) => (
    <li key={key}>
      <Button
        type="button"
        className="ip-swatch"
        onClick={() => copy(key, () => copyText(hex))}
        aria-label={`${name} ${hex}, copy`}
      >
        <span className="ip-chip" style={{ background: hex }} aria-hidden="true" />
        <span className="ip-swatch-name">{name}</span>
        <span className="ip-swatch-hex">{label(key, hex)}</span>
      </Button>
    </li>
  )

  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC}>
      <div className="ip-brand">
        <p className="u-row u-eyebrow">
          Brand <span aria-hidden="true">·</span> Assets
        </p>
        <h1 className="u-h1" data-size="big">
          The hamur kit.
        </h1>
        <p className="u-lead" data-wide="">
          The logo and the mark, the colors, the type and the project&apos;s images, ready to copy
          or download. Right-click the logo anywhere on the site for the same files.
        </p>

        <Section id="logo" title="Logo">
          <p className="ip-p">
            The logo is the mark and the name together. Use the mark alone where the space is small
            or square. Each comes in two colorings: light lines for dark backgrounds, dark lines for
            light ones. The files have no background.
          </p>
          <ul className="u-list ip-tiles">
            {VARIANTS.map(([asset, ground]) => {
              const key = `${asset}-${ground}`
              return (
                <li key={key} className="ip-tile">
                  <div className="ip-tile-art" data-ground={ground}>
                    <img
                      src={svgUri(brandSvg(asset, ground))}
                      alt={`hamur ${asset}, ${GROUNDS[ground].label.toLowerCase()}`}
                      data-asset={asset}
                    />
                  </div>
                  <div className="ip-tile-foot">
                    <p className="ip-tile-name">
                      <b>{BRAND_NAMES[asset]}</b> {GROUNDS[ground].label.toLowerCase()}
                    </p>
                    <div className="u-row ip-tile-actions">
                      <Button
                        type="button"
                        className="u-btn"
                        onClick={() => copy(`svg-${key}`, () => copyText(brandSvg(asset, ground)))}
                      >
                        {label(`svg-${key}`, 'Copy SVG')}
                      </Button>
                      <a className="u-btn" href={brandFile(asset, ground, 'svg')} download>
                        Download SVG
                      </a>
                      <a className="u-btn" href={brandFile(asset, ground, 'png')} download>
                        Download PNG
                      </a>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="u-note">
            The PNGs are {pngSize('logo').width} px wide for the logo and {pngSize('mark').width} px
            for the mark.
          </p>
        </Section>

        <Section id="space" title="Clear space and size">
          <p className="ip-p">
            Keep free space around the logo of half the mark&apos;s height on every side, and keep
            it at least as large as below.
          </p>
          <div className="u-card ip-sheet">
            <SpaceDiagram />
          </div>
          <div className="u-row ip-smallest">
            <Smallest asset="mark" size={16} note="at least 16 px high" />
            <Smallest asset="logo" size={72} note="at least 72 px wide" />
          </div>
        </Section>

        <Section id="colors" title="Colors">
          <p className="ip-p">
            The logo is ink on paper: two neutrals and the greys between them. The five framework
            colors mark each framework on the site. Click a color to copy its hex.
          </p>
          <h3 className="u-h3 ip-sub">Neutrals</h3>
          <ul className="u-list ip-swatches">
            {NEUTRALS.map(([name, hex]) => swatch(name, hex, hex))}
          </ul>
          <h3 className="u-h3 ip-sub">Frameworks</h3>
          <ul className="u-list ip-swatches">
            {frameworks.map((f) => swatch(f.label, f.color, f.id))}
          </ul>
        </Section>

        <Section id="type" title="Typography">
          <div className="ip-type">
            <div className="u-card ip-type-card">
              <p className="ip-type-sample" data-face="mono">
                hamur
              </p>
              <p className="ip-tile-name">
                <b>Paper Mono</b> 500, lower case, for the name
              </p>
              <p className="u-note">
                Licensed under the SIL Open Font License.{' '}
                <a href={paperMono} download="paper-mono.woff2">
                  Download the font
                </a>{' '}
                · <a href="/fonts/PaperMono-OFL.txt">License</a>
              </p>
            </div>
            <div className="u-card ip-type-card">
              <p className="ip-type-sample" data-face="sans">
                One component set.
              </p>
              <p className="ip-tile-name">
                <b>Inter</b> for text, <b>M PLUS Rounded 1c</b> for titles
              </p>
              <p className="u-note">
                Licensed under the SIL Open Font License.{' '}
                <a href="/fonts/Inter-OFL.txt">Inter</a> ·{' '}
                <a href="/fonts/MPLUSRounded1c-OFL.txt">M PLUS Rounded 1c</a>
              </p>
            </div>
          </div>
        </Section>

        <Section id="images" title="Images">
          <p className="ip-p">
            The images the project uses on GitHub and when a link is shared. They are made from the
            site at every build.
          </p>
          <ul className="u-list ip-images">
            {IMAGES.map((image) => (
              <li key={image.file} className="u-card ip-image">
                <img
                  src={image.file}
                  alt={image.name}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  decoding="async"
                />
                <div className="ip-tile-foot u-row">
                  <p className="ip-tile-name">
                    <b>{image.name}</b> {image.width} × {image.height}
                  </p>
                  <a className="u-btn" href={image.file} download>
                    Download
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="usage" title="Usage">
          <div className="ip-usage">
            <div>
              <h3 className="u-h3 ip-sub">Do</h3>
              <ul className="u-list ip-stored">
                <li>Write the name in lower case, hamur, even at the start of a sentence.</li>
                <li>Use the light lines on dark backgrounds and the dark lines on light ones.</li>
                <li>Keep the clear space and the smallest sizes.</li>
              </ul>
            </div>
            <div>
              <h3 className="u-h3 ip-sub">Don&apos;t</h3>
              <ul className="u-list ip-stored">
                <li>Recolor the mark or the name.</li>
                <li>Stretch, rotate or redraw the mark.</li>
                <li>Add shadows, outlines, gradients or other effects.</li>
                <li>Set the name in another typeface.</li>
              </ul>
            </div>
          </div>
        </Section>
        <p role="status" className="sr">
          {copied ? (copied.ok ? 'Copied' : 'Could not copy') : ''}
        </p>
      </div>
    </DocsLayout>
  )
}
