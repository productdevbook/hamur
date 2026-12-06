import type { ClientContext } from "hamur/adapter"

/** The server's document resumes through qwikloader on the first event; nothing runs on load. */
export async function hydrate(_ctx: ClientContext): Promise<void> {}

export async function mount(_ctx: ClientContext): Promise<void> {
  throw new Error("@hamur/adapter-qwik does not mount a page in the browser yet")
}

export async function update(_ctx: ClientContext): Promise<void> {
  throw new Error("@hamur/adapter-qwik does not update a page in the browser yet")
}
