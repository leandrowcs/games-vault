import { Compass, Flag, Gem, Layers, Target, Trophy, type LucideIcon } from 'lucide-react'
import type { MissionCategory } from '../types/game'

const categoryIcons = {
  main: Flag,
  side: Compass,
  challenge: Target,
  collectible: Gem,
  achievement: Trophy,
  other: Layers,
} satisfies Record<MissionCategory, LucideIcon>

export function MissionCategoryIcon({ category, size = 16 }: { category: MissionCategory; size?: number }) {
  const Icon = categoryIcons[category]
  return <Icon className="mission-category-icon" size={size} aria-hidden="true" focusable="false" />
}
