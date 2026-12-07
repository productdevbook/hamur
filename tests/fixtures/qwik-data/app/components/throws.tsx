import { component$ } from "@qwik.dev/core"

export const Throws = component$((props: { message: string }) => {
  throw new Error(props.message)
})
