import { SOCIAL, SPONSOR } from "./brand.ts"
import { escapeHtml } from "./html.ts"
import { SPONSORS } from "./sponsors-data.ts"

export const GITHUB_URL = "https://github.com/productdevbook/hamur"
export const DISCORD_URL = SOCIAL.discord.url
export const SHOWCASE_URL = "https://showcase.hamur.dev"
export const NAME = "@hamur/server"

const svg = (size: number, box: number, body: string) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`

export const ICONS = {
  discord: svg(
    18,
    24,
    `<path d="M19.3 5.3A17 17 0 0 0 15 4l-.5 1.1a15.6 15.6 0 0 0-5 0L9 4a17 17 0 0 0-4.3 1.3C2 9.4 1.2 13.4 1.6 17.3A17.2 17.2 0 0 0 6.9 20l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8a17.1 17.1 0 0 0 5.3-2.7c.5-4.5-.8-8.5-3.1-12Zm-11 9.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7.4 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" fill="currentColor"/>`,
  ),
  search: svg(
    15,
    16,
    `<circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 11l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  ),
  github: svg(
    18,
    24,
    `<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  moon: svg(
    17,
    24,
    `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  ),
  sun: svg(
    17,
    24,
    `<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  ),
  menu: svg(
    18,
    24,
    `<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  ),
  close: svg(
    18,
    24,
    `<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  ),
  code: svg(
    14,
    16,
    `<path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  heart: svg(
    14,
    16,
    `<path d="M8 13.5S2 10 2 5.8A3.1 3.1 0 0 1 8 4.6a3.1 3.1 0 0 1 6 1.2C14 10 8 13.5 8 13.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  ),
  issue: svg(
    14,
    16,
    `<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 5.5v3M8 10.5v.01" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`,
  ),
}

/** The dough: hamur's mark, in a 30 by 22 box. */
const MARK = `<svg width="26" height="19" viewBox="0 0 30 22" aria-hidden="true"><path d="M2 19C2 10 7 3 15 3C23 3 28 10 28 19C24 20.3 20 20.8 15 20.8C10 20.8 6 20.3 2 19Z" fill="var(--loaf)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 11C8.6 8.4 11 7 13.6 6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>`

export const logo = (): string =>
  `<a href="/" class="ds-logo" aria-label="${NAME} home">${MARK}<span aria-hidden="true">hamur</span><span class="ds-logo-sub" aria-hidden="true">server</span></a>`

export const UI_URL = "https://hamur.dev"

/** The two hamur products as hamur.dev's section switch: the components on hamur.dev, this site current. */
export const productSwitch = (): string =>
  `<nav class="ds-switch" aria-label="Product"><a href="${UI_URL}" class="ds-switch-tab"><span class="ds-switch-label">Components</span><span class="ds-switch-sub">hamur.dev</span></a><a href="/" class="ds-switch-tab" aria-current="true"><span class="ds-switch-label">Server</span><span class="ds-switch-sub">Framework</span></a></nav>`

/** The search button (⌘K): a field in the sidebar, an icon in the narrow top bar. */
export const searchButton = (compact: boolean): string =>
  compact
    ? `<button type="button" class="ds-icon" data-search-open aria-label="Search the docs" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K">${ICONS.search}</button>`
    : `<button type="button" class="ds-search" data-search-open aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K">${ICONS.search}<span class="ds-search-label">Search</span><kbd class="ds-kbd" aria-hidden="true">⌘K</kbd></button>`

export const controls = (): string =>
  `<span class="ds-grow"></span><a href="${DISCORD_URL}" class="ds-icon" aria-label="Discord" rel="noreferrer">${ICONS.discord}</a><a href="${GITHUB_URL}" class="ds-icon" aria-label="GitHub" rel="noreferrer">${ICONS.github}</a><button type="button" class="ds-icon" data-theme-toggle aria-pressed="false" aria-label="Dark mode"><span class="ds-moon">${ICONS.moon}</span><span class="ds-sun">${ICONS.sun}</span></button>`

