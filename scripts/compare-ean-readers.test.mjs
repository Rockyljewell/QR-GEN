// Copyright 2026 Rockyljewell
// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { consensus } from "./compare-ean-readers.mjs";

test("accept a single payload only if every profile returns it alone", () => {
  assert.equal(consensus(["a"], ["a"], ["a"]), "a");
});
test("do not select a winner on disagreement, including after a correct first hit", () => {
  assert.equal(consensus(["a"], ["b"]), null);
  assert.equal(consensus(["a"], ["a", "b"], ["a"]), null);
});
test("fail closed on misses or multiplicity", () => {
  assert.equal(consensus(["a"], []), null);
  assert.equal(consensus([], []), null);
  assert.equal(consensus(["a", "a"], ["a"]), null);
  assert.equal(consensus(), null);
});
