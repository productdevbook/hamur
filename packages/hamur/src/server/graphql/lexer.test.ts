import { describe, expect, test } from "bun:test"
import { createLexer, GraphQLSyntaxError, type Token } from "./lexer.ts"

function lex(source: string, maxTokens?: number): Token[] {
  const lexer = createLexer(source, { maxTokens })
  const tokens: Token[] = []
  for (;;) {
    const token = lexer.advance()
    if (token.kind === "<EOF>") return tokens
    tokens.push(token)
  }
}

function failure(source: string): GraphQLSyntaxError {
  try {
    lex(source)
  } catch (error) {
    if (error instanceof GraphQLSyntaxError) return error
    throw error
  }
  throw new Error(`"${source}" lexed without an error`)
}

const kinds = (source: string) => lex(source).map((token) => token.kind)
const values = (source: string) => lex(source).map((token) => token.value)

describe("lexer: ignored tokens", () => {
  test("whitespace, commas, comments and the byte order mark are skipped", () => {
    expect(kinds("﻿ a ,, b\t# comment ! { }\n c")).toEqual(["Name", "Name", "Name"])
  })

  test("line terminators \\n, \\r\\n and \\r each count once", () => {
    const tokens = lex("a\nb\r\nc\rd")
    expect(tokens.map((token) => [token.line, token.column])).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ])
  })

  test("columns count from the start of the line", () => {
    const [a, b] = lex("  alpha   beta")
    expect([a!.column, b!.column]).toEqual([3, 11])
  })
})

describe("lexer: punctuators and names", () => {
  test("every punctuator", () => {
    expect(kinds("! $ & ( ) ... : = @ [ ] { | }")).toEqual([
      "!",
      "$",
      "&",
      "(",
      ")",
      "...",
      ":",
      "=",
      "@",
      "[",
      "]",
      "{",
      "|",
      "}",
    ])
  })

  test("a single dot is its own token for schema coordinates", () => {
    expect(kinds("A.b")).toEqual(["Name", ".", "Name"])
  })

  test("names", () => {
    expect(values("_a a1 __typename Z_9")).toEqual(["_a", "a1", "__typename", "Z_9"])
  })

  test("unexpected character", () => {
    const error = failure("a ?")
    expect(error.message).toBe('Syntax Error: Unexpected character: "?".')
    expect([error.line, error.column]).toEqual([1, 3])
  })

  test("a control character outside a string", () => {
    expect(failure("a \u0007").message).toBe("Syntax Error: Invalid character: U+0007.")
  })
})

describe("lexer: numbers", () => {
  test("int and float forms", () => {
    const tokens = lex("0 -0 123 -45 1.5 -0.25 1e3 1E-3 2.5e+10")
    expect(tokens.map((token) => token.kind)).toEqual([
      "Int",
      "Int",
      "Int",
      "Int",
      "Float",
      "Float",
      "Float",
      "Float",
      "Float",
    ])
    expect(tokens.map((token) => token.value)).toEqual([
      "0",
      "-0",
      "123",
      "-45",
      "1.5",
      "-0.25",
      "1e3",
      "1E-3",
      "2.5e+10",
    ])
  })

  test.each([
    ["00", "unexpected digit after 0"],
    ["01", "unexpected digit after 0"],
    ["1.", "expected digit"],
    ["1.e3", "expected digit"],
    ["1e", "expected digit"],
    ["1e+", "expected digit"],
    ["-", "expected digit"],
    ["1a", "expected digit"],
    ["1.2.3", "expected digit"],
    ["1_000", "expected digit"],
  ])("%s is invalid", (source, message) => {
    expect(failure(source).message).toContain(message)
  })
})

