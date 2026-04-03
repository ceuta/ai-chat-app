"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function recordToRows(
  r: Record<string, string>,
): { key: string; value: string }[] {
  const entries = Object.entries(r);
  return entries.length > 0
    ? entries.map(([key, value]) => ({ key, value }))
    : [{ key: "", value: "" }];
}

function rowsToRecord(rows: { key: string; value: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const k = row.key.trim();
    if (k) out[k] = row.value;
  }
  return out;
}

export interface McpKeyValueEditorProps {
  /** Prefix for stable input ids (e.g. `mcp-hdr`) */
  idPrefix: string;
  /** Section label */
  label: string;
  /** Initial key-value pairs; remount this component when you need a full reset */
  initialRecord: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}

export function McpKeyValueEditor({
  idPrefix,
  label,
  initialRecord,
  onChange,
}: McpKeyValueEditorProps) {
  const [rows, setRows] = useState(() => recordToRows(initialRecord));

  const commit = (next: { key: string; value: string }[]) => {
    setRows(next);
    onChange(rowsToRecord(next));
  };

  return (
    <div className="flex flex-col gap-2">
      <Label className="text-foreground">{label}</Label>
      <ul className="flex flex-col gap-2" aria-label={label}>
        {rows.map((row, index) => {
          const rowId = `${idPrefix}-${index}`;
          return (
            <li key={rowId} className="flex flex-wrap items-end gap-2">
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  id={`${rowId}-key`}
                  placeholder="이름"
                  value={row.key}
                  onChange={(e) => {
                    const next = rows.map((r, i) =>
                      i === index ? { ...r, key: e.target.value } : r,
                    );
                    commit(next);
                  }}
                  autoComplete="off"
                  aria-label={`${label} 키 ${index + 1}`}
                />
                <Input
                  id={`${rowId}-val`}
                  placeholder="값"
                  value={row.value}
                  onChange={(e) => {
                    const next = rows.map((r, i) =>
                      i === index ? { ...r, value: e.target.value } : r,
                    );
                    commit(next);
                  }}
                  autoComplete="off"
                  aria-label={`${label} 값 ${index + 1}`}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="shrink-0"
                onClick={() => {
                  const next = rows.filter((_, i) => i !== index);
                  commit(next.length > 0 ? next : [{ key: "", value: "" }]);
                }}
                aria-label={`${label} 행 ${index + 1} 삭제`}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          );
        })}
      </ul>
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="gap-1"
          onClick={() => commit([...rows, { key: "", value: "" }])}
          aria-label={`${label} 행 추가`}
        >
          <Plus className="size-4" />
          행 추가
        </Button>
      </div>
    </div>
  );
}
