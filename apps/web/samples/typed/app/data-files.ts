import config from "./data/config.toml"
import people from "./data/people.yaml"
import feed from "./data/feed.xml"
import { html as intro } from "./data/intro.md"
import legal from "./data/legal.txt"

export const summary = {
  port: config.server.port,
  first: people[0].name,
  feedVersion: typeof feed.rss === "string" ? undefined : feed.rss["@version"],
  introHtml: intro,
  legal: legal.trim(),
}
