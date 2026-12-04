import { findPageBreadcrumb, queryCollectionItemSurroundings, queryCollectionNavigation } from "@hamur/content/query"

export async function around(path: string) {
  const tree = await queryCollectionNavigation("docs", ["description"])
  const [previous, next] = await queryCollectionItemSurroundings("docs", path, { fields: ["title"] })
  return { crumbs: findPageBreadcrumb(tree, path), previous, next }
}
