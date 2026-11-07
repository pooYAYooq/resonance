import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("keeps the later Tailwind class when conflicts occur", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("filters falsey values", () => {
    expect(cn("text-sm", false && "hidden", undefined, "font-medium")).toBe(
      "text-sm font-medium",
    );
  });

  it("lets semantic spacing override primitive defaults and consumer overrides win", () => {
    expect(cn("px-6", "px-panel")).toBe("px-panel");
    expect(cn("p-card", "p-0")).toBe("p-0");
    expect(cn("gap-6", "gap-section")).toBe("gap-section");
    expect(cn("gap-field", "gap-2")).toBe("gap-2");
    expect(cn("md:px-6", "md:px-page-gutter-md")).toBe("md:px-page-gutter-md");
    expect(cn("-mx-4", "-mx-page-gutter")).toBe("-mx-page-gutter");
  });

  it("supports object condition syntax", () => {
    expect(cn("base", { hidden: false, block: true })).toBe("base block");
  });
});
