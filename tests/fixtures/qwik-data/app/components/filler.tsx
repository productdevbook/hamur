import { component$ } from "@qwik.dev/core"

/** More text than Qwik buffers before its first flush (20,000 characters). */
export const Filler = component$(() => <p id="filler">{"Filler text. ".repeat(2_000)}</p>)
