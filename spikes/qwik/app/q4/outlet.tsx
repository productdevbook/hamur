import { component$, useContext } from "@qwik.dev/core"
import { HAMUR_QWIK } from "./context.ts"

export const Outlet = component$((props: { level: number }) => {
  const app = useContext(HAMUR_QWIK)
  const Next = app.tree[props.level]
  return Next ? <Next /> : null
})
