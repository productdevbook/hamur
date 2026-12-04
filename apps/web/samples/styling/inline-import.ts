import cardCss from "./card.scss?inline"

const sheet = new CSSStyleSheet()
sheet.replaceSync(cardCss)
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
