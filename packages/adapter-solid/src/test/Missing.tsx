import { notFound } from "hamur/app"

export default function Missing(): never {
  notFound("no item")
}
