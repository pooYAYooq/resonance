import { Fragment, type CSSProperties } from "react";
import type { HighlightedCode } from "@/lib/shiki/highlight-code";

// Match the browser's default eight-column tab stops. Limit the inset so
// deeply nested lines still have room for text on narrow screens.
function continuationIndent(line: string) {
  let column = 0;
  for (const char of line) {
    if (char === " ") column++;
    else if (char === "\t") column += 8 - (column % 8);
    else break;
    if (column >= 8) return 10;
  }
  return column + 2;
}

export function CodeLines({
  code,
  lines,
}: {
  code: string;
  lines: HighlightedCode | null;
}) {
  const source = code.split(/\r?\n/);
  return source.map((text, lineIndex) => {
    const line = lines?.[lineIndex];
    return (
      <Fragment key={lineIndex}>
        {(text || lineIndex < source.length - 1) && (
          <span
            aria-hidden="true"
            className="code-number"
            data-number={lineIndex + 1}
          />
        )}
        {text && (
          <span
            className="code-line"
            style={
              {
                "--continuation": continuationIndent(text) + "ch",
              } as CSSProperties
            }
          >
            {line
              ? line.map((token, tokenIndex) => (
                  <span
                    className="shiki-token"
                    data-testid="highlight-token"
                    key={tokenIndex}
                    style={
                      {
                        "--shiki-light": token.lightColor,
                        "--shiki-dark": token.darkColor,
                      } as CSSProperties
                    }
                  >
                    {token.content}
                  </span>
                ))
              : text}
          </span>
        )}
        {lineIndex < source.length - 1 ? "\n" : null}
      </Fragment>
    );
  });
}
