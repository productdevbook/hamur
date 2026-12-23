/**
 * `/brand`: the logo and the mark for dark and light backgrounds (`lib/brand.ts`, the files that
 * `scripts/og/brand.ts` writes to `/brand/`), the clear space and the smallest sizes, the
 * downloads, the project's images, the colors, the type, and how to use them.
 */
import { useHead } from '@hamur/adapter-react'
import type { CSSProperties } from 'react'
import { frameworks } from '../../../ui-showcase/src/shared'
import { Cap } from '../components/Cap'
import { CopyButton, Section, TocCase, Wall } from '../components/parts'
import { Shell, type TocItem } from '../components/Shell'
import { useCopyText } from '../components/Toasts'
import {
  BRAND_NAMES,
  DOME,
  GROUNDS,
  KEYS,
  LOGO,
  MARK,
  brandFile,
  brandSvg,
  pngSize,
  type BrandAsset,
  type Ground,
} from '../lib/brand'
import { pages } from '../lib/pages'
import { webFramework } from '../lib/web'
import '../lib/brand.css'

const DESCRIPTION =
  'The hamur logo and mark, the colors, the type and the project images, to copy or download.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Brand', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'logo', label: 'Logo' },
  { id: 'space', label: 'Space and size' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'images', label: 'Images' },
  { id: 'colors', label: 'Colors' },
  { id: 'type', label: 'Typography' },
  { id: 'usage', label: 'Usage' },
]

const VARIANTS: [BrandAsset, Ground][] = [
  ['logo', 'light'],
  ['mark', 'light'],
  ['logo', 'dark'],
  ['mark', 'dark'],
  ['logo', 'yellow'],
  ['mark', 'yellow'],
]

const PAPER = GROUNDS.dark.ink

const LOGO_COLORS: [string, string][] = [
  ['Key', KEYS.yellow.top],
  ['Side', KEYS.yellow.side],
  ['Dome', DOME],
  ['White key', KEYS.white.top],
  ['Its side', KEYS.white.side],
]

