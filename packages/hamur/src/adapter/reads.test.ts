import { expect, test } from "bun:test"
import { dataOfReads } from "./reads.ts"

test("dataOfReads names the adapter's function and where the data is loaded today", () => {
  expect(() => dataOfReads("injectData")).toThrow(
    "HAMUR_E3081 injectData(reads) gives no data yet: this version of Hamur does not run the reads of a page; load the data in the page's .load.ts file and call injectData()",
  )
})
