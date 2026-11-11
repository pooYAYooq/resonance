import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("workspace account routes", () => {
  it.each(["settings", "profile/edit"])(
    "places /%s under the workspace layout only",
    (route) => {
      expect(
        existsSync(join(process.cwd(), "app/(workspace)", route, "page.tsx")),
      ).toBe(true);
      expect(
        existsSync(
          join(process.cwd(), "app/(public)/(site)", route, "page.tsx"),
        ),
      ).toBe(false);
    },
  );
});
