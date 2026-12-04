import assert from "node:assert/strict";
import test from "node:test";

import { generateImageMetadata } from "./opengraph-image";

for (const slug of ["Not A Slug", "../escape", "synthetic-slug-without-an-article"]) {
  test(`an unknown or malformed slug such as "${slug}" describes no card instead of failing`, async () => {
    assert.deepEqual(await generateImageMetadata({ params: { slug } }), []);
  });
}
