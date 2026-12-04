import { Icon } from "@hamur/icon/react"
import { loadIconCollections } from "@hamur/icon/testing"
import { expect, test } from "bun:test"
import { renderToString } from "react-dom/server"

loadIconCollections(["mdi"])

test("the home icon is drawn from the installed collection", () => {
  expect(renderToString(<Icon name="mdi:home" />)).toContain("<path")
})
