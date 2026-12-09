import { expect, test } from "bun:test"
import { checkTransitionName } from "./transition-name.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

test("accepts the identifiers an app writes", () => {
  for (const name of [
    "hero",
    "Hero",
    "card-12",
    "_x",
    "-x",
    "a_b-c",
    "--brand",
    "ünï",
    "日本語",
    "a1",
    "x-none",
    "autofocus",
  ])
    expect(checkTransitionName(name)).toBe(name)
})

test("refuses keywords, an empty string, a leading digit, a lone dash pair and anything with a space", () => {
  for (const name of [
    "none",
    "auto",
    "NONE",
    "Auto",
    "inherit",
    "initial",
    "unset",
    "revert",
    "revert-layer",
    "REVERT-LAYER",
    "default",
    "match-element",
    "",
    "1x",
    "-1x",
    "-",
    "--",
    "a b",
    " a",
    "a ",
    "a.b",
    "a:b",
    "a\\b",
    "a\nb",
    "a(b)",
  ]) {
    expect(() => checkTransitionName(name), name).toThrow(expect.objectContaining({ code: "HAMUR_E3073" }))
  }
})

test("the message names the offending value", () => {
  expect(() => checkTransitionName("1x")).toThrow(
    diagnostic("HAMUR_E3073", 'transitionName("1x") is not a CSS identifier'),
  )
  expect(() => checkTransitionName("")).toThrow(diagnostic("HAMUR_E3073", 'transitionName("") is not a CSS identifier'))
})
