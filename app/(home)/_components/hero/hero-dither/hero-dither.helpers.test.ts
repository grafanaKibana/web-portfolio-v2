import assert from "node:assert/strict";
import test from "node:test";
import { bellReach, hexToRgb, paintBellAlpha, lumaOf, resolveDitherRamp, resolveLumaRange } from "./hero-dither.helpers";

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

const bell = { centerX: 200, top: 0, halfWidth: 120, depth: 40 };

test("a flipped bell is shallowest at its shoulders and reaches its depth at the center", () => {
  assert.equal(bellReach(200, 0, bell), 0);
  assert.ok(Math.abs(bellReach(200, 40, bell) - 1) < 1e-9);
  assert.ok(bellReach(200, 20, bell) < bellReach(260, 20, bell));
  assert.ok(bellReach(260, 20, bell) < bellReach(340, 20, bell));
  assert.ok(bellReach(80, 20, bell) === bellReach(320, 20, bell));
});

test("a bell alpha mask is opaque in its middle and fades below its boundary and toward its sides", () => {
  const data = paintBellAlpha(400, 80, 1, bell);
  assert.ok((data[(5 * 400 + 200) * 4 + 3] ?? 0) > 240);
  assert.equal(data[(70 * 400 + 200) * 4 + 3], 0);
  assert.equal(data[(40 * 400 + 395) * 4 + 3], 0);
  assert.ok((data[(2 * 400 + 200) * 4 + 3] ?? 0) > (data[(2 * 400 + 330) * 4 + 3] ?? 0));
  assert.ok((data[(2 * 400 + 330) * 4 + 3] ?? 0) > (data[(2 * 400 + 399) * 4 + 3] ?? 0));
});
