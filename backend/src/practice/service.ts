import type { Pool } from "pg";

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const daysKept = 400;
const ownMark = "own:";
const tapMark = "tap:";
const sadhanaItems = ["navkarsi", "navkar", "samayik", "swadhyay", "chauvihar", "pratikraman"] as const;
const tapKinds = ["navkarsi", "porsi", "sadhPorsi", "purimaddh", "avaddh", "ekasana", "ayambil", "upvas", "chauvihar"] as const;
const wholeList = "all";
const ownLimit = 4;
const ownLength = 40;
const jaapMax = 100_000;

export type PracticeState = {
  sadhanaDays: Record<string, string[]>;
  sadhanaList: string[] | null;
  jaapDays: Record<string, number>;
  updatedAt: string;
};

export type PreferencesState = {
  preferences: Record<string, unknown>;
  language: "hi" | "en" | "hinglish" | null;
  theme: "system" | "light" | "dark" | null;
  updatedAt: string;
};

const isOwn = (item: string) => item.startsWith(ownMark) && item.length > ownMark.length && item.length <= ownMark.length + ownLength;
const isKnown = (item: string) => (sadhanaItems as readonly string[]).includes(item);
const tapItems = tapKinds.map((kind) => (isKnown(kind) ? kind : tapMark + kind));
const validItem = (item: unknown): item is string =>
  typeof item === "string" && (item === wholeList || isKnown(item) || isOwn(item) || tapItems.includes(item));

function cleanDays(input: unknown): Record<string, string[]> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  return Object.fromEntries(Object.entries(input as Record<string, unknown>)
    .filter(([day, items]) => dayPattern.test(day) && Array.isArray(items))
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, daysKept)
    .map(([day, items]) => [day, [...new Set((items as unknown[]).filter(validItem))]]));
}

function cleanList(input: unknown): string[] | null {
  if (input === null) return null;
  if (!Array.isArray(input)) return null;
  const list = [
    ...sadhanaItems.filter((item) => input.includes(item)),
    ...[...new Set(input.filter((item): item is string => typeof item === "string" && isOwn(item)))].slice(0, ownLimit),
  ];
  return list.length ? list : [...sadhanaItems];
}

function cleanJaap(input: unknown): Record<string, number> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  return Object.fromEntries(Object.entries(input as Record<string, unknown>)
    .filter(([day, count]) => dayPattern.test(day) && Number.isSafeInteger(count) && Number(count) > 0 && Number(count) <= jaapMax)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, daysKept)
    .map(([day, count]) => [day, Number(count)]));
}

const emptyPractice = (): PracticeState => ({
  sadhanaDays: {}, sadhanaList: null, jaapDays: {}, updatedAt: new Date(0).toISOString(),
});

