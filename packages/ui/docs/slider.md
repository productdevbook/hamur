# Slider

A control for a number in a range, dragged or set with the keys.

## Usage

Give `defaultValue` one number for one thumb or a list for a range; `min`, `max` and `step` are the headless Slider's. Each thumb has its value in the server HTML before hydration.

Use `aria-label="Volume"` for one thumb or `getAriaLabel` to name each thumb by index. Put `SliderLabel` and `SliderValue` inside `Slider` for a visible label and readout. In Angular use `hamurSliderLabel` and `hamurSliderValue`.

## Examples

| Example | Shows            |
| ------- | ---------------- |
| Default | One thumb at 75. |
