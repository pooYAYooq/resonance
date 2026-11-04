import { afterEach, describe, expect, it, vi } from "vitest";
import { highlightCode } from "./highlight-code";

type Token = { content: string; color: string };
type ThemedToken = {
  content: string;
  variants: {
    light?: { color?: string };
    dark?: { color?: string };
  };
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function importAdapterWithHighlighter(
  createHighlighter: (options?: { themes: string[] }) => Promise<{
    loadLanguage: (language: string) => Promise<void>;
    codeToTokensBase?: (
      code: string,
      options: { lang: string; theme: string },
    ) => Token[][];
    codeToTokensWithThemes?: (
      code: string,
      options: {
        lang: string;
        themes: { light: string; dark: string };
      },
    ) => ThemedToken[][];
    codeToTokens?: (
      code: string,
      options: {
        lang: string;
        themes: { light: string; dark: string };
        defaultColor: false;
      },
    ) => {
      tokens: Array<
        Array<{
          content: string;
          offset: number;
          htmlStyle?: Record<string, string>;
        }>
      >;
      fg?: string;
      bg?: string;
      themeName?: string;
      rootStyle?: string;
    };
  }>,
) {
  vi.resetModules();
  vi.doMock("./code-highlighter.generated", () => ({ createHighlighter }));

  return import("./highlight-code");
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("./code-highlighter.generated");
});

describe("highlightCode", () => {
  it("keeps the reader highlighter lazy while initializing the editor highlighter", async () => {
    const highlighterOptions: Array<{ themes: string[] }> = [];
    const { createEditorCodeHighlighter } = await importAdapterWithHighlighter(
      async (options?: { themes: string[] }) => {
        highlighterOptions.push(options ?? { themes: [] });
        return {
          loadLanguage: async () => undefined,
          codeToTokensBase: () => [],
          codeToTokensWithThemes: () => [],
        };
      },
    );

    createEditorCodeHighlighter();

    expect(highlighterOptions).toEqual([
      {
        themes: ["github-light", "github-dark"],
        langs: [],
      },
    ]);

    await expect(
      (await import("./highlight-code")).highlightCode(
        "const answer = 42",
        "typescript",
      ),
    ).resolves.toEqual([]);

    expect(highlighterOptions).toContainEqual({
      themes: ["github-dark", "github-light"],
      langs: [],
    });
  });

  it("returns editable tokens with accessible light and dark variables", async () => {
    const codeToTokens = vi.fn(() => ({
      tokens: [
        [
          {
            content: "const",
            offset: 0,
            htmlStyle: {
              "--shiki-light": "#000000",
              "--shiki-dark": "#ffffff",
            },
          },
        ],
      ],
      fg: "#000000",
      bg: "#ffffff",
      themeName: "test",
      rootStyle: "",
    }));
    const { createEditorCodeHighlighter } = await importAdapterWithHighlighter(
      async () => ({
        loadLanguage: async () => undefined,
        codeToTokens,
      }),
    );

    const highlighter = await createEditorCodeHighlighter();
    const result = highlighter.codeToTokens("const answer = 42", {
      lang: "typescript",
      themes: { light: "github-light", dark: "github-dark" },
    });

    expect(codeToTokens).toHaveBeenCalledWith("const answer = 42", {
      lang: "typescript",
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    });
    expect(result.tokens[0][0].htmlStyle).toMatchObject({
      "--shiki-light": "#000000",
      "--shiki-dark": "#ffffff",
    });
    expect(result.tokens[0][0].htmlStyle).not.toHaveProperty("color");
    expect(result.fg).toBeUndefined();
    expect(result.bg).toBeUndefined();
    expect(result.rootStyle).toBe(false);
  });

  it("adjusts live editor variables to the neutral code surfaces", async () => {
    const codeToTokens = vi.fn(() => ({
      tokens: [
        [
          {
            content: "const",
            offset: 0,
            htmlStyle: {
              "--shiki-light": "#777777",
              "--shiki-dark": "#333333",
            },
          },
        ],
      ],
    }));
    const { createEditorCodeHighlighter } = await importAdapterWithHighlighter(
      async () => ({
        loadLanguage: async () => undefined,
        codeToTokens,
      }),
    );

    const highlighter = await createEditorCodeHighlighter();
    const result = highlighter.codeToTokens("const answer = 42", {
      lang: "typescript",
      themes: { light: "github-light", dark: "github-dark" },
    });
    const styles = result.tokens[0][0].htmlStyle ?? {};

    expect(contrast(styles["--shiki-light"], "#e2e2e2")).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(styles["--shiki-dark"], "#2a2a2a")).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("returns dual-theme TypeScript tokens", async () => {
    await expect(
      highlightCode("const answer = 42", "typescript"),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.arrayContaining([
          expect.objectContaining({
            content: "const",
            lightColor: expect.any(String),
            darkColor: expect.any(String),
          }),
        ]),
      ]),
    );
  });

  it("uses one multi-theme tokenization pass", async () => {
    let tokenizationCalls = 0;
    const codeToTokensBase = vi.fn(() => [
      [{ content: "legacy", color: "#000000" }],
    ]);
    const { highlightCode } = await importAdapterWithHighlighter(async () => ({
      loadLanguage: async () => undefined,
      codeToTokensBase,
      codeToTokensWithThemes: (_code, options) => {
        tokenizationCalls += 1;
        expect(options).toEqual({
          lang: "typescript",
          themes: {
            light: "github-light",
            dark: "github-dark",
          },
        });
        return [
          [
            {
              content: "const",
              variants: {
                light: { color: "#000000" },
                dark: { color: "#ffffff" },
              },
            },
          ],
        ];
      },
    }));

    await expect(
      highlightCode("const answer = 42", "typescript"),
    ).resolves.toEqual([
      [
        {
          content: "const",
          lightColor: "#000000",
          darkColor: "#ffffff",
        },
      ],
    ]);
    expect(tokenizationCalls).toBe(1);
    expect(codeToTokensBase).not.toHaveBeenCalled();
  });

  it("returns null for plain text and unsupported languages", async () => {
    await expect(highlightCode("raw", "text")).resolves.toBeNull();
    await expect(highlightCode("raw", "legacy-unknown")).resolves.toBeNull();
  });

  it("returns null when Shiki initialization rejects", async () => {
    const { highlightCode } = await importAdapterWithHighlighter(() =>
      Promise.reject(new Error("Shiki failed to initialize")),
    );

    await expect(
      highlightCode("const answer = 42", "typescript"),
    ).resolves.toBeNull();
  });

  it("returns null when Shiki tokenization rejects", async () => {
    const { highlightCode } = await importAdapterWithHighlighter(async () => ({
      loadLanguage: async () => undefined,
      codeToTokensWithThemes: () => {
        throw new Error("Shiki failed to tokenize");
      },
    }));

    await expect(
      highlightCode("const answer = 42", "typescript"),
    ).resolves.toBeNull();
  });
});
