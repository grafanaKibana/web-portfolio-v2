import assert from "node:assert/strict";
import test from "node:test";

import { SocialImageRenderer } from "./social-image";
import { socialImageSize } from "./social-image.config";

const cards = [
  { title: "Synthetic" },
  {
    title: "A deliberately long synthetic title that keeps going past every size step to exercise the smallest setting",
    byline: "Synthetic Author",
    eyebrow: "January 1, 2030, 12 min read",
    lead: "A synthetic sentence.",
    meta: "One, Two",
    host: "example.test",
  },
];

for (const card of cards) {
  test(`a card with ${String(Object.keys(card).length)} text roles renders as a PNG at the shared size`, async () => {
    const response = await new SocialImageRenderer().render(card);
    const bytes = Buffer.from(await response.arrayBuffer());

    assert.equal(response.headers.get("content-type"), "image/png");
    assert.equal(bytes.subarray(1, 4).toString("latin1"), "PNG");
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [socialImageSize.width, socialImageSize.height]);
  });
}
