// @vitest-environment jsdom
import { StrictMode, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameArtwork } from './GameArtwork'

const coverUrl = 'https://images.igdb.com/igdb/image/upload/t_cover_big/example.jpg'

describe('GameArtwork', () => {
  let root: Root
  let container: HTMLDivElement
  const onOpen = vi.fn()

  async function render(src: string | null = coverUrl) {
    await act(async () => {
      root.render(
        <StrictMode>
          <GameArtwork game={{ title: 'Example game', coverUrl: src, status: 'playing' }} index={0} onOpen={onOpen} />
        </StrictMode>,
      )
    })
  }

  async function failImage() {
    const image = container.querySelector('img')
    expect(image).not.toBeNull()
    await act(async () => image!.dispatchEvent(new Event('error')))
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('retries manually without opening the game and keeps repeated failures recoverable', async () => {
    await render()
    await failImage()
    expect(container.textContent).toContain('CAPA INDISPONÍVEL')
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a')?.href).toBe(coverUrl)
    const retry = container.querySelector<HTMLButtonElement>('button[aria-label="Recarregar capa de Example game"]')
    expect(retry).not.toBeNull()
    expect(retry?.parentElement?.closest('button')).toBeNull()
    await act(async () => retry!.click())
    expect(container.querySelector('img')?.src).toBe(coverUrl)
    expect(onOpen).not.toHaveBeenCalled()
    await failImage()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('Recarregar capa')
  })

  it('loads a synchronized URL after the previous URL failed', async () => {
    await render()
    await failImage()
    const newCoverUrl = 'https://images.igdb.com/igdb/image/upload/t_cover_big/updated.jpg'
    await render(newCoverUrl)
    expect(container.querySelector('img')?.src).toBe(newCoverUrl)
    expect(container.textContent).not.toContain('CAPA INDISPONÍVEL')
  })

  it('retries on reconnect without replacing an image that already loaded', async () => {
    await render()
    await failImage()
    await act(async () => window.dispatchEvent(new Event('online')))
    const image = container.querySelector('img')
    expect(image?.src).toBe(coverUrl)
    await act(async () => image!.dispatchEvent(new Event('load')))
    await act(async () => window.dispatchEvent(new Event('online')))
    expect(container.querySelector('img')).toBe(image)
  })

  it('preserves navigation and the normal placeholder for games without covers', async () => {
    await render(null)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('GAMESVAULT')
    expect(container.textContent).not.toContain('Recarregar capa')
    await act(async () => container.querySelector<HTMLButtonElement>('button')!.click())
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('removes reconnect listeners on unmount', async () => {
    const removeListener = vi.spyOn(window, 'removeEventListener')
    await render()
    await failImage()
    await act(async () => root.render(null))
    expect(removeListener).toHaveBeenCalledWith('online', expect.any(Function))
    removeListener.mockRestore()
  })

  it('does not expose non-HTTPS sources as navigation links', async () => {
    await render('data:image/png;base64,invalid')
    await failImage()
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('Recarregar capa')
  })
})