export const searchDialog = (): string => `<dialog class="ds-pick" data-search aria-label="Search the docs">
  <label class="ds-pick-search">${ICONS.search}<span class="sr">Search the docs</span><input type="search" data-search-input placeholder="Search the docs" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="ds-search-list" aria-autocomplete="list"><kbd class="ds-kbd" aria-hidden="true">Esc</kbd></label>
  <div class="ds-pick-list" id="ds-search-list" role="listbox" aria-label="Pages" data-search-list></div>
  <div class="ds-pick-foot" aria-hidden="true"><span><kbd class="ds-kbd">↑</kbd> <kbd class="ds-kbd">↓</kbd> move</span><span><kbd class="ds-kbd">↵</kbd> open</span><span class="ds-grow"></span><span data-search-count></span></div>
</dialog>`

export const footer = (): string =>
  `<footer class="ds-footer"><span>MIT licensed.</span><span class="ds-footer-links"><a href="/changelog">Changelog</a><a href="/roadmap">Roadmap</a><a href="${SHOWCASE_URL}" rel="noreferrer">Showcase</a><a href="/#sponsors">Sponsors</a><a href="${GITHUB_URL}" rel="noreferrer">GitHub</a><a href="${DISCORD_URL}" rel="noreferrer">Discord</a><a href="${SOCIAL.x.url}" rel="noreferrer">X</a><a href="${SOCIAL.bluesky.url}" rel="noreferrer">Bluesky</a><a href="/fonts/Inter-OFL.txt">Fonts</a></span></footer>`

export interface TocItem {
  id: string
  label: string
  depth: 0 | 1
}

