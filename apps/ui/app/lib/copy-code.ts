import { useEffect, useRef, useState, type MouseEvent } from 'react'

/**
 * Copy for the code blocks, which arrive as HTML: one click handler on the article finds the
 * pressed block's button, copies its code and has the button say so for a moment.
 */
export function useCopyCode() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The button's own text node ("Copy"), while it reads "Copied".
  const shown = useRef<ChildNode | null>(null)
  const reset = () => {
    clearTimeout(timer.current)
    if (shown.current) shown.current.nodeValue = 'Copy'
    shown.current = null
    setCopied(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const button = (event.target as Element).closest('button[data-bl-copy]')
    const code = button?.closest('.u-codeblock, .u-cmd')?.querySelector('pre, code')?.textContent
    const label = button?.firstChild
    if (!label || code == null) return
    void navigator.clipboard.writeText(code).then(
      () => {
        reset()
        label.nodeValue = 'Copied'
        shown.current = label
        setCopied(true)
        timer.current = setTimeout(reset, 1500)
      },
      () => {
        // Blocked by the browser: the code stays on the page to select.
      },
    )
  }
  return [copied, onClick] as const
}
