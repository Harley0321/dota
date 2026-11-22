export type AchievementId =
  | 'first_blood'
  | 'centurion_slayer'
  | 'kills_over_1000'
  | 'wave_5_reached'
  | 'wave_10_victory'
  | 'wave_20_reached'
  | 'full_squad'
  | 'master_smith'
  | 'golden_vault';

export type AchievementCategory = 'combat' | 'waves' | 'tactics';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  unitLabel: string;
  getValue: (progress: CareerProgress) => number;
}

export interface CareerProgress {
  lifetimeKills: number;
  highestWave: number;
  totalVictories: number;
  lifetimeGoldEarned: number;
  maxTowersAtOnce: number;
  hasAscendedHero: boolean;
}

export type UnlockedAchievementMap = Partial<Record<AchievementId, number>>;

export interface PersistedAchievementState {
  progress: CareerProgress;
  unlocked: UnlockedAchievementMap;
}

export const ACHIEVEMENTS_STORAGE_KEY = 'dota_defense_td_achievements_v1';

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Slay your first Dire creep along the Radiant lane.',
    category: 'combat',
    target: 1,
    unitLabel: 'kills',
    getValue: (p) => p.lifetimeKills,
  },
  {
    id: 'centurion_slayer',
    title: 'Centurion Slayer',
    description: 'Eliminate 100 Dire creeps across battles.',
    category: 'combat',
    target: 100,
    unitLabel: 'kills',
    getValue: (p) => p.lifetimeKills,
  },
  {
    id: 'kills_over_1000',
    title: 'Kills Over 1000',
    description: 'Slay more than 1,000 Dire invaders in defense of the Ancient.',
    category: 'combat',
    target: 1000,
    unitLabel: 'kills',
    getValue: (p) => p.lifetimeKills,
  },
  {
    id: 'wave_5_reached',
    title: "Roshan's Gauntlet",
    description: 'Reach Wave 5 and confront Roshan for the first time.',
    category: 'waves',
    target: 5,
    unitLabel: 'wave',
    getValue: (p) => p.highestWave,
  },
  {
    id: 'wave_10_victory',
    title: 'Citadel Victor',
    description: 'Conquer Wave 10 and achieve Radiant Victory.',
    category: 'waves',
    target: 1,
    unitLabel: 'wins',
    getValue: (p) => p.totalVictories,
  },
  {
    id: 'wave_20_reached',
    title: 'Wave 20 Reached',
    description: 'Endure into Endless Defense and reach Wave 20.',
    category: 'waves',
    target: 20,
    unitLabel: 'wave',
    getValue: (p) => p.highestWave,
  },
  {
    id: 'full_squad',
    title: 'Radiant Vanguard',
    description: 'Command 4 or more allied heroes simultaneously.',
    category: 'tactics',
    target: 4,
    unitLabel: 'heroes',
    getValue: (p) => p.maxTowersAtOnce,
  },
  {
    id: 'master_smith',
    title: 'Grand Ascendant',
    description: 'Ascend a hero to Level 3 or equip 2 forged artifacts.',
    category: 'tactics',
    target: 1,
    unitLabel: 'ascended',
    getValue: (p) => (p.hasAscendedHero ? 1 : 0),
  },
  {
    id: 'golden_vault',
    title: 'Midas Treasury',
    description: 'Earn 1,000 cumulative gold from bounties and clear bonuses.',
    category: 'tactics',
    target: 1000,
    unitLabel: 'gold',
    getValue: (p) => p.lifetimeGoldEarned,
  },
];

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementDef> =
  ACHIEVEMENT_CATALOG.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<AchievementId, AchievementDef>,
  );

export function createInitialCareerProgress(): CareerProgress {
  return {
    lifetimeKills: 0,
    highestWave: 0,
    totalVictories: 0,
    lifetimeGoldEarned: 0,
    maxTowersAtOnce: 0,
    hasAscendedHero: false,
  };
}

export function evaluateAchievements(
  progress: CareerProgress,
  unlocked: UnlockedAchievementMap,
): AchievementId[] {
  const newlyUnlocked: AchievementId[] = [];
  for (const def of ACHIEVEMENT_CATALOG) {
    if (unlocked[def.id] !== undefined) continue;
    if (def.getValue(progress) >= def.target) {
      newlyUnlocked.push(def.id);
    }
  }
  return newlyUnlocked;
}

export function formatAchievementProgress(
  def: AchievementDef,
  progress: CareerProgress,
  unlockedAt?: number,
): { current: number; target: number; pct: number; unlocked: boolean } {
  const raw = Math.max(0, def.getValue(progress));
  const unlocked = unlockedAt !== undefined || raw >= def.target;
  const current = unlocked ? def.target : Math.min(def.target, raw);
  const pct = Math.min(100, Math.round((current / Math.max(1, def.target)) * 100));
  return { current, target: def.target, pct, unlocked };
}

export function loadPersistedAchievements(): PersistedAchievementState {
  const fallback: PersistedAchievementState = {
    progress: createInitialCareerProgress(),
    unlocked: {},
  };
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedAchievementState>;
    const p = parsed.progress;
    const u = parsed.unlocked;

    const safeProgress: CareerProgress = {
      lifetimeKills: Number.isFinite(p?.lifetimeKills) ? Math.max(0, Number(p!.lifetimeKills)) : 0,
      highestWave: Number.isFinite(p?.highestWave) ? Math.max(0, Number(p!.highestWave)) : 0,
      totalVictories: Number.isFinite(p?.totalVictories) ? Math.max(0, Number(p!.totalVictories)) : 0,
      lifetimeGoldEarned: Number.isFinite(p?.lifetimeGoldEarned)
        ? Math.max(0, Number(p!.lifetimeGoldEarned))
        : 0,
      maxTowersAtOnce: Number.isFinite(p?.maxTowersAtOnce)
        ? Math.max(0, Number(p!.maxTowersAtOnce))
        : 0,
      hasAscendedHero: Boolean(p?.hasAscendedHero),
    };

    const safeUnlocked: UnlockedAchievementMap = {};
    if (u && typeof u === 'object') {
      for (const def of ACHIEVEMENT_CATALOG) {
        const ts = (u as Record<string, unknown>)[def.id];
        if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
          safeUnlocked[def.id] = ts;
        }
      }
    }

    return { progress: safeProgress, unlocked: safeUnlocked };
  } catch {
    return fallback;
  }
}

export function savePersistedAchievements(state: PersistedAchievementState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
