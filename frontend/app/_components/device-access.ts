// Every permission the app asks for goes through this file, so an Android wrapper has one place to connect to.
// Photos need no permission here: the phone's own camera or gallery opens and hands over one picture.
export const permissionNames = ["location", "microphone", "notifications"] as const;
export type PermissionKind = typeof permissionNames[number];
export type Access = "allowed" | "ask" | "blocked" | "insecure" | "missing";
export type PlaceProblem = "blocked" | "insecure" | "missing" | "unavailable" | "slow";

const queries = { location: "geolocation", microphone: "microphone", notifications: "notifications" } as const;

function exists(kind: PermissionKind) {
  if (kind === "location") return "geolocation" in navigator;
  if (kind === "microphone") return Boolean(navigator.mediaDevices?.getUserMedia);
  return "Notification" in window;
}

export async function readAccess(kind: PermissionKind): Promise<Access> {
  // Phones refuse all of these on a page that was not opened over HTTPS.
  if (!window.isSecureContext) return "insecure";
  if (!exists(kind)) return "missing";
  const state = kind === "notifications" ? Notification.permission
    : await navigator.permissions?.query({ name: queries[kind] as PermissionName }).then((status) => status.state).catch(() => "prompt" as const);
  // The switch can be on while nothing is plugged in. An empty list means that the browser keeps it secret.
  if (kind === "microphone" && state !== "denied") {
    const devices = await navigator.mediaDevices.enumerateDevices?.().catch(() => []) ?? [];
    if (devices.length && !devices.some((device) => device.kind === "audioinput")) return "missing";
  }
  return state === "granted" ? "allowed" : state === "denied" ? "blocked" : "ask";
}

function locate(options: PositionOptions) {
  return new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}

// Asks for the rough place first. Phones without a network position answer only when the GPS is used, so that is the second try.
export async function findPlace(): Promise<{ latitude: number; longitude: number } | PlaceProblem> {
  if (!window.isSecureContext) return "insecure";
  if (!("geolocation" in navigator)) return "missing";
  let problem: PlaceProblem = "unavailable";
  for (const options of [{ timeout: 10_000, maximumAge: 3_600_000 }, { timeout: 25_000, maximumAge: 3_600_000, enableHighAccuracy: true }]) {
    try {
      const { coords } = await locate(options);
      return { latitude: coords.latitude, longitude: coords.longitude };
    } catch (error) {
      const code = (error as GeolocationPositionError).code;
      if (code === 1) return "blocked";
      problem = code === 3 ? "slow" : "unavailable";
    }
  }
  return problem;
}

// Must run inside a tap, because phones show the question only then.
export async function askAccess(kind: PermissionKind) {
  if (kind === "location") await findPlace();
  else if (kind === "notifications") await Promise.resolve().then(() => Notification.requestPermission()).catch(() => undefined);
  else {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    stream?.getTracks().forEach((track) => track.stop());
  }
  return readAccess(kind);
}

// Whether books and settings are kept for good. The browser decides this by itself, so there is nothing to ask the person.
export async function readStorage(): Promise<"safe" | "maybe" | "none"> {
  if (!window.isSecureContext || !("indexedDB" in window)) return "none";
  return await navigator.storage?.persisted?.().catch(() => false) ? "safe" : "maybe";
}

// Tells when a permission may have changed: in the browser's own menu, or in the phone's settings before coming back.
export function watchAccess(kind: PermissionKind, changed: () => void) {
  let status: PermissionStatus | undefined;
  let stopped = false;
  navigator.permissions?.query({ name: queries[kind] as PermissionName }).then((found) => {
    if (stopped) return;
    status = found;
    found.addEventListener("change", changed);
  }).catch(() => undefined);
  const back = () => { if (document.visibilityState === "visible") changed(); };
  document.addEventListener("visibilitychange", back);
  return () => {
    stopped = true;
    status?.removeEventListener("change", changed);
    document.removeEventListener("visibilitychange", back);
  };
}

// Each kind of device keeps these switches in a different place.
type Device = "android" | "androidApp" | "iphone" | "computer";
export function thisDevice(): Device {
  const { userAgent, maxTouchPoints, platform } = navigator;
  // A recent iPad says that it is a Mac.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Mac/.test(platform) && maxTouchPoints > 1)) return "iphone";
  if (!/Android/.test(userAgent)) return "computer";
  return window.matchMedia("(display-mode: standalone)").matches ? "androidApp" : "android";
}
