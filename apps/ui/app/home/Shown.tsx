import { useRef } from 'react'
import { CopyButton } from '../components/parts'
import type { Copy } from './copy'

/** Code the server has highlighted already, with its name and a copy button. */
export function Shown({
  t,
  name,
  html,
}: {
  t: Pick<Copy, 'copy' | 'copied'>
  name: string
  html: string
}) {
  const code = useRef<HTMLDivElement>(null)
  return (
    <div className="u-codeblock" data-bar="">
      <div className="u-codebar">
        <span className="u-codename">{name}</span>
        <CopyButton text={() => code.current!.textContent} said={t.copied} done={t.copied}>
          {t.copy}
        </CopyButton>
      </div>
      <div ref={code} className="u-code" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}
