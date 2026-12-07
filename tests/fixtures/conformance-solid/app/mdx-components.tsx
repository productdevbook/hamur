import type { JSX } from "@solidjs/web"

export function useMDXComponents() {
  return { pre: (props: { children?: JSX.Element }) => <pre data-mdx-pre="">{props.children}</pre> }
}
