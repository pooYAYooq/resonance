import { afterEach, expect, it } from "vitest";
import { hasOutsideFocus } from "./sheet-focus";

afterEach(() => {
  document.body.innerHTML = "";
});

it("recognizes an intentionally focused control outside the sheet", () => {
  const sheet = document.createElement("div");
  const outside = document.createElement("button");
  document.body.append(sheet, outside);
  outside.focus();
  expect(hasOutsideFocus(sheet)).toBe(true);
});

it("does not treat the sheet or document body as outside focus", () => {
  const sheet = document.createElement("div");
  const inside = document.createElement("button");
  sheet.append(inside);
  document.body.append(sheet);
  inside.focus();
  expect(hasOutsideFocus(sheet)).toBe(false);
  inside.blur();
  expect(hasOutsideFocus(sheet)).toBe(false);
});
