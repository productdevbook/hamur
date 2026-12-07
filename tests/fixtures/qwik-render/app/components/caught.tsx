import { $, Catch, component$ } from "@qwik.dev/core"

const Throws = component$(() => {
  throw new Error("thrown in the level")
})

export const Caught = component$((props: { throws: boolean }) => (
  <Catch
    fallback$={$((error: Error) => (
      <p id="fallback">Caught: {error.message}</p>
    ))}
  >
    <p id="level">The level inside Catch</p>
    {props.throws ? <Throws /> : null}
  </Catch>
))
