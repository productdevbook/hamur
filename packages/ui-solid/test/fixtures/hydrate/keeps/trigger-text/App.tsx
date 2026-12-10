import { Clipboard } from '../../../../../src/clipboard'

export function App() {
  return (
    <Clipboard.Root value="npm create vite@latest">
      <Clipboard.Value />
      <Clipboard.Trigger aria-label="Copy the command">
        <Clipboard.Indicator>
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </Clipboard.Indicator>
      </Clipboard.Trigger>
    </Clipboard.Root>
  )
}
