import { component$ } from "@qwik.dev/core"
import { useCookie } from "@hamur/adapter-qwik"

/** One cookie and nothing else the client reads `document.cookie` for; the button hands its signal to the test. */
export default component$(() => {
  const theme = useCookie("theme", { default: () => "light" })
  return (
    <main>
      <h1>Theme page</h1>
      <p id="theme">Theme: {theme.value}</p>
      <button
        type="button"
        id="expose-theme"
        onClick$={() => void ((globalThis as { themeSignal?: typeof theme }).themeSignal = theme)}
      >
        Expose theme
      </button>
    </main>
  )
})
