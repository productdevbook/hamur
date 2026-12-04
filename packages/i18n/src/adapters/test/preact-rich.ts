import { peer } from "./peer.ts"
import { useI18n } from "../preact.ts"

const { h } = (await peer("preact", "preact")) as { h(type: string, props: null, child: unknown): never }

export const BoldPage = () =>
  h("p", null, useI18n().t.rich("home.bold", { name: "Ada" }, { b: (chunks) => h("b", null, chunks) }))

export const PlainPage = () => h("p", null, useI18n().t.rich("home.bold", { name: "<script>" }, {}))
