import assert from "node:assert/strict";
import test from "node:test";
import { hexToRgb, lumaOf, resolveDitherRamp, resolveLumaRange } from "./hero-dither.helpers";

const palette = ["#F8F6EC", "#8BB58B", "#295D48", "#E3E9D6", "#BDD5B3", "#568F68"];

test("parses six-digit hex colors", () => {
  assert.deepEqual(hexToRgb("#000000"), [0, 0, 0]);
  assert.deepEqual(hexToRgb("#ffffff"), [1, 1, 1]);
  assert.deepEqual(hexToRgb("#ff0080").map((value) => Math.round(value * 255)), [255, 0, 128]);
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme} ramps start at the page end and keep every stop`, () => {
    const ramp = resolveDitherRamp(palette, [1, 1, 1], 0, theme);
    assert.equal(ramp.length, palette.length);
    const lumas = ramp.map(lumaOf);
    for (let index = 1; index < lumas.length; index += 1) {
      const previous = lumas[index - 1] ?? 0;
      const current = lumas[index] ?? 0;
      assert.ok(theme === "light" ? previous >= current : previous <= current);
    }
  });
}

test("the veil pulls every stop toward its color", () => {
  const plain = resolveDitherRamp(palette, [1, 1, 1], 0, "light");
  const veiled = resolveDitherRamp(palette, [1, 1, 1], 0.5, "light");
  plain.forEach((color, index) => { assert.ok(lumaOf(veiled[index] ?? color) >= lumaOf(color)); });
});

test("tone span ignores outliers and orients by theme", () => {
  const lumas = [0, ...Array.from({ length: 98 }, (_, index) => 0.2 + index * 0.005), 1];
  const [lightNear, lightFar] = resolveLumaRange(lumas, "light");
  const [darkNear, darkFar] = resolveLumaRange(lumas, "dark");
  assert.ok(lightNear > lightFar && darkNear < darkFar);
  assert.ok(darkNear > 0 && darkFar < 1);
  assert.deepEqual([lightNear, lightFar], [darkFar, darkNear]);
});
