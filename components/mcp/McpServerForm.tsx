"use client";

import { useId, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  McpServerConfig,
  McpTransportType,
  NewMcpServer,
} from "@/lib/types";

import { McpKeyValueEditor } from "@/components/mcp/McpKeyValueEditor";

export interface McpServerFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: McpServerConfig | null;
  /** Bump when opening the dialog so create mode always gets a fresh form. */
  formInstanceKey: number;
  onCreate: (data: NewMcpServer) => void;
  onUpdate: (server: McpServerConfig) => void;
}

type FormState = {
  name: string;
  enabled: boolean;
  transport: McpTransportType;
  url: string;
  headers: Record<string, string>;
  command: string;
  argsText: string;
  env: Record<string, string>;
};

function getInitialFormState(editing: McpServerConfig | null): FormState {
  if (!editing) {
    return {
      name: "",
      enabled: true,
      transport: "streamable-http",
      url: "",
      headers: {},
      command: "",
      argsText: "",
      env: {},
    };
  }
  if (editing.transport === "streamable-http") {
    return {
      name: editing.name,
      enabled: editing.enabled,
      transport: "streamable-http",
      url: editing.url,
      headers: { ...(editing.headers ?? {}) },
      command: "",
      argsText: "",
      env: {},
    };
  }
  return {
    name: editing.name,
    enabled: editing.enabled,
    transport: "stdio",
    url: "",
    headers: {},
    command: editing.command,
    argsText: editing.args.join("\n"),
    env: { ...(editing.env ?? {}) },
  };
}

