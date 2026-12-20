import { expect, test } from "bun:test"
import { DEFAULT_CSV, parseCsv, parseDataText, resolveCsv } from "./data.ts"

test("a CSV reads quoted commas, doubled quotes, line breaks inside quotes and CRLF", () => {
  const text = 'name,note\r\nAda,"Analyst, first"\r\nGrace,"said ""hi"""\r\n\r\n"Lin\r\nus",\r\n'
  expect(parseCsv(text, DEFAULT_CSV, "a.csv")).toEqual([
    { name: "Ada", note: "Analyst, first" },
    { name: "Grace", note: 'said "hi"' },
    { name: "Lin\r\nus", note: "" },
  ])
})

test("a CSV without a header keys its columns by index, and a delimiter and a BOM are honoured", () => {
  expect(parseCsv("﻿a;b\nc;d", { delimiter: ";", header: false }, "a.csv")).toEqual([
    { "0": "a", "1": "b" },
    { "0": "c", "1": "d" },
  ])
})

test.each<[string, string, string]>([
  ["an unterminated quote", 'a,b\n1,"x\n', "a.csv:2:3: HAMUR_E5387 The CSV file has an unterminated quoted field"],
  [
    "a quote inside an unquoted field",
    'a,b\n1,x"y\n',
    "a.csv:2:4: HAMUR_E5389 The CSV file has an unexpected quote in an unquoted field",
  ],
  [
    "text after a closing quote",
    'a,b\n1,"x"y\n',
    "a.csv:2:6: HAMUR_E5388 The CSV file has an unexpected character after a closing quote",
  ],
  ["a short row", "a,b\n1\n", "a.csv:2:1: HAMUR_E5360 row has 1 field, the header has 2"],
])("a CSV with %s names the file, line and column", (_name, text, message) => {
  expect(() => parseCsv(text, DEFAULT_CSV, "a.csv")).toThrow(message)
})

test("a parse error of yml, json, json5 and toml names the file, line and column", () => {
  expect(() => parseDataText("a: 1\nb: [1\nc: 2\n", "yml", "x.yml")).toThrow(/^x\.yml:2:1: /)
  expect(() => parseDataText('{\n"a": 1,\n"b": }\n', "json", "x.json")).toThrow(/^x\.json:3:1: /)
  expect(() => parseDataText("{a: 1,\n b: }", "json5", "x.json5")).toThrow(/^x\.json5:2:2: /)
  expect(() => parseDataText("a = 1\nb = \n", "toml", "x.toml")).toThrow(/^x\.toml:2:1: /)
})

test("aliases of a yml file that make a cycle or expand to too much text name the file and line", () => {
  expect(() => parseDataText("a: 1\nb: &b [*b]\n", "yml", "x.yml")).toThrow(
    "x.yml:2:1: HAMUR_E5359 The data file has a syntax error: it has the alias *b, which makes a cycle",
  )
  const lines = Array.from({ length: 30 }, (_, i) => `a${i + 1}: &a${i + 1} [${`*a${i}, `.repeat(10)}]`)
  expect(() => parseDataText(`a0: &a0 [x]\n${lines.join("\n")}\n`, "yaml", "x.yaml")).toThrow(
    /^x\.yaml:\d+:1: HAMUR_E5359 .* it has aliases that expand to too much text/,
  )
  expect(parseDataText("a: &a { x: 1 }\nb: [*a, *a]\n", "yml", "x.yml")).toEqual({
    a: { x: 1 },
    b: [{ x: 1 }, { x: 1 }],
  })
})

test("json5 and toml values parse", () => {
  expect(parseDataText("{a: 1, b: [2,],}", "json5", "x.json5")).toEqual({ a: 1, b: [2] })
  expect(parseDataText('host = "h"\n[t]\nn = 1\n', "toml", "x.toml")).toEqual({ host: "h", t: { n: 1 } })
})

test("content.csv takes a one-character delimiter and a boolean header", () => {
  expect(resolveCsv(undefined)).toEqual({ delimiter: ",", header: true })
  expect(resolveCsv({ delimiter: "\t" })).toEqual({ delimiter: "\t", header: true })
  expect(() => resolveCsv({ delimiter: ";;" })).toThrow(
    'content.csv.delimiter must be one character other than a quote or a line break (got ";;")',
  )
  expect(() => resolveCsv({ header: "yes" })).toThrow('content.csv.header must be a boolean (got "yes")')
})
