const day = 86_400_000;
const noon2000 = Date.UTC(2000, 0, 1, 12);
const sin = (degrees: number) => Math.sin(degrees * Math.PI / 180);
const cos = (degrees: number) => Math.cos(degrees * Math.PI / 180);

const pachkhanNames = ["sunrise", "navkarsi", "porsi", "sadhPorsi", "purimaddh", "avaddh", "sunset"] as const;
type PachkhanName = typeof pachkhanNames[number];

// The standard sunrise equation. It is right to about two minutes, and gives null where the sun does not rise or set that day.
export function sunTimes(year: number, month: number, date: number, latitude: number, longitude: number) {
  const mean = Math.round((Date.UTC(year, month - 1, date, 12) - noon2000) / day) - longitude / 360;
  const anomaly = (357.5291 + 0.98560028 * mean) % 360;
  const centre = 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly) + 0.0003 * sin(3 * anomaly);
  const along = (anomaly + centre + 282.9372) % 360;
  const transit = mean + 0.0053 * sin(anomaly) - 0.0069 * sin(2 * along);
  const tilt = sin(along) * sin(23.4397);
  const angle = (sin(-0.833) - sin(latitude) * tilt) / (cos(latitude) * Math.sqrt(1 - tilt ** 2));
  if (Math.abs(angle) > 1) return null;
  const half = Math.acos(angle) / (2 * Math.PI);
  return { sunrise: noon2000 + (transit - half) * day, sunset: noon2000 + (transit + half) * day };
}

// A prahar is a quarter of the daylight. Navkarsi is 48 minutes after sunrise.
export function pachkhanTimes(sunrise: number, sunset: number): { name: PachkhanName; at: number }[] {
  const prahar = (sunset - sunrise) / 4;
  const at = [sunrise, sunrise + 48 * 60_000, sunrise + prahar, sunrise + prahar * 1.5, sunrise + prahar * 2, sunrise + prahar * 3, sunset];
  return pachkhanNames.map((name, index) => ({ name, at: at[index] }));
}
