"use client";

import { useEffect, useState } from "react";
import { sessionFetch } from "../api-url";

export type Profile = {
  displayName: string; about: string; birthDate: string | null; state: string | null; city: string | null;
  contactEmail: string | null; contactPhone: string | null; avatar: string | null; photo: string | null;
  email: string | null; phone: string | null; memberSince: string; otherSessions: number; quizzesFinished: number;
};
type ProfileItem = "photo" | "name" | "about" | "birthDate" | "place" | "contact";
export type Face = { photo: string | null; avatar: string | null; loading?: boolean };

export function missingItems(profile: Profile): ProfileItem[] {
  const filled: Record<ProfileItem, unknown> = {
    photo: profile.photo ?? profile.avatar, name: profile.displayName, about: profile.about, birthDate: profile.birthDate, place: profile.city,
    contact: (profile.email ?? profile.contactEmail) && (profile.phone ?? profile.contactPhone),
  };
  return (Object.keys(filled) as ProfileItem[]).filter((item) => !filled[item]);
}
export const profileItemCount = 6;

export function useProfile(accountId: string | undefined) {
  const [loaded, setLoaded] = useState<{ accountId: string; profile: Profile } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picture, setPicture] = useState<{ version: string; url: string | null } | null>(null);
  const profile = loaded && loaded.accountId === accountId ? loaded.profile : null;
  const version = profile?.photo ?? null;

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch("/profile", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load the profile");
        const next = await response.json() as Profile;
        if (controller.signal.aborted) return;
        setLoaded({ accountId, profile: next });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [accountId, attempt]);

  // The photo needs the session cookie, so it is fetched like any other private data instead of through a plain image link.
  useEffect(() => {
    if (!version) return;
    const controller = new AbortController();
    let url: string | null = null;
    void (async () => {
      try {
        const response = await sessionFetch("/profile/photo", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load the photo");
        const content = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(content);
        setPicture({ version, url });
      } catch {
        // The avatar takes its place when the photo cannot be loaded.
        if (!controller.signal.aborted) setPicture({ version, url: null });
      }
    })();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [version]);

  const face: Face = { photo: version && picture?.version === version ? picture.url : null, avatar: profile?.avatar ?? null, loading: profile ? Boolean(version) && picture?.version !== version : !failed };
  return {
    profile, failed, face,
    reload: () => setAttempt((value) => value + 1),
    update: (next: Profile) => { if (accountId) setLoaded({ accountId, profile: next }); },
  };
}
