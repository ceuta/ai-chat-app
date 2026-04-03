"use client";

import { useCallback, useId, useState } from "react";
import { Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AvatarProfile } from "@/lib/types";
import { fileToJpegDataUrlUnderSize } from "@/lib/resize-image";

interface ProfileSettingsProps {
  user: AvatarProfile;
  ai: AvatarProfile;
  onSaveUser: (p: AvatarProfile) => void;
  onSaveAi: (p: AvatarProfile) => void;
}

export function ProfileSettings({
  user,
  ai,
  onSaveUser,
  onSaveAi,
}: ProfileSettingsProps) {
  const [open, setOpen] = useState(false);
  const [userDraft, setUserDraft] = useState(user);
  const [aiDraft, setAiDraft] = useState(ai);
  const [busy, setBusy] = useState(false);
  const userFileId = useId();
  const aiFileId = useId();

  const syncFromProps = useCallback(() => {
    setUserDraft(user);
    setAiDraft(ai);
  }, [user, ai]);

  const handleOpenChange = (next: boolean) => {
    if (next) syncFromProps();
    setOpen(next);
  };

  const handleUserFile = async (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const avatarUrl = await fileToJpegDataUrlUnderSize(file);
      setUserDraft((p) => ({ ...p, avatarUrl }));
    } finally {
      setBusy(false);
    }
  };

  const handleAiFile = async (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const avatarUrl = await fileToJpegDataUrlUnderSize(file);
      setAiDraft((p) => ({ ...p, avatarUrl }));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = () => {
    const uName = userDraft.name.trim() || "나";
    const aName = aiDraft.name.trim() || "AI";
    onSaveUser({ ...userDraft, name: uName });
    onSaveAi({ ...aiDraft, name: aName });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="프로필 설정"
          >
            <Settings className="size-4" />
          </Button>
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>프로필</DialogTitle>
          <DialogDescription>
            표시 이름과 아바타는 이 브라우저에만 저장됩니다.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3" aria-labelledby="user-profile-heading">
            <h3 id="user-profile-heading" className="font-medium">
              사용자
            </h3>
            <div className="flex flex-col gap-2">
              <Label htmlFor="user-name">이름</Label>
              <Input
                id="user-name"
                value={userDraft.name}
                onChange={(e) =>
                  setUserDraft((p) => ({ ...p, name: e.target.value }))
                }
                autoComplete="nickname"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={userFileId}>아바타</Label>
              <input
                id={userFileId}
                type="file"
                accept="image/*"
                className="text-muted-foreground text-xs file:mr-2"
                disabled={busy}
                onChange={(e) => void handleUserFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="ai-profile-heading">
            <h3 id="ai-profile-heading" className="font-medium">
              AI
            </h3>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ai-name">이름</Label>
              <Input
                id="ai-name"
                value={aiDraft.name}
                onChange={(e) =>
                  setAiDraft((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="예: 지니"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={aiFileId}>아바타</Label>
              <input
                id={aiFileId}
                type="file"
                accept="image/*"
                className="text-muted-foreground text-xs file:mr-2"
                disabled={busy}
                onChange={(e) => void handleAiFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </section>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            취소
          </Button>
          <Button type="button" onClick={handleSave} disabled={busy}>
            저장
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
