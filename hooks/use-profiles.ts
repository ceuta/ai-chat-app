"use client";

import { useMemo } from "react";

import type { AvatarProfile } from "@/lib/types";
import { useLocalStorage } from "./use-local-storage";

const DEFAULT_USER: AvatarProfile = { name: "나", avatarUrl: "" };
const DEFAULT_AI: AvatarProfile = { name: "AI", avatarUrl: "" };

const KEY_USER = "profile-user";
const KEY_AI = "profile-ai";

export function useProfiles() {
  const [user, setUser] = useLocalStorage<AvatarProfile>(KEY_USER, DEFAULT_USER);
  const [ai, setAi] = useLocalStorage<AvatarProfile>(KEY_AI, DEFAULT_AI);

  return useMemo(
    () => ({
      user,
      ai,
      setUser,
      setAi,
    }),
    [user, ai, setUser, setAi],
  );
}