describe("lexer: strings", () => {
  test("simple and escaped", () => {
    expect(values(String.raw`"" "abc" "a\"b\\c\/d\b\f\n\r\t"`)).toEqual(["", "abc", 'a"b\\c/d\b\f\n\r\t'])
  })

  test("unicode escapes, surrogate pairs and braces", () => {
    expect(values(String.raw`"Aé" "😀" "\u{1F600}" "\u{41}"`)).toEqual(["Aé", "😀", "😀", "A"])
  })

  test("literal astral characters", () => {
    expect(values('"😀 ok"')).toEqual(["😀 ok"])
  })

  test.each([
    [String.raw`"\uD83D"`, "Invalid Unicode escape"],
    [String.raw`"\uDE00"`, "Invalid Unicode escape"],
    [String.raw`"\uD83DA"`, "Invalid Unicode escape"],
    [String.raw`"\u{D800}"`, "Invalid Unicode escape"],
    [String.raw`"\u{110000}"`, "Invalid Unicode escape"],
    [String.raw`"\u{}"`, "Invalid Unicode escape"],
    [String.raw`"\u12"`, "Invalid Unicode escape"],
    [String.raw`"\x"`, "Invalid character escape sequence"],
    ['"abc', "Unterminated string."],
    ['"a\nb"', "Unterminated string."],
    ['"\uD83D"', "Invalid character within String"],
  ])("%s is invalid", (source, message) => {
    expect(failure(source).message).toContain(message)
  })

  test("a tab is allowed in a string", () => {
    expect(values('"a\tb"')).toEqual(["a\tb"])
  })

  test("any Unicode scalar value, a control character too, is allowed in a string, a block string and a comment", () => {
    expect(values('"a\u0000\u0001\u007f" """b\u0001"""')).toEqual(["a\u0000\u0001\u007f", "b\u0001"])
    expect(kinds("a # \u0000\u0001\nb")).toEqual(["Name", "Name"])
  })
})

describe("lexer: block strings", () => {
  test("common indentation is removed and blank outer lines dropped", () => {
    const source = '"""\n    Hello,\n      World!\n\n    Yours,\n      GraphQL.\n  """'
    expect(values(source)).toEqual(["Hello,\n  World!\n\nYours,\n  GraphQL."])
  })

  test("the first line does not count for the common indent", () => {
    expect(values('"""  first\n    second\n    third"""')).toEqual(["  first\nsecond\nthird"])
  })

  test("a whitespace-only line does not count for the common indent", () => {
    expect(values('"""\n    a\n  \n    b\n"""')).toEqual(["a\n\nb"])
  })

  test("tabs count as one indentation character", () => {
    expect(values('"""\n\t\ta\n\t\t\tb\n"""')).toEqual(["a\n\tb"])
  })

  test('\\""" is an escaped closing delimiter', () => {
    expect(values('"""a \\""" b"""')).toEqual(['a """ b'])
  })

  test("other backslashes are kept", () => {
    expect(values('"""a\\nb"""')).toEqual(["a\\nb"])
  })

  test("line terminators are normalized to \\n", () => {
    expect(values('"""a\r\nb\rc"""')).toEqual(["a\nb\nc"])
  })

  test("an empty and a blank block string", () => {
    expect(values('"""""" """   \n  """')).toEqual(["", ""])
  })

  test("line tracking continues after a block string", () => {
    const tokens = lex('"""a\nb""" c')
    expect([tokens[0]!.line, tokens[1]!.line, tokens[1]!.column]).toEqual([1, 2, 6])
  })

  test("unterminated", () => {
    expect(failure('"""abc').message).toBe("Syntax Error: Unterminated string.")
  })
})

describe("lexer: token limit", () => {
  test("stops past maxTokens", () => {
    expect(lex("a b c", 3)).toHaveLength(3)
    expect(() => lex("a b c d", 3)).toThrow("Syntax Error: Document contains more than 3 tokens. Parsing aborted.")
  })

  test("lookahead does not consume", () => {
    const lexer = createLexer("a b")
    lexer.advance()
    expect(lexer.lookahead().value).toBe("b")
    expect(lexer.token.value).toBe("a")
    expect(lexer.advance().value).toBe("b")
  })
})
