import { expect, test } from "bun:test"
import { restoreFormValues as restore } from "./form-restore.ts"

const TARGET = { url: new URL("http://localhost/x") }
const restoreFormValues = (html: string, values: unknown) => restore(html, values, TARGET)

const form = (inner: string, attributes = "") => `<form method="post" data-hamur-form=""${attributes}>${inner}</form>`

test("a text-like input without a value gets the posted value, escaped", () => {
  const html = form('<input name="email"><input type="email" name="other"/><input name="quote" type="text">')
  expect(restoreFormValues(html, { email: 'a"b<c>&d', other: "o@x.io", quote: "it's" })).toBe(
    form(
      '<input name="email" value="a&quot;b&lt;c&gt;&amp;d"><input type="email" name="other" value="o@x.io"/><input name="quote" type="text" value="it&#39;s">',
    ),
  )
})

test("an input that has a value, a password, a file, a hidden field and a submit button are left alone", () => {
  const html = form(
    '<input name="a" value="own"><input type="password" name="p"><input type="file" name="f"><input type="hidden" name="h"><input type="submit" name="s">',
  )
  expect(restoreFormValues(html, { a: "x", p: "secret", f: "x", h: "x", s: "x" })).toBe(html)
})

test("numbers and bigints are shown, an object, an array, null and a missing name are not", () => {
  const html = form(
    '<input name="n:qty"><input name="list"><input name="obj"><input name="none"><input name="missing">',
  )
  expect(restoreFormValues(html, { qty: 3, list: ["a"], obj: { a: 1 }, none: null })).toBe(
    form(
      '<input name="n:qty" value="3"><input name="list"><input name="obj"><input name="none"><input name="missing">',
    ),
  )
})

test("nested names read their path: a.b, tags[1], rows[0].qty and the n: and b: prefixes", () => {
  const html = form(
    '<input name="info.height"><input name="tags[1]"><input name="n:rows[0].qty"><input type="checkbox" name="b:agree">',
  )
  expect(restoreFormValues(html, { info: { height: "180" }, tags: ["a", "b"], rows: [{ qty: 2 }], agree: true })).toBe(
    form(
      '<input name="info.height" value="180"><input name="tags[1]" value="b"><input name="n:rows[0].qty" value="2"><input type="checkbox" name="b:agree" checked>',
    ),
  )
})

test("a checkbox or radio gets checked when its value matches the field's value or one of its values", () => {
  const html = form(
    '<input type="radio" name="plan" value="pro"><input type="radio" name="plan" value="free"><input type="checkbox" name="kind" value="x"><input type="checkbox" name="kind" value="y"><input type="checkbox" name="kind" value="z" checked>',
  )
  expect(restoreFormValues(html, { plan: "pro", kind: ["x", "y"] })).toBe(
    form(
      '<input type="radio" name="plan" value="pro" checked><input type="radio" name="plan" value="free"><input type="checkbox" name="kind" value="x" checked><input type="checkbox" name="kind" value="y" checked><input type="checkbox" name="kind" value="z" checked>',
    ),
  )
})

test("a checkbox without a value is on for true and off for false, and a number matches its text", () => {
  const html = form(
    '<input type="checkbox" name="b:on"><input type="checkbox" name="b:off"><input type="radio" name="level" value="3">',
  )
  expect(restoreFormValues(html, { on: true, off: false, level: 3 })).toBe(
    form(
      '<input type="checkbox" name="b:on" checked><input type="checkbox" name="b:off"><input type="radio" name="level" value="3" checked>',
    ),
  )
})

test("an empty textarea gets the value as its content, escaped; one with content is left alone", () => {
  const html = form('<textarea name="bio"></textarea><textarea name="note" rows="2">own</textarea>')
  expect(restoreFormValues(html, { bio: "a <b> & c", note: "x" })).toBe(
    form('<textarea name="bio">a &lt;b&gt; &amp; c</textarea><textarea name="note" rows="2">own</textarea>'),
  )
})

test("a select gets selected on the option whose value or text matches; a multiple select on each; one with a selection is left alone", () => {
  const html = form(
    '<select name="size"><option value="s">Small</option><option value="m">Medium</option></select><select name="color"><option>red</option><option>blue</option></select><select name="tags" multiple><option value="a">A</option><option value="b">B</option><option value="c">C</option></select><select name="kept"><option value="1">1</option><option value="2" selected>2</option></select>',
  )
  expect(restoreFormValues(html, { size: "m", color: "blue", tags: ["a", "c"], kept: "1" })).toBe(
    form(
      '<select name="size"><option value="s">Small</option><option value="m" selected>Medium</option></select><select name="color"><option>red</option><option selected>blue</option></select><select name="tags" multiple><option value="a" selected>A</option><option value="b">B</option><option value="c" selected>C</option></select><select name="kept"><option value="1">1</option><option value="2" selected>2</option></select>',
    ),
  )
})

test("the word selected in a label or an attribute value of a select is not a selection", () => {
  const select = (marked: string) =>
    form(
      `<select name="plan"><option value="">No plan selected yet</option><option value="pro" data-note="not selected "${marked}>Pro</option></select>`,
    )
  expect(restoreFormValues(select(""), { plan: "pro" })).toBe(select(" selected"))
})

