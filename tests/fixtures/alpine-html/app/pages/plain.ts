export const meta = { scripts: false }

export default function Plain(): string {
  return '<main><h1>Alpine plain</h1><div><button type="button" x-data="{ n: 0 }" x-on:click="n++" x-text="\'Plain count \' + n">Plain count 0</button></div></main>'
}
