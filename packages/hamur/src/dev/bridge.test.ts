import { expect, test } from "bun:test"
import { SHELL_ENTRY, withoutShellEntry } from "./bridge.ts"

const SPECIFIERS = [SHELL_ENTRY, "./virtual/client-entry.tsx", "./a.ts", "a.ts", "react", "virtual:x", ""]

test.each([/.*/, /./, /\.ts$/, /^\./, /^virtual:/, /^(?!react)/, /REACT/i, /(a)|(?:r).*t$/])(
  "%p matches what it did, without the shell's entry",
  (filter) => {
    const narrowed = withoutShellEntry(filter)
    expect(SPECIFIERS.filter((specifier) => narrowed.test(specifier))).toEqual(
      SPECIFIERS.filter((specifier) => specifier !== SHELL_ENTRY && filter.test(specifier)),
    )
  },
)
