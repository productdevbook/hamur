/** The logo as the link home. A right click offers its files (`lib/brand.ts`). */
import { ContextMenu } from '@hamur/ui-react/context-menu'
import { useEffect, useState } from 'react'
import { LOGO, brandSvg, copyPng, copyText, pageGround } from '../lib/brand'
import { NavLink } from './NavLink'

/** The mark and the word, drawn from the brand's own file. */
export const LogoArt = ({ height }: { height: number }) => (
  <span
    className="ds-logo-art"
    aria-hidden="true"
    dangerouslySetInnerHTML={{
      __html: brandSvg('logo', { ink: 'currentColor', fill: 'none' }, height / LOGO.height),
    }}
  />
)

export function Logo({
  href,
  label,
  brand = '/brand',
}: {
  href: string
  label: string
  /** The page of the logo's files. */
  brand?: string
}) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 1800)
    return () => window.clearTimeout(timer)
  }, [status])
  const copy = (run: () => Promise<void>, done: string) => {
    run().then(
      () => setStatus(done),
      () => setStatus('Could not copy'),
    )
  }
  return (
    <span className="ds-logo-wrap">
      <ContextMenu.Root>
        <ContextMenu.Trigger render={<NavLink to={href} className="ds-logo" aria-label={label} />}>
          <LogoArt height={22} />
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner className="ds-layer">
            <ContextMenu.Popup className="ds-menu">
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() =>
                  copy(() => copyText(brandSvg('logo', pageGround())), 'Logo copied as SVG')
                }
              >
                Copy logo as SVG
              </ContextMenu.Item>
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() => copy(() => copyPng('logo', pageGround()), 'Logo copied as PNG')}
              >
                Copy logo as PNG
              </ContextMenu.Item>
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() =>
                  copy(() => copyText(brandSvg('mark', pageGround())), 'Mark copied as SVG')
                }
              >
                Copy mark as SVG
              </ContextMenu.Item>
              <ContextMenu.Separator className="ds-menu-sep" />
              <ContextMenu.LinkItem
                className="ds-menu-item"
                closeOnClick
                render={<a href={brand} />}
              >
                Brand assets
              </ContextMenu.LinkItem>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      <span role="status" className="ds-logo-status">
        {status}
      </span>
    </span>
  )
}
