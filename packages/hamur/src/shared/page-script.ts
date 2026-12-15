/** The attribute of a page script's tag, and of the `modulepreload` that stands for it on a page the client hydrates. Its value is `""`; `@hamur/scripts` writes the same attribute with a key. */
export const PAGE_SCRIPT = "data-hamur-script"

export const PAGE_SCRIPT_SELECTOR = `[${PAGE_SCRIPT}=""]`

/** The attribute of every tag the head manager writes. */
export const HEAD_MARK = "data-hamur-head"
