import { PAGES, SITE_URL, UI_LIBRARIES, fromOf, pagePath } from "../../data/frameworks.ts"

export interface PageInfo {
  title: string
  description: string
  image: string
  /** Its name in a breadcrumb trail. */
  name?: string
}

const image = (name: string) => `${SITE_URL}/og/${name}.png`

/** What each page is called when it is listed, shared or searched, by its path. */
const INFO: Record<string, PageInfo> = {
  "/": {
    title: "Move an app to Hamur",
    description:
      "Pick the framework your app runs on and copy one prompt that makes your coding agent move it to Hamur.",
    image: image("home"),
  },
  "/ui": {
    title: "Move components to Hamur UI",
    description: `One prompt for ${UI_LIBRARIES.map(({ name }) => name).join(" and one for ")}, for five frameworks.`,
    image: image("ui"),
    name: "UI libraries",
  },
  ...Object.fromEntries(
    PAGES.map((framework) => [
      pagePath(framework),
      {
        title: `${fromOf(framework)} to Hamur`,
        description: framework.rules
          ? "The prompt and the map for moving the permission rules of a Laravel or CASL app to Hamur."
          : `The prompt, the map and ${framework.codemod ? "the codemod" : "the order of work"} for moving ${framework.inTitle ?? `${/^[AEIOU]/.test(framework.name) ? "an" : "a"} ${framework.name} app`} to Hamur.`,
        image: image(framework.id),
        name: fromOf(framework),
      },
    ]),
  ),
}

export const infoOf = (path: string): PageInfo | undefined => (Object.hasOwn(INFO, path) ? INFO[path] : undefined)
