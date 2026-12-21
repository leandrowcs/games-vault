// @vitest-environment jsdom
import { StrictMode } from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameFormDialog } from './GameFormDialog'

const mocks = vi.hoisted(() => ({
  getIdToken: vi.fn().mockResolvedValue('google-id-token'),
  searchIgdbGames: vi.fn(),
}))

vi.mock('../lib/firebase', () => ({
  firebaseAuth: { currentUser: { getIdToken: mocks.getIdToken } },
}))

vi.mock('../services/igdb', () => ({
  catalogPlatforms: [
    { id: 'ps5', label: 'PlayStation 5' },
    { id: 'ps4', label: 'PlayStation 4' },
    { id: 'xboxSeries', label: 'Xbox Series X|S' },
    { id: 'xboxOne', label: 'Xbox One' },
    { id: 'switch', label: 'Nintendo Switch' },
    { id: 'pc', label: 'PC' },
  ],
  searchIgdbGames: mocks.searchIgdbGames,
}))

describe('GameFormDialog', () => {
  let root: Root
  let container: HTMLDivElement
  let onClose: () => void
  let showModal: ReturnType<typeof vi.fn>
  let close: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    onClose = vi.fn()
    showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    })
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: showModal })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: close })
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
    vi.unstubAllGlobals()
  })

  it('keeps the add-game dialog open when mounted under StrictMode', async () => {
    await act(async () => {
      root.render(
        <StrictMode>
          <GameFormDialog busy={false} onClose={onClose} onSave={vi.fn().mockResolvedValue(undefined)} />
        </StrictMode>,
      )
    })

    expect(container.querySelector('dialog')?.open).toBe(true)
    expect(showModal).toHaveBeenCalledTimes(1)
    expect(close).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('fills game metadata from a selected catalog result', async () => {
    mocks.searchIgdbGames.mockResolvedValue([{
      providerId: '123',
      title: 'Hollow Knight',
      coverUrl: 'https://images.igdb.com/cover.jpg',
      platforms: ['PC', 'Nintendo Switch'],
    }])
    const onSaveGame = vi.fn().mockResolvedValue(undefined)

    await act(async () => {
      root.render(<GameFormDialog busy={false} onClose={onClose} onSave={onSaveGame} />)
    })

    const searchInput = container.querySelector<HTMLInputElement>('.catalog-search input')
    const platformSelect = container.querySelector<HTMLSelectElement>('.catalog-search select')
    const searchForm = container.querySelector<HTMLFormElement>('.catalog-search-form')
    expect(searchInput).not.toBeNull()
    expect(platformSelect).not.toBeNull()
    expect(searchForm).not.toBeNull()

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      valueSetter?.call(searchInput, 'Hollow Knight')
      searchInput?.dispatchEvent(new Event('input', { bubbles: true }))
      if (platformSelect) {
        platformSelect.value = 'ps5'
        platformSelect.dispatchEvent(new Event('change', { bubbles: true }))
      }
      searchForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mocks.searchIgdbGames).toHaveBeenCalledWith('Hollow Knight', 'google-id-token', 'ps5')
    const resultButton = container.querySelector<HTMLButtonElement>('.catalog-result')
    expect(resultButton).not.toBeNull()
    await act(async () => resultButton?.click())

    const titleInput = container.querySelector<HTMLInputElement>('.dialog-form .form-field input')
    const platformInput = container.querySelectorAll<HTMLInputElement>('.dialog-form .form-field input')[1]
    expect(titleInput?.value).toBe('Hollow Knight')
    expect(platformInput?.value).toBe('PC, Nintendo Switch')

    const saveForm = container.querySelector<HTMLFormElement>('.dialog-form')
    await act(async () => saveForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(onSaveGame).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Hollow Knight',
      providerId: '123',
      coverUrl: 'https://images.igdb.com/cover.jpg',
      platforms: ['PC', 'Nintendo Switch'],
    }))
  })
})
