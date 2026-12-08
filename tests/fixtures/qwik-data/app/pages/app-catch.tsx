import { $, Catch, component$ } from "@qwik.dev/core"
import { Throws } from "#app/components/throws.tsx"

export default component$(() => (
  <main>
    <h1>App catch page</h1>
    <Catch
      fallback$={$((error: Error) => (
        <p id="app-fallback">App fallback: {error.message}</p>
      ))}
    >
      <Throws message="caught by the app" />
    </Catch>
  </main>
))
