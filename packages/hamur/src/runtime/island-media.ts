import { whenMedia } from "../app/triggers/media.ts"

/** The `{ media }` island directive, `query` the text after `media:` in the element's `on`. */
export default function media(load: () => Promise<void>, query: string | undefined): void {
  void whenMedia(query ?? "").then(load)
}
