/** The styles `tests/fixtures/page-styles-<library>` gives an element of its page, one per stylesheet. */
export const READ_STYLES = `(() => {
  const style = (selector) => getComputedStyle(document.querySelector(selector));
  return {
    title: document.querySelector("h1").textContent.split(" ")[0],
    page: style("#page-card").color + " " + style("#page-card").paddingBottom,
    card: style("#page-card").paddingTop,
    badge: style("#page-card [data-badge]").color,
    composed: style("#page-card [data-badge]").letterSpacing,
    blocks: ["h1", "#page-card h2", "#page-card [data-badge]"].map((selector) => style(selector).textIndent),
  };
})()`

export const stylesOf = (library: string, title: string, card = "11px") => ({
  title,
  page: "rgb(0, 0, 255) 5px",
  card,
  badge: "rgb(0, 128, 0)",
  composed: "3px",
  blocks: library === "react" ? ["0px", "0px", "0px"] : ["19px", "13px", "17px"],
})