const NEUTRALS: [string, string][] = [
  ['Ink', '#111111'],
  ['Paper', PAPER],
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

const LINES = { ink: 'currentColor' }

const Art = ({ svg }: { svg: string }) => (
  <span className="br-svg" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
)

/** Whether dark text reads better than white on `hex`. */
function isLight(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18
}

/** The logo with its clear space: `x` is the mark's height. */
function SpaceDrawing() {
  const scale = 4
  const x = LOGO.height * scale
  const half = x / 2
  const w = LOGO.width * scale
  const left = 60
  return (
    <svg
      className="br-space"
      viewBox={`0 0 ${left + w + x} ${x * 2}`}
      role="img"
      aria-label="The logo with clear space of half the mark’s height on every side"
    >
      <rect x={left} width={w + x} height={x * 2} rx="8" fill={PAPER} />
      <rect x={left + half} y={half} width={w} height={x} fill="#f8f8f6" />
      <g
        transform={`translate(${left + half} ${half})`}
        dangerouslySetInnerHTML={{
          __html: brandSvg('logo', 'light', scale),
        }}
      />
      <text x="24" y={half + x / 2 + 7} fontSize="22" fill="currentColor">
        x
      </text>
      <text x={left + half + w / 2} y={half / 2 + 7} fontSize="18" fill={GROUNDS.light.ink}>
        x/2
      </text>
    </svg>
  )
}

export default function Brand() {
  useHead({ title: 'Brand', meta: [{ name: 'description', content: DESCRIPTION }] })
  const copy = useCopyText()
  const swatch = (name: string, hex: string) => (
    <li key={hex}>
      <Cap
        size={92}
        width={1.28}
        aria-label={`Copy ${name} ${hex}`}
        style={
          {
            '--cap': hex,
            '--cap-side': `color-mix(in srgb, ${hex} 62%, var(--ink))`,
            '--cap-leg': isLight(hex) ? 'var(--ink)' : '#fff',
          } as CSSProperties
        }
        onClick={() => void copy(hex, `${hex} copied`)}
      >
        <span className="br-hex">
          {name}
          <code>{hex}</code>
        </span>
      </Cap>
    </li>
  )

  return (
    <Shell area="site">
      <Wall
        title="Take the logo"
        lead="The logo, the mark and the colors, ready to copy. Right-click the logo in any header for the same."
      >
        <div className="u-row br-copy">
          <CopyButton
            className="u-btn"
            data-variant="primary"
            text={brandSvg('logo', 'light')}
            said="Logo SVG copied"
          >
            Copy logo SVG
          </CopyButton>
          <CopyButton
            className="u-btn"
            data-size="lg"
            text={brandSvg('mark', 'light')}
            said="Mark SVG copied"
          >
            Copy mark SVG
          </CopyButton>
        </div>
        <button
          type="button"
          className="br-key"
          aria-label="Copy the mark as SVG"
          onClick={() => void copy(brandSvg('mark', 'light'), 'Mark SVG copied')}
        >
          <Art svg={brandSvg('mark', 'light')} />
        </button>
        <TocCase items={TOC} />
      </Wall>
      <div className="ds-wide br-page">
        <div className="u-prose">
          <Section id="logo" title="Logo">
            <p>
              The mark is a dome of dough on a keyboard key, and the logo is the mark and the name
              together. Use the mark alone where the space is small or square. The key is yellow,
              and white on a yellow background. The files have no background.
            </p>
            <ul className="br-tiles">
              {VARIANTS.map(([asset, ground]) => (
                <li key={asset + ground} data-brand-tile={`${asset}-${ground}`}>
                  <div style={{ background: GROUNDS[ground].background }}>
                    <Art svg={brandSvg(asset, ground)} />
                  </div>
                  <p>
                    <span>
                      <b>{BRAND_NAMES[asset]}</b> {GROUNDS[ground].label.toLowerCase()}
                    </span>
                    <CopyButton
                      text={brandSvg(asset, ground)}
                      said={`${BRAND_NAMES[asset]} SVG copied`}
                      aria-label={`Copy SVG: ${BRAND_NAMES[asset]} ${GROUNDS[ground].label.toLowerCase()}`}
                    >
                      Copy SVG
                    </CopyButton>
                  </p>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="space" title="Space and size">
            <p>Keep free space around the logo of half the mark’s height on every side.</p>
            <SpaceDrawing />
            <ul className="br-smallest">
              <li>
                <Art svg={brandSvg('mark', LINES, 16 / MARK.height)} />
                The mark: at least 16 px high
              </li>
              <li>
                <Art svg={brandSvg('logo', LINES, 72 / LOGO.width)} />
                The logo: at least 72 px wide
              </li>
            </ul>
          </Section>

          <Section id="downloads" title="Downloads">
            <p>
              The PNGs are {pngSize('logo').width} px wide for the logo and {pngSize('mark').width}{' '}
              px for the mark.
            </p>
            <ul className="br-files">
              {VARIANTS.map(([asset, ground]) => (
                <li key={asset + ground}>
                  <span>
                    <b>{BRAND_NAMES[asset]}</b> {GROUNDS[ground].label.toLowerCase()}
                  </span>
                  {(['svg', 'png'] as const).map((ext) => (
                    <Cap
                      key={ext}
                      size={42}
                      href={brandFile(asset, ground, ext)}
                      download
                      aria-label={`Download ${BRAND_NAMES[asset]} ${GROUNDS[ground].label.toLowerCase()}, ${ext.toUpperCase()}`}
                    >
                      {ext.toUpperCase()}
                    </Cap>
                  ))}
                </li>
              ))}
            </ul>
          </Section>

          <Section id="images" title="Images">
            <p>Ready-made pictures for a README, a post or a talk. Click one to download it.</p>
            <ul className="br-images">
              {IMAGES.map((image) => (
                <li key={image.file}>
                  <a href={image.file} download className="br-image">
                    <img
                      src={image.file}
                      alt=""
                      width={image.width}
                      height={image.height}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="sr">Download </span>
                    <b>{image.name}</b>{' '}
                    <span>
                      {image.width}×{image.height}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="colors" title="Colors">
            <p>
              The logo is a yellow key with a dark dome, and the name in ink or paper. The greys are
              for what stands around it. The framework colors mark each framework. Click a cap to
              copy its hex.
            </p>
            <ul className="br-colors">{LOGO_COLORS.map(([name, hex]) => swatch(name, hex))}</ul>
            <ul className="br-colors">{NEUTRALS.map(([name, hex]) => swatch(name, hex))}</ul>
            <ul className="br-colors">
              {[...frameworks, webFramework].map((f) => swatch(f.label, f.color))}
            </ul>
          </Section>

          <Section id="type" title="Typography">
            <div className="br-pair">
              <div>
                <p className="br-face">Onest</p>
                <p>
                  For everything you read, 400 to 700.{' '}
                  <a href="/fonts/Onest-OFL.txt">SIL Open Font License</a>.
                </p>
              </div>
              <div>
                <p className="br-face" data-mono="">
                  Mono 0O 1l
                </p>
                <p>
                  JetBrains Mono, for code only.{' '}
                  <a href="/fonts/JetBrainsMono-OFL.txt">SIL Open Font License</a>.
                </p>
              </div>
            </div>
            <p>The name inside the logo is drawn, so it needs no font.</p>
          </Section>

          <Section id="usage" title="Usage">
            <div className="br-pair">
              <div>
                <h3>Do</h3>
                <ul>
                  <li>Write the name in lower case, hamur, when it stands for the logo.</li>
                  <li>Use the light name on dark backgrounds and the dark name on light ones.</li>
                  <li>Use the white key on yellow, and the yellow key everywhere else.</li>
                  <li>Keep the clear space and the smallest sizes.</li>
                </ul>
              </div>
              <div>
                <h3>Don’t</h3>
                <ul>
                  <li>Recolor the key, the dome or the name.</li>
                  <li>Use the dome without its key.</li>
                  <li>Stretch, rotate or redraw the mark.</li>
                  <li>Add shadows, outlines, gradients or other effects.</li>
                  <li>Set the name in another typeface.</li>
                </ul>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </Shell>
  )
}