export function createPractice(database: Pool) {
  return {
    async getPractice(accountId: string): Promise<PracticeState> {
      const { rows: [row] } = await database.query<{
        sadhana_days: unknown; sadhana_list: unknown; jaap_days: unknown; updated_at: Date;
      }>(`
        SELECT sadhana_days, sadhana_list, jaap_days, updated_at
        FROM account_practice WHERE account_id = $1
      `, [accountId]);
      if (!row) return emptyPractice();
      return {
        sadhanaDays: cleanDays(row.sadhana_days),
        sadhanaList: cleanList(row.sadhana_list),
        jaapDays: cleanJaap(row.jaap_days),
        updatedAt: row.updated_at.toISOString(),
      };
    },

    async savePractice(accountId: string, input: {
      sadhanaDays?: unknown; sadhanaList?: unknown; jaapDays?: unknown; updatedAt?: string;
    }): Promise<PracticeState> {
      const sadhanaDays = cleanDays(input.sadhanaDays);
      const sadhanaList = cleanList(input.sadhanaList === undefined ? null : input.sadhanaList);
      const jaapDays = cleanJaap(input.jaapDays);
      const clientTime = input.updatedAt && !Number.isNaN(Date.parse(input.updatedAt)) ? new Date(input.updatedAt) : new Date();
      const { rows: [row] } = await database.query<{
        sadhana_days: unknown; sadhana_list: unknown; jaap_days: unknown; updated_at: Date;
      }>(`
        INSERT INTO account_practice (account_id, sadhana_days, sadhana_list, jaap_days, updated_at)
        VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, GREATEST($5::timestamptz, now()))
        ON CONFLICT (account_id) DO UPDATE SET
          sadhana_days = EXCLUDED.sadhana_days,
          sadhana_list = EXCLUDED.sadhana_list,
          jaap_days = EXCLUDED.jaap_days,
          updated_at = GREATEST(EXCLUDED.updated_at, now())
        WHERE account_practice.updated_at <= EXCLUDED.updated_at
        RETURNING sadhana_days, sadhana_list, jaap_days, updated_at
      `, [accountId, JSON.stringify(sadhanaDays), sadhanaList === null ? null : JSON.stringify(sadhanaList), JSON.stringify(jaapDays), clientTime.toISOString()]);
      if (row) {
        return {
          sadhanaDays: cleanDays(row.sadhana_days),
          sadhanaList: cleanList(row.sadhana_list),
          jaapDays: cleanJaap(row.jaap_days),
          updatedAt: row.updated_at.toISOString(),
        };
      }
      return this.getPractice(accountId);
    },

    async getPreferences(accountId: string): Promise<PreferencesState> {
      const { rows: [row] } = await database.query<{
        preferences: unknown; language: PreferencesState["language"]; theme: PreferencesState["theme"]; updated_at: Date;
      }>(`
        SELECT preferences, language, theme, updated_at FROM account_preferences WHERE account_id = $1
      `, [accountId]);
      if (!row) {
        return { preferences: {}, language: null, theme: null, updatedAt: new Date(0).toISOString() };
      }
      return {
        preferences: row.preferences && typeof row.preferences === "object" && !Array.isArray(row.preferences)
          ? row.preferences as Record<string, unknown> : {},
        language: row.language, theme: row.theme, updatedAt: row.updated_at.toISOString(),
      };
    },

    async savePreferences(accountId: string, input: {
      preferences?: unknown; language?: unknown; theme?: unknown; updatedAt?: string;
    }): Promise<PreferencesState> {
      const preferences = input.preferences && typeof input.preferences === "object" && !Array.isArray(input.preferences)
        ? input.preferences as Record<string, unknown> : {};
      const language = input.language === "hi" || input.language === "en" || input.language === "hinglish" ? input.language : null;
      const theme = input.theme === "system" || input.theme === "light" || input.theme === "dark" ? input.theme : null;
      const clientTime = input.updatedAt && !Number.isNaN(Date.parse(input.updatedAt)) ? new Date(input.updatedAt) : new Date();
      const { rows: [row] } = await database.query<{
        preferences: unknown; language: PreferencesState["language"]; theme: PreferencesState["theme"]; updated_at: Date;
      }>(`
        INSERT INTO account_preferences (account_id, preferences, language, theme, updated_at)
        VALUES ($1, $2::jsonb, $3, $4, GREATEST($5::timestamptz, now()))
        ON CONFLICT (account_id) DO UPDATE SET
          preferences = EXCLUDED.preferences,
          language = EXCLUDED.language,
          theme = EXCLUDED.theme,
          updated_at = GREATEST(EXCLUDED.updated_at, now())
        WHERE account_preferences.updated_at <= EXCLUDED.updated_at
        RETURNING preferences, language, theme, updated_at
      `, [accountId, JSON.stringify(preferences), language, theme, clientTime.toISOString()]);
      if (row) {
        return {
          preferences: row.preferences && typeof row.preferences === "object" && !Array.isArray(row.preferences)
            ? row.preferences as Record<string, unknown> : {},
          language: row.language, theme: row.theme, updatedAt: row.updated_at.toISOString(),
        };
      }
      return this.getPreferences(accountId);
    },
  };
}

export type Practice = ReturnType<typeof createPractice>;
