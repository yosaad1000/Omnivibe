import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { shouldRefundGeneration } from "./generation-policy";

describe("credit policy", () => {
  it("returns a credit when nothing was saved", () => {
    assert.equal(shouldRefundGeneration("failed"), true);
    assert.equal(shouldRefundGeneration("unchanged"), true);
    assert.equal(shouldRefundGeneration("saved"), false);
  });
});
