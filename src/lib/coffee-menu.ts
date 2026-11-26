import { CoffeeType } from '@/types/domain';

export interface CoffeeMenuItem {
  id: CoffeeType;
  label: string;
  priceInr: number;
  emoji: string;
  tagline: string;
}

export const COFFEE_MENU: Record<CoffeeType, CoffeeMenuItem> = {
  espresso: {
    id: 'espresso',
    label: 'Midnight Espresso',
    priceInr: 20,
    emoji: '☕',
    tagline: 'Quick 1-shot bug squash',
  },
  filter_coffee: {
    id: 'filter_coffee',
    label: 'Filter Coffee',
    priceInr: 35,
    emoji: '🫖',
    tagline: 'Classic campus tumbler',
  },
  cold_brew: {
    id: 'cold_brew',
    label: 'Iced Cold Brew',
    priceInr: 59,
    emoji: '🧊',
    tagline: 'Chilled server-deploy energy',
  },
  midnight_fuel: {
    id: 'midnight_fuel',
    label: '3 AM Coding Fuel',
    priceInr: 99,
    emoji: '⚡',
    tagline: 'Double shot + extra foam',
  },
};

export const COFFEE_MENU_LIST: CoffeeMenuItem[] = [
  COFFEE_MENU.espresso,
  COFFEE_MENU.filter_coffee,
  COFFEE_MENU.cold_brew,
  COFFEE_MENU.midnight_fuel,
];

export function getCaffeineStage(totalCups: number): {
  title: string;
  nextMilestone: number;
  progressPct: number;
} {
  const milestones = [5, 15, 30, 50, 100, 250];
  const nextMilestone = milestones.find((m) => totalCups < m) ?? Math.ceil((totalCups + 50) / 100) * 100;
  const prevMilestone = [...milestones].reverse().find((m) => totalCups >= m) ?? 0;
  const span = Math.max(1, nextMilestone - prevMilestone);
  const progressPct = Math.min(100, Math.round(((totalCups - prevMilestone) / span) * 100));

  if (totalCups === 0) return { title: 'Waiting for First Sip', nextMilestone, progressPct };
  if (totalCups < 5) return { title: 'Waking Up', nextMilestone, progressPct };
  if (totalCups < 15) return { title: 'In The Zone', nextMilestone, progressPct };
  if (totalCups < 30) return { title: '10x Shipping Mode', nextMilestone, progressPct };
  if (totalCups < 50) return { title: 'Midnight Architect', nextMilestone, progressPct };
  return { title: 'Campus Caffeine Legend', nextMilestone, progressPct };
}

export function getBaristaRank(score: number): {
  title: string;
  unlockedCups: number;
} {
  if (score >= 200) return { title: 'Grandmaster Roaster', unlockedCups: 3 };
  if (score >= 120) return { title: 'Turbo Barista', unlockedCups: 2 };
  if (score >= 40) return { title: 'Midnight Brewer', unlockedCups: 1 };
  return { title: 'Apprentice Pourer', unlockedCups: 1 };
}