test("only data-hamur-form forms are restored, and data-hamur-restore=false opts a form out", () => {
  const plain = '<form method="post"><input name="email"></form>'
  const out = `<form method="post" data-hamur-form="" data-hamur-restore="false"><input name="email"></form>`
  const html = `${plain}${form('<input name="email">')}${out}`
  expect(restoreFormValues(html, { email: "a@b.c" })).toBe(
    `${plain}${form('<input name="email" value="a@b.c">')}${out}`,
  )
})

test("text outside forms, a > inside an attribute value and several forms are handled", () => {
  const html = `<input name="email"><p>a > b</p>${form('<input data-x="a>b" name="email">')}<div>${form('<input name="name">')}</div>`
  expect(restoreFormValues(html, { email: "e", name: "n" })).toBe(
    `<input name="email"><p>a > b</p>${form('<input data-x="a>b" name="email" value="e">')}<div>${form('<input name="name" value="n">')}</div>`,
  )
})

test("text that looks like an input inside an attribute value, a script, a style, a template, a comment or a title is never rewritten", () => {
  const evil = "x onfocus=alert(1) autofocus tabindex=0 y"
  const inert = [
    `<div title="<input name=email>"></div>`,
    `<script>var t="<input name=email>";</script>`,
    `<style>/* <input name=email> */</style>`,
    `<template><input name=email></template>`,
    `<!-- <input name=email> <textarea name=email> -->`,
    `<title><input name=email></title>`,
    `<noscript><input name=email></noscript>`,
    `<p data-x='<input name=email>'></p>`,
  ]
  for (const piece of inert) {
    const html = form(`${piece}<input name="email">`)
    expect(restoreFormValues(html, { email: evil }), piece).toBe(form(`${piece}<input name="email" value="${evil}">`))
  }
  const dangerous = `"><script>alert(1)</script>'\`=`
  expect(restoreFormValues(form('<input name="email">'), { email: dangerous })).toBe(
    form('<input name="email" value="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&#39;&#96;=">'),
  )
  expect(restoreFormValues(form('<textarea name="a"></textarea>'), { a: "</textarea><b>" })).toBe(
    form('<textarea name="a">&lt;/textarea&gt;&lt;b&gt;</textarea>'),
  )
})

test("a select option whose attribute text holds $& $' or $` is marked selected without the replacement patterns being expanded", () => {
  for (const value of ["$&amp;x onmouseover=alert(1) y", "$&#39;x", "a$`b", "R$&amp;co", "$$"]) {
    const html = form(`<select name="c"><option value="${value}">L</option><option value="other">O</option></select>`)
    const decoded = value.replace(/&amp;/g, "&").replace(/&#39;/g, "'")
    expect(restoreFormValues(html, { c: decoded })).toBe(
      form(`<select name="c"><option value="${value}" selected>L</option><option value="other">O</option></select>`),
    )
  }
})

test("a document with a script that opens <!-- is left as it is: the browser's end of such a script is not the first </script>", () => {
  const html = form(`<script>var s="<!--<script></script><input name=email>";</script><input name="email">`)
  expect(restoreFormValues(html, { email: "+alert(1)+" })).toBe(html)
  const outside = `<script>x="<!--<script>"</script>` + form('<input name="email">')
  expect(restoreFormValues(outside, { email: "e" })).toBe(outside)
  const plain = form('<script>var a = 1 < 2;</script><input name="email">')
  expect(restoreFormValues(plain, { email: "e" })).toBe(
    form('<script>var a = 1 < 2;</script><input name="email" value="e">'),
  )
})

test("a comment that holds a textarea does not swallow the real one after it", () => {
  const html =
    form("<!-- <textarea name=a> --><input name=b>") + "<p>after</p>" + form('<textarea name="a"></textarea>')
  expect(restoreFormValues(html, { a: "A", b: "B" })).toBe(
    form('<!-- <textarea name=a> --><input name=b value="B">') +
      "<p>after</p>" +
      form('<textarea name="a">A</textarea>'),
  )
})

test("values that are not an object, an unclosed form and a malformed name leave the html as it is", () => {
  const html = form('<input name="a[5000]"><input name="a">')
  expect(restoreFormValues(html, null)).toBe(html)
  expect(restoreFormValues(html, "text")).toBe(html)
  expect(restoreFormValues(html, { a: "x" })).toBe(form('<input name="a[5000]"><input name="a" value="x">'))
  const open = '<form data-hamur-form=""><input name="a">'
  expect(restoreFormValues(open, { a: "x" })).toBe('<form data-hamur-form=""><input name="a" value="x">')
})

test("a handler's form is matched by its action with ?_fn=<id>, instance included; no other form and no page action is", () => {
  const url = new URL("http://localhost/x")
  const own = form('<input name="a">', ' action="/x?_fn=abc"')
  const row = form('<input name="a">', ' action="/x?page=2&amp;_fn=abc:1"')
  const plain = form('<input name="a">')
  const other = form('<input name="a">', ' action="/y?_fn=abc"')
  expect(restore(`${own}${row}${plain}${other}`, { a: "typed" }, { url, fn: "abc" })).toBe(
    `${form('<input name="a" value="typed">', ' action="/x?_fn=abc"')}${row}${plain}${other}`,
  )
  expect(restore(row, { a: "typed" }, { url, fn: "abc:1" })).toBe(
    form('<input name="a" value="typed">', ' action="/x?page=2&amp;_fn=abc:1"'),
  )
  expect(restore(own, { a: "typed" }, { url })).toBe(own)
})
