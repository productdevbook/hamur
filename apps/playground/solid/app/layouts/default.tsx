import { createSignal } from "solid-js"
import type { JSX } from "@solidjs/web"
import { useHead } from "@hamur/adapter-solid"

export default function DefaultLayout(props: { children?: JSX.Element }) {
  useHead({ title: "Layout" })
  const [count, setCount] = createSignal<number>(0)
  return (
    <div>
      <header>
        <button type="button" onClick={() => setCount(count() + 1)}>
          Layout count {count()}
        </button>
      </header>
      {props.children}
    </div>
  )
}
