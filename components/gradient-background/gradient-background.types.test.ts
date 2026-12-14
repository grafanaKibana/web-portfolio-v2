import test from "node:test";
import type {
  GradientBackgroundOptions,
  GradientBackgroundProps,
} from "./gradient-background.types";

/**
 * Checks the variant and options of a fixture at compile time.
 * @param _props - The fixture to type-check.
 */
function acceptGradientProps(_props: GradientBackgroundProps): void {
  // The fixture requires no runtime behavior.
}

test("public types preserve variant-option correlation", () => {
  acceptGradientProps({
    variant: "flow",
    options: { scale: 50, speed: 30 },
  });
  acceptGradientProps({
    variant: "mist",
    options: { fogDensity: 45, skyShare: 0.4 } satisfies GradientBackgroundOptions["mist"],
  });

  acceptGradientProps({
    variant: "flow",
    // @ts-expect-error Flow does not accept Mist controls.
    options: { fogDensity: 45 },
  });

  acceptGradientProps({
    variant: "mist",
    // @ts-expect-error Mist does not accept Flow controls.
    options: { swirl: 10 },
  });
});
