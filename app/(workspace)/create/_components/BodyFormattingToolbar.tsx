"use client";

import type { BlockNoteEditor } from "@blocknote/core";
import {
  blockTypeSelectItems,
  FormattingToolbar,
  getFormattingToolbarItems,
  useBlockNoteEditor,
} from "@blocknote/react";
import type { BlockTypeSelectItem } from "@blocknote/react";
import { HEADING_LEVELS } from "@/lib/heading";

/**
 * The native selector checks prop types, but not allowed level values. Its
 * default heading entries also carry a toggle prop our schema excludes.
 */
export function getBodyBlockTypeSelectItems(
  editor: BlockNoteEditor,
): BlockTypeSelectItem[] {
  return blockTypeSelectItems(editor).flatMap((item) => {
    if (item.type !== "heading") return [item];
    const level = item.props?.level;
    if (
      item.props?.isToggleable ||
      !HEADING_LEVELS.some((allowed) => allowed === level)
    )
      return [];
    return [{ ...item, props: { level: level as number } }];
  });
}

const styleKeys = new Set([
  "boldStyleButton",
  "italicStyleButton",
  "underlineStyleButton",
  "strikeStyleButton",
]);
const alignmentKeys = new Set([
  "textAlignLeftButton",
  "textAlignCenterButton",
  "textAlignRightButton",
]);
const actionKeys = new Set([
  "colorStyleButton",
  "nestBlockButton",
  "unnestBlockButton",
  "createLinkButton",
  "addCommentButton",
  "addTiptapCommentButton",
]);

export function BodyFormattingToolbarGroups({
  excludeKeys = [],
}: {
  excludeKeys?: string[];
} = {}) {
  const editor = useBlockNoteEditor();
  const excluded = new Set(excludeKeys);
  const items = getBodyBlockTypeSelectItems(editor);
  const controls = getFormattingToolbarItems(items).filter(
    (control) => !excluded.has(String(control.key)),
  );
  const groups = [
    {
      label: "Block type and file actions",
      controls: controls.filter(
        (control) =>
          !styleKeys.has(String(control.key)) &&
          !alignmentKeys.has(String(control.key)) &&
          !actionKeys.has(String(control.key)),
      ),
    },
    {
      label: "Text styles",
      controls: controls.filter((control) =>
        styleKeys.has(String(control.key)),
      ),
    },
    {
      label: "Alignment",
      controls: controls.filter((control) =>
        alignmentKeys.has(String(control.key)),
      ),
    },
    {
      label: "More formatting",
      controls: controls.filter((control) =>
        actionKeys.has(String(control.key)),
      ),
    },
  ];

  return groups.map((group) => (
    <div
      key={group.label}
      role="group"
      aria-label={group.label}
      data-density-toolbar-group
      className="flex flex-wrap items-center gap-1"
    >
      {group.controls.map((control) =>
        control.key === "blockTypeSelect" ? (
          <label key={control.key} className="contents">
            <span className="sr-only">Block type</span>
            {control}
          </label>
        ) : (
          control
        ),
      )}
    </div>
  ));
}

export function BodyFormattingToolbar() {
  const editor = useBlockNoteEditor();
  const items = getBodyBlockTypeSelectItems(editor);

  return (
    <FormattingToolbar blockTypeSelectItems={items}>
      <BodyFormattingToolbarGroups />
    </FormattingToolbar>
  );
}
