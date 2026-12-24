/** The header, the phone's menu and the footer around a page: the parts of hamur.dev, with this site's links. */
import { Link, useRoute } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import { Bar, Foot, PhoneSheet, type FootColumn, type HomeLink } from "../../../ui/app/components/Frame.tsx"
import { SearchButton } from "../../../ui/app/components/SearchButton.tsx"
import { later } from "../../../ui/app/lib/later.ts"
import { BLUESKY_URL, PACKAGES_URL, X_URL } from "../../../ui/app/lib/urls.ts"
import { DISCORD_URL, GITHUB_URL } from "../../../ui-showcase/src/layout.ts"
import { FRAMEWORKS, SERVER_URL, UI_URL, pagePath } from "../../data/frameworks.ts"

const HOME: HomeLink = { href: "/", label: "Hamur Migrate home", brand: `${UI_URL}/brand` }

const LINKS = [
  { href: "/#frameworks", label: "Frameworks" },
  { href: "/ui", label: "UI libraries" },
  { href: "/#steps", label: "How it goes" },
  { href: "/#questions", label: "Questions" },
]

const HAMUR = [
  [UI_URL, "Hamur UI"],
  [SERVER_URL, "Hamur Server"],
  [GITHUB_URL, "GitHub"],
  [DISCORD_URL, "Discord"],
  [X_URL, "X"],
] as const

const COLUMNS: FootColumn[] = [
  [
    "Docs",
    [
      [`${UI_URL}/components`, "UI docs"],
      ["/", "Move an app"],
      [SERVER_URL, "Server docs"],
      [`${UI_URL}/integrations`, "Integrations"],
      [`${UI_URL}/mcp`, "MCP"],
    ],
  ],
  [
    "News",
    [
      [`${UI_URL}/changelog`, "Changelog"],
      [`${UI_URL}/benchmarks`, "Benchmarks"],
      [`${UI_URL}/blog`, "Blog"],
      [`${UI_URL}/blog/rss.xml`, "RSS"],
    ],
  ],
  [
    "Community",
    [
      [GITHUB_URL, "GitHub"],
      [DISCORD_URL, "Discord"],
      [X_URL, "X"],
      [BLUESKY_URL, "Bluesky"],
      [PACKAGES_URL, "Packages on npmx"],
    ],
  ],
  [
    "Project",
    [
      [`${UI_URL}/apply`, "Early access"],
      [`${UI_URL}/brand`, "Brand"],
      [`${UI_URL}/privacy`, "Privacy"],
      [`${UI_URL}/fonts/Onest-OFL.txt`, "Fonts"],
    ],
  ],
]

const load = () => import("./SearchSheet.tsx")
const SearchSheet = later(load)

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useRoute()
  const framework = FRAMEWORKS.some((entry) => path === pagePath(entry))
  return (
    <div className="ds">
      <a href="#main" className="ds-skip">
        Skip to content
      </a>
      <Bar
        on
        home={HOME}
        products={[
          { href: UI_URL, label: "UI" },
          { href: SERVER_URL, label: "Server" },
          { href: "/", label: "Migrate", current: true },
        ]}
        links={LINKS.map((link, i) => ({ ...link, current: i ? path === link.href : framework }))}
        labels={{ product: "Product", main: "Main", theme: "Dark mode" }}
        menu={
          <PhoneSheet home={HOME} labels={{ menu: "Menu", close: "Close" }}>
            <nav aria-label="Main">
              <h2>Site</h2>
              <ul>
                {LINKS.map(({ href, label }) => (
                  <li key={href}>{href.includes("#") ? <a href={href}>{label}</a> : <Link to={href}>{label}</Link>}</li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Hamur">
              <h2>Hamur</h2>
              <ul>
                {HAMUR.map(([href, label]) => (
                  <li key={href}>
                    <a href={href}>{label}</a>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Frameworks">
              <h2>Frameworks</h2>
              <ul>
                {FRAMEWORKS.map((entry) => (
                  <li key={entry.id}>
                    {entry.last ? (
                      <a href={pagePath(entry)}>{entry.name}</a>
                    ) : (
                      <Link to={pagePath(entry)}>{entry.name}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </PhoneSheet>
        }
      >
        <SearchButton label="Search" load={load}>
          {(open, change) => <SearchSheet open={open} onOpenChange={change} />}
        </SearchButton>
      </Bar>
      <main id="main" tabIndex={-1} className="ds-main">
        {children}
      </main>
      <Foot
        about="Hamur is free and MIT licensed. The prompts come from its guides and its skill for agents."
        columns={COLUMNS}
      />
    </div>
  )
}