/** The page's `h2` and `h3` headings, `h3` one step in. The labels stay escaped HTML text. */
export const tocOf = (html: string): TocItem[] =>
  [...html.matchAll(/<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map((match) => ({
    id: match[2]!,
    label: match[3]!.replace(/<[^>]+>/g, "").trim(),
    depth: match[1] === "3" ? 1 : 0,
  }))

export function rail(toc: TocItem[]): string {
  const items = toc
    .map((item) => `<li><a href="#${item.id}"${item.depth ? ` data-depth="1"` : ""}>${item.label}</a></li>`)
    .join("")
  const onPage = toc.length
    ? `<nav class="ds-toc" aria-labelledby="ds-toc-title"><h2 id="ds-toc-title" class="ds-group-title">On this page</h2><ul>${items}</ul></nav>`
    : ""
  return `<aside class="ds-rail" aria-label="Page tools"><div class="ds-rail-row">${controls()}</div>${onPage}<ul class="ds-rail-links ds-rail-sec"><li><a href="${GITHUB_URL}" rel="noreferrer">${ICONS.code}Source on GitHub</a></li><li><a href="${GITHUB_URL}/issues/new" rel="noreferrer">${ICONS.issue}Report an issue</a></li><li><a href="${DISCORD_URL}" rel="noreferrer">${ICONS.discord}Chat on Discord</a></li></ul>${sponsorsRail()}${ciSponsor("ns-cutout-rail")}</aside>`
}

function sponsorsRail(): string {
  const items = SPONSORS.sponsors
    .map(
      (sponsor) =>
        `<li><a href="https://github.com/${escapeHtml(sponsor.login)}" rel="noreferrer" class="ds-sponsor" title="${escapeHtml(sponsor.name)}"><img src="${escapeHtml(sponsor.avatarSmall)}" alt="" width="20" height="20" loading="lazy"><span>${escapeHtml(sponsor.name)}</span></a></li>`,
    )
    .join("")
  return `<section class="ds-rail-sec" aria-labelledby="ds-sponsors-title"><h2 id="ds-sponsors-title" class="ds-group-title">Sponsors</h2>${items ? `<ul class="ds-sponsors">${items}</ul>` : ""}<a href="${SPONSOR.url}" class="ds-become" rel="noreferrer">${ICONS.heart}Become a sponsor</a></section>`
}

const CI = {
  name: "Namespace",
  url: "https://namespace.so/?utm_source=oss&utm_campaign=hamur",
  label: "CI sponsor",
  caption: "CI runs on Namespace.",
}

export function ciSponsor(id: string): string {
  const logo = `<svg class="ds-ci-mark" width="120" viewBox="0 0 665 158" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${CI.name}"><path d="M196.844 54.1541H206.811V61.3885C210.419 55.774 215.922 53.0149 222.466 53.0149C233.385 53.0149 239.641 60.1532 239.641 72.5213V101.733H229.202V74.3262C229.202 66.8107 225.594 62.72 218.859 62.72C211.171 62.72 207.091 68.4307 207.091 79.2749V101.733H196.844V54.1541Z" fill="currentColor"/><path d="M268.664 53.0074C281.951 53.0074 288.495 59.1915 288.495 71.5596V101.725H278.248V95.1566C275.024 100.009 269.704 102.865 263.161 102.865C253.577 102.865 247.122 96.6805 247.122 87.9222C247.122 79.7409 252.913 74.0302 262.305 73.1722L275.496 71.8407C277.488 71.6483 278.248 70.9826 278.248 69.6511V68.6007C278.248 64.6062 274.832 62.2243 268.856 62.2243C262.312 62.2243 257.945 64.9835 256.809 69.6511L248.553 64.4213C251.017 56.9945 258.041 53 268.672 53L268.664 53.0074ZM264.584 81.457C260.217 81.9304 257.745 84.2162 257.745 87.6411C257.745 91.4432 260.689 93.8251 265.529 93.8251C272.744 93.8251 278.248 88.7802 278.248 82.5V79.7409L264.584 81.4496V81.457Z" fill="currentColor"/><path d="M354.052 53.0073C365.435 53.0073 372.178 60.0495 372.178 73.5641V101.725H361.835V74.3187C361.835 66.7069 358.419 62.7124 351.964 62.7124C343.709 62.7124 339.725 68.4231 339.725 79.2674V101.725H329.477V74.3187C329.477 66.7069 325.966 62.7124 319.51 62.7124C311.343 62.7124 307.359 68.4231 307.359 79.2674V101.725H297.112V54.1539H307.079V61.5733C310.023 56.055 314.951 53.0073 321.982 53.0073C329.013 53.0073 334.413 56.055 337.165 62.1429C340.868 56.1511 346.372 53.0073 354.059 53.0073H354.052Z" fill="currentColor"/><path d="M402.515 53.0073C417.218 53.0073 425.57 63.4744 425.57 78.1282V81.0797H389.125V81.1759C390.076 89.2684 396.524 93.2629 403.363 93.2629C409.627 93.2629 414.275 90.5037 417.594 87.0788L422.434 95.3563C418.546 99.1658 412.371 102.872 403.452 102.872C388.269 102.872 378.685 92.7895 378.685 78.1282C378.685 63.467 387.892 53.0073 402.507 53.0073H402.515ZM402.323 62.1429C394.827 62.1429 390.46 66.3297 389.228 73.2756H414.378C413.714 66.7069 409.73 62.1429 402.323 62.1429Z" fill="currentColor"/><path d="M449.561 53.0073C458.104 53.0073 464.272 56.055 468.352 61.7656L461.424 68.3269C458.864 64.4286 454.121 62.4314 448.801 62.4314C444.058 62.4314 441.114 64.1475 441.114 67.1878C441.114 70.4203 444.25 71.1822 452.313 73.0833C461.808 75.3691 468.448 78.1282 468.448 87.7372C468.448 97.3461 461.424 102.864 449.185 102.864C439.506 102.864 431.818 99.3434 428.115 93.2555L435.138 86.5018C437.89 90.7848 442.826 93.544 449.938 93.544C454.969 93.544 458.009 91.8352 458.009 88.3142C458.009 84.7931 455.065 84.0312 447.474 82.3224C439.314 80.5175 430.675 77.6622 430.675 67.5724C430.675 58.533 437.89 53.0147 449.554 53.0147L449.561 53.0073Z" fill="currentColor"/><path d="M474.217 54.1539H484.464V60.9075C488.256 55.7665 493.952 53.0073 500.791 53.0073C513.886 53.0073 522.997 63.1859 522.997 77.9359C522.997 92.6859 513.886 102.864 500.887 102.864C494.151 102.864 488.552 100.105 484.472 94.8755V124.827H474.224V54.1539H474.217ZM512.462 77.9433C512.462 68.9039 506.767 62.816 498.231 62.816C489.695 62.816 484 68.8077 484 77.9433C484 87.0788 489.695 93.0706 498.231 93.0706C506.767 93.0706 512.462 86.9827 512.462 77.9433Z" fill="currentColor"/><path d="M548.509 53.0074C561.796 53.0074 568.34 59.1915 568.34 71.5596V101.725H558.092V95.1566C554.868 100.009 549.549 102.865 543.005 102.865C533.422 102.865 526.966 96.6805 526.966 87.9222C526.966 79.7409 532.758 74.0302 542.149 73.1722L555.34 71.8407C557.332 71.6483 558.092 70.9826 558.092 69.6511V68.6007C558.092 64.6062 554.676 62.2243 548.701 62.2243C542.157 62.2243 537.789 64.9835 536.653 69.6511L528.398 64.4213C530.862 56.9945 537.885 53 548.516 53L548.509 53.0074ZM544.429 81.457C540.061 81.9304 537.59 84.2162 537.59 87.6411C537.59 91.4432 540.534 93.8251 545.373 93.8251C552.588 93.8251 558.092 88.7802 558.092 82.5V79.7409L544.429 81.4496V81.457Z" fill="currentColor"/><path d="M598.787 53.0073C605.803 53.0073 611.786 55.3892 616.338 59.9533L610.17 68.0384C606.563 64.7097 602.77 62.9935 598.499 62.9935C589.956 62.9935 584.172 69.0814 584.172 77.9359C584.172 86.7903 590.059 92.8782 598.403 92.8782C602.866 92.8782 607.042 91.0733 610.65 87.6484L616.537 95.8297C611.978 100.394 605.618 102.872 598.41 102.872C583.707 102.872 573.644 92.7895 573.644 78.0394C573.644 63.2894 583.987 53.0147 598.794 53.0147L598.787 53.0073Z" fill="currentColor"/><path d="M641.945 53.0073C656.649 53.0073 665 63.4744 665 78.1282V81.0797H628.555V81.1759C629.507 89.2684 635.955 93.2629 642.794 93.2629C649.057 93.2629 653.705 90.5037 657.025 87.0788L661.864 95.3563C657.977 99.1658 651.802 102.872 642.882 102.872C627.699 102.872 618.116 92.7895 618.116 78.1282C618.116 63.467 627.323 53.0073 641.938 53.0073H641.945ZM641.753 62.1429C634.258 62.1429 629.89 66.3297 628.658 73.2756H653.808C653.144 66.7069 649.16 62.1429 641.753 62.1429Z" fill="currentColor"/><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="665" height="158"><rect width="665" height="158" fill="white"/><path d="M120.148 122.806V110.969H80.4884V122.806H120.148Z" fill="black"/><path d="M90.2708 102.533H80.5597L52.6669 63.193V102.533H40.8293V43.4873H52.3834L78.4332 80.8076V43.4873H90.2708V102.533Z" fill="black"/></mask><path d="M79 158C122.63 158 158 122.63 158 79C158 35.3695 122.63 0 79 0C35.3695 0 0 35.3695 0 79C0 122.63 35.3695 158 79 158Z" fill="currentColor" mask="url(#${id})"/></svg>`
  return `<section class="ds-rail-sec ds-ci" aria-label="${CI.label}"><h2 class="ds-group-title">${CI.label}</h2><a href="${escapeHtml(CI.url)}" rel="noopener" class="ds-ci-logo" aria-label="${CI.name}">${logo}</a><p>${CI.caption}</p></section>`
}
