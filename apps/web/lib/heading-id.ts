/** The id the docs had before they moved to `@hamur/content`: no `_`, one `-` for any run of them, none at the ends. Published links use it. */
export const publishedId = (id: string): string => id.replace(/_/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "")
