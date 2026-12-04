import { peer } from "./peer.ts"
import { useI18n } from "../react.ts"

const { createElement } = (await peer("react", "react")) as {
  createElement(type: string, props: null, child: unknown): never
}

export const BoldPage = () =>
  createElement(
    "p",
    null,
    useI18n().t.rich("home.bold", { name: "Ada" }, { b: (chunks) => createElement("b", null, chunks) }),
  )

export const PlainPage = () => createElement("p", null, useI18n().t.rich("home.bold", { name: "<script>" }, {}))
