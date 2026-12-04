import { useHead, type HtmlProps } from "@hamur/adapter-html"

export default function StyledLayout({ children }: HtmlProps): string {
  useHead({
    style: [
      { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
      { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
    ],
  })
  return `<div><header class="styled-keyed styled-plain">Styled layout</header>${children}</div>`
}
