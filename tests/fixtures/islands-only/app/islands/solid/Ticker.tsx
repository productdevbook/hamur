export default function Ticker(props: { start: number }) {
  return <span id="ticker">{`Ticker ${props.start}`}</span>
}
