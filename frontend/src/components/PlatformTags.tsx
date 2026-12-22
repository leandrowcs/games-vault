import { getPlatformBrand } from '../utils/platformBrand'

export function PlatformTags({ platforms, className = '' }: { platforms: string[]; className?: string }) {
  if (platforms.length === 0) return null

  return (
    <span className={`platform-tags ${className}`.trim()} role="group" aria-label="Plataformas do jogo">
      {platforms.map((platform) => {
        const brand = getPlatformBrand(platform)
        return (
          <span className={`platform-tag${brand ? ` platform-tag-${brand}` : ''}`} key={platform}>
            {platform}
          </span>
        )
      })}
    </span>
  )
}
