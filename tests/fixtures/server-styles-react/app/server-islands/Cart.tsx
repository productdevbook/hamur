import styles from "./cart.module.css"
import "./cart.css"

export default function Cart() {
  return (
    <p id="cart" className={`cart ${styles.tag}`}>
      HAMUR_CART_MARKER
    </p>
  )
}
