import { BlockNoteEditor } from "@blocknote/core";
import { describe, expect, it } from "vitest";
import { parsePostBody } from "@/lib/post-content";
import {
  editorSchema,
  getInitialEditorContent,
  serializeEditorDocument,
} from "./PostBodyEditor";

describe("persisted BlockNote compatibility", () => {
  it("round trips prior structured content through the installed editor", () => {
    const prior = {
      format: "blocknote@1",
      blocks: [
        {
          type: "paragraph",
          props: { textColor: "blue", backgroundColor: "yellow" },
          content: [
            {
              type: "text",
              text: "First\nSecond",
              styles: {
                bold: true,
                textColor: "red",
                backgroundColor: "yellow",
              },
            },
          ],
          children: [
            {
              type: "bulletListItem",
              props: {},
              content: [{ type: "text", text: "Nested", styles: {} }],
              children: [],
            },
          ],
        },
        {
          type: "image",
          props: {
            url: "storage-image",
            name: "image.png",
            caption: "Caption",
          },
          children: [],
        },
        {
          type: "codeBlock",
          props: { language: "javascript" },
          content: "const x = 1;\nconsole.log(x);",
          children: [],
        },
      ],
    };
    const parsed = parsePostBody(JSON.stringify(prior));
    expect(parsed.kind).toBe("structured");
    if (parsed.kind !== "structured") return;
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: getInitialEditorContent(parsed.document) as never,
    });
    const saved = serializeEditorDocument(editor.document);
    expect(parsePostBody(JSON.stringify(saved))).toEqual(parsed);
  });
});
