export type PlatformBrand = 'playstation' | 'nintendo' | 'xbox'

export function getPlatformBrand(platform: string): PlatformBrand | null {
  if (/playstation|\bps\d+\b/i.test(platform)) return 'playstation'
  if (/nintendo|\bswitch\b/i.test(platform)) return 'nintendo'
  if (/\bxbox\b/i.test(platform)) return 'xbox'
  return null
}
