import { afterEach, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { CommentTimestamp } from "./CommentTimestamp";

const CREATED = Date.UTC(2026, 10, 14, 10, 0, 0);

afterEach(() => vi.restoreAllMocks());

it("renders the absolute UTC date before hydration and relative time after", async () => {
  vi.spyOn(Date, "now").mockReturnValue(CREATED + 2 * 60 * 60 * 1000);
  const host = document.createElement("div");
  host.innerHTML = renderToString(<CommentTimestamp createdAt={CREATED} />);
  expect(host.textContent).toContain("Nov 14, 2026");
  document.body.append(host);
  const onRecoverableError = vi.fn();
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(host, <CommentTimestamp createdAt={CREATED} />, {
      onRecoverableError,
    });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(host.textContent).toContain("2h ago");
  const time = host.querySelector("time");
  expect(time?.getAttribute("dateTime")).toBe(new Date(CREATED).toISOString());
  expect(time?.getAttribute("title")).toContain("2026");
  await act(async () => root.unmount());
  host.remove();
});

it("makes the timestamp a link when href is provided", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToString(
    <CommentTimestamp
      createdAt={CREATED}
      href="/blog/post-1/comments/comment-1"
    />,
  );
  const link = host.querySelector("a");
  expect(link?.getAttribute("href")).toBe("/blog/post-1/comments/comment-1");
  expect(link?.textContent).toContain("Nov 14, 2026");
});
