import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPublicPath } from "./public-routes";

describe("public routes", () => {
  it("lets visitors see the marketing pages and generated sites", () => {
    for (const path of ["/", "/pricing", "/gallery", "/samples/ember", "/preview/abc", "/p/ember-oat", "/sign-in", "/api/inngest"]) {
      assert.equal(isPublicPath(path), true, path);
    }
  });

  it("keeps the workspace and API private", () => {
    for (const path of ["/projects/123", "/api/trpc/projects.getMany", "/api/export/123"]) {
      assert.equal(isPublicPath(path), false, path);
    }
  });

  it("does not treat /projects as a published site", () => {
    assert.equal(isPublicPath("/projects"), false);
    assert.equal(isPublicPath("/p/projects"), true);
  });
});
