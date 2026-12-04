import { childrenOf, type MdNode } from "./ast.ts"

/** What a generated Markdown module knows of a relative image after its import: the URL and, when known, the size. */
export interface MarkdownAssetImage {
  src: string
  width?: number
  height?: number
}

/** Writes the imported URL, `width`, `height`, `loading` and `decoding` into each `img` whose `src` is a key of `images`; in place. */
export function fillMarkdownAssets<T extends MdNode>(ast: T, images: Record<string, MarkdownAssetImage>): T {
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (node[0] === "img" && typeof node[1].src === "string" && Object.hasOwn(images, node[1].src)) {
      const image = images[node[1].src]!
      node[1] = {
        ...node[1],
        src: image.src,
        ...(image.width === undefined ? {} : { width: image.width }),
        ...(image.height === undefined ? {} : { height: image.height }),
        loading: "lazy",
        decoding: "async",
      }
      return
    }
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
  return ast
}
