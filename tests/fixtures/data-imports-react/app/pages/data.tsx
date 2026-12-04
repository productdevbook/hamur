import yaml from "../data/data.yaml"
import toml from "../data/config.toml"
import json5 from "../data/x.json5"
import jsonc from "../data/x.jsonc"
import xml from "../data/feed.xml"
import { html as md } from "../data/notes.md"
import txt from "../data/notes.txt"

export default function Data() {
  const yamlText = `${yaml.title}: ${yaml.items.join(", ")}`
  const tomlText = `${toml.server.name}:${toml.server.port}`
  const json5Text = `${json5.name}: ${json5.list.join(",")}`
  const jsoncText = `${jsonc.name}: ${jsonc.list.join(",")}`
  const xmlText = `${xml.feed.title} v${xml.feed["@version"]}`
  const txtText = txt.trim()
  return (
    <main>
      <h1>Data files</h1>
      <p id="yaml">{yamlText}</p>
      <p id="toml">{tomlText}</p>
      <p id="json5">{json5Text}</p>
      <p id="jsonc">{jsoncText}</p>
      <p id="xml">{xmlText}</p>
      <p id="txt">{txtText}</p>
      <div id="md" dangerouslySetInnerHTML={{ __html: md }} />
    </main>
  )
}
