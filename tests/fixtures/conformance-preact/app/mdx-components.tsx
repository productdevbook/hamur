import type { ComponentChildren } from "preact"

export function useMDXComponents() {
  return { pre: ({ children }: { children?: ComponentChildren }) => <pre data-mdx-pre="">{children}</pre> }
}
