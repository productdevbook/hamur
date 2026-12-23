import { Form, useData, useForm, read } from "@hamur/adapter-html"
import { likeFetcher, loadFetcher } from "#server"

export const reads = { fetcher: read(loadFetcher) }

export default function FetcherPage(): string {
  const {
    fetcher: { likes },
  } = useData(reads)
  const runs = useForm(likeFetcher)
  const running = ["like", "first", "second"].filter((instance) => runs.for(instance).pending).length
  const slow = '<input type="hidden" name="wait" value="800">'
  return `<main><h1>Fetcher</h1><p>Likes: ${likes}</p>${Form({ action: likeFetcher, instance: "like" }, "<button>Like</button>")}<p>Like state: ${runs.for("like").pending ? "submitting" : "idle"}</p>${Form({ action: likeFetcher, instance: "first" }, `${slow}<button>Slow first</button>`)}${Form({ action: likeFetcher, instance: "second" }, `${slow}<button>Slow second</button>`)}<p>Fetchers: ${running}</p></main>`
}
