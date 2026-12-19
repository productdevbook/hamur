/** Stylesheets that write a selector or an `@supports` condition twice; every declaration of each has to reach the build. */
export const LOST: Array<[name: string, css: string]> = [
  ["custom properties of :root", ":root{--a:1}.x{color:red}:root{--c:3}"],
  ["custom properties of a class", ".d{--a:1}.x{color:red}.d{--c:3}"],
  ["custom properties beside the same normal property", ".d{--a:1;color:red}.x{top:0}.d{--c:3;color:#fff}"],
  ["properties Bun has no type for", ".d{z-index:1}.x{color:red}.d{cursor:pointer}"],
  ["an important declaration", ".d{color:red!important}.x{top:0}.d{color:#fff}"],
  ["three rules", ".d{--a:1}.x{color:red}.d{--b:2}.y{color:red}.d{--c:3}"],
  ["a layer", "@layer base{.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["a media block", "@media print{.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["a container block", "@container (width>1px){.d{--a:1}.x{color:red}.d{--c:3}}"],
  ["two media blocks in a row", "@media print{.d{--a:1}.x{color:red}}@media print{.d{--c:3}}"],
  ["a selector Bun cannot merge", ".d::-webkit-scrollbar{--a:1}.d::-webkit-scrollbar{--c:3}"],
  ["a selector in a list Bun splits", ".d{--a:1}.x{color:red}.d,.d:has(a){--c:3}"],
  ["@supports blocks in a row", "@supports (color:lab(0 0 0)){.a{color:red}}@supports (color:lab(0 0 0)){.b{top:0}}"],
  ["nested rules", ".p{.d{--a:1}.x{color:red}.d{--c:3}}"],
]
