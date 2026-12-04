import { getImage, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import { createImg } from "./vue-img.ts"
import { createPicture } from "./vue-picture.ts"

export { getImage, getSizes }
export const Img = createImg(imgAttributes)
export const Picture = createPicture(pictureAttributes)
