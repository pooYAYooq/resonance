import { CodeLines } from "./CodeLines";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CodeBlock } from "./CodeBlock";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const source = "\tconst greeting = 'hello'  \r\n\n";
const block = (
  <CodeBlock code={source} language="javascript">
    <span>highlighted display</span>
  </CodeBlock>
);

it("toggles wrapping and keyboard scrolling independently", () => {
  render(
    <>
      {block}
      {block}
    </>,
  );
  const [first, second] = screen.getAllByRole("button", {
    name: "Wrap",
    pressed: true,
  });
  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-pressed", "false");
  expect(second).toHaveAttribute("aria-pressed", "true");
  expect(document.querySelectorAll("pre[tabindex='0']")).toHaveLength(1);
  fireEvent.click(first);
  expect(document.querySelector("pre[tabindex]")).toBeNull();
});

it("copies untouched source and announces success for two seconds only after the write succeeds", async () => {
  vi.useFakeTimers();
  let resolve!: () => void;
  const writeText = vi.fn(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(
    <>
      {block}
      {block}
    </>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: "Copy" })[0]);
  expect(writeText).toHaveBeenCalledWith(source);
  expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
  await act(async () => resolve());
  act(() => vi.advanceTimersByTime(1999));
  expect(screen.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Copy" })).toBeVisible();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
});

it("announces a rejected clipboard write and allows retry", async () => {
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error("denied"))
    .mockResolvedValueOnce(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(block);
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/copy failed/i);
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByRole("button", { name: "Copied" })).toBeVisible();
});

it("numbers source lines independently, including blank lines, without changing the code", () => {
  const code = "one\n\n  three\n";
  const example = (
    <CodeBlock code={code} language="text">
      <CodeLines code={code} lines={null} />
    </CodeBlock>
  );
  const { container } = render(
    <>
      {example}
      {example}
    </>,
  );
  const [first, second] = screen.getAllByRole("button", {
    name: "Line numbers",
    pressed: false,
  });
  fireEvent.click(first);
  fireEvent.click(screen.getAllByRole("button", { name: "Wrap" })[0]);
  expect(first).toHaveAttribute("aria-pressed", "true");
  expect(second).toHaveAttribute("aria-pressed", "false");
  const numbered = container.querySelector('pre[data-numbered="true"]')!;
  expect(numbered.textContent).toBe(code);
  expect(
    Array.from(numbered.querySelectorAll('[aria-hidden="true"]'), (el) =>
      el.getAttribute("data-number"),
    ),
  ).toEqual(["1", "2", "3"]);
  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-pressed", "false");
});