function McpServerFormInner({
  editing,
  formId,
  nameId,
  onCreate,
  onUpdate,
  onClose,
}: {
  editing: McpServerConfig | null;
  formId: string;
  nameId: string;
  onCreate: (data: NewMcpServer) => void;
  onUpdate: (server: McpServerConfig) => void;
  onClose: () => void;
}) {
  const initial = getInitialFormState(editing);
  const [name, setName] = useState(initial.name);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [transport, setTransport] = useState<McpTransportType>(
    initial.transport,
  );
  const [url, setUrl] = useState(initial.url);
  const [headers, setHeaders] = useState(initial.headers);
  const [command, setCommand] = useState(initial.command);
  const [argsText, setArgsText] = useState(initial.argsText);
  const [env, setEnv] = useState(initial.env);
  const [formError, setFormError] = useState<string | null>(null);

  const handleTransportChange = (value: string | null) => {
    if (value !== "streamable-http" && value !== "stdio") return;
    setTransport(value);
    if (value === "streamable-http") {
      setUrl("");
      setHeaders({});
    } else {
      setCommand("");
      setArgsText("");
      setEnv({});
    }
  };

  const handleSave = () => {
    const n = name.trim();
    if (!n) {
      setFormError("이름을 입력하세요.");
      return;
    }

    if (transport === "streamable-http") {
      const u = url.trim();
      if (!u) {
        setFormError("URL을 입력하세요.");
        return;
      }
      try {
        const parsed = new URL(u);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setFormError("http 또는 https URL만 사용할 수 있습니다.");
          return;
        }
      } catch {
        setFormError("올바른 URL 형식이 아닙니다.");
        return;
      }

      const base = {
        name: n,
        enabled,
        transport: "streamable-http" as const,
        url: u,
        headers,
      };

      if (editing) {
        onUpdate({
          ...base,
          id: editing.id,
          createdAt: editing.createdAt,
        });
      } else {
        onCreate(base);
      }
    } else {
      const cmd = command.trim();
      if (!cmd) {
        setFormError("실행 파일(명령)을 입력하세요.");
        return;
      }
      const args = argsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const base = {
        name: n,
        enabled,
        transport: "stdio" as const,
        command: cmd,
        args,
        env,
      };

      if (editing) {
        onUpdate({
          ...base,
          id: editing.id,
          createdAt: editing.createdAt,
        });
      } else {
        onCreate(base);
      }
    }

    setFormError(null);
    onClose();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? "서버 수정" : "서버 추가"}</DialogTitle>
        <DialogDescription>
          설정은 이 브라우저에 저장됩니다. 연결은 MCP 설정 페이지에서
          시도할 수 있습니다. 헤더·환경 변수에 비밀번호를 넣지 마세요.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor={nameId}>이름</Label>
          <Input
            id={nameId}
            value={name}
            onChange={(e) => {
              setFormError(null);
              setName(e.target.value);
            }}
            placeholder="예: 로컬 도구"
            autoComplete="off"
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-3 py-2">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={`${formId}-enabled`} className="text-foreground">
              사용
            </Label>
            <p className="text-muted-foreground text-xs">
              끄면 목록에서 비활성으로 표시됩니다.
            </p>
          </div>
          <Switch
            id={`${formId}-enabled`}
            checked={enabled}
            onCheckedChange={(v) => setEnabled(Boolean(v))}
            aria-label="서버 사용 여부"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${formId}-transport`}>전송 방식</Label>
          <Select value={transport} onValueChange={handleTransportChange}>
            <SelectTrigger
              id={`${formId}-transport`}
              className="w-full min-w-0"
              size="default"
              aria-label="전송 방식"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="streamable-http">Streamable HTTP</SelectItem>
              <SelectItem value="stdio">stdio</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {transport === "streamable-http" ? (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${formId}-url`}>URL</Label>
              <Input
                id={`${formId}-url`}
                value={url}
                onChange={(e) => {
                  setFormError(null);
                  setUrl(e.target.value);
                }}
                placeholder="https://example.com/mcp"
                autoComplete="url"
                inputMode="url"
              />
            </div>
            <McpKeyValueEditor
              key={`${editing?.id ?? "new"}-http-hdr`}
              idPrefix={`${formId}-hdr`}
              label="HTTP 헤더 (선택)"
              initialRecord={headers}
              onChange={(next) => {
                setFormError(null);
                setHeaders(next);
              }}
            />
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${formId}-cmd`}>명령</Label>
              <Input
                id={`${formId}-cmd`}
                value={command}
                onChange={(e) => {
                  setFormError(null);
                  setCommand(e.target.value);
                }}
                placeholder="예: npx"
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${formId}-args`}>인자 (줄마다 하나)</Label>
              <Textarea
                id={`${formId}-args`}
                value={argsText}
                onChange={(e) => {
                  setFormError(null);
                  setArgsText(e.target.value);
                }}
                placeholder={
                  "예:\n@modelcontextprotocol/server-filesystem\n/path/to/dir"
                }
                className="min-h-[88px] font-mono text-xs"
                aria-label="stdio 인자"
              />
            </div>
            <McpKeyValueEditor
              key={`${editing?.id ?? "new"}-stdio-env`}
              idPrefix={`${formId}-env`}
              label="환경 변수 (선택)"
              initialRecord={env}
              onChange={(next) => {
                setFormError(null);
                setEnv(next);
              }}
            />
          </>
        )}

        {formError && (
          <p role="alert" className="text-destructive text-sm">
            {formError}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse justify-end gap-2 pt-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onClose}>
          취소
        </Button>
        <Button type="button" onClick={handleSave}>
          저장
        </Button>
      </div>
    </>
  );
}

export function McpServerForm({
  open,
  onOpenChange,
  editing,
  formInstanceKey,
  onCreate,
  onUpdate,
}: McpServerFormProps) {
  const formId = useId();
  const nameId = `${formId}-name`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
        showCloseButton
      >
        {open && (
          <McpServerFormInner
            key={`${editing?.id ?? "new"}-${formInstanceKey}`}
            editing={editing}
            formId={formId}
            nameId={nameId}
            onCreate={onCreate}
            onUpdate={onUpdate}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
