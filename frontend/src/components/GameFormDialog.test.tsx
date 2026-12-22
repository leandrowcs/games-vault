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
    const searchForm = container.querySelector<HTMLFormElement>('.catalog-search-form')
    expect(searchInput).not.toBeNull()
    expect(searchForm).not.toBeNull()

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      valueSetter?.call(searchInput, 'Hollow Knight')
      searchInput?.dispatchEvent(new Event('input', { bubbles: true }))
      searchForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mocks.searchIgdbGames).toHaveBeenCalledWith('Hollow Knight', 'google-id-token')
    const resultButton = container.querySelector<HTMLButtonElement>('.catalog-result')
    expect(resultButton).not.toBeNull()
    await act(async () => resultButton?.click())

    const titleInput = container.querySelector<HTMLInputElement>('.dialog-form .form-field input')
    expect(titleInput?.value).toBe('Hollow Knight')
    const platformCheckboxes = container.querySelectorAll<HTMLInputElement>('.platform-checkbox input')
    expect(platformCheckboxes).toHaveLength(2)
    expect([...platformCheckboxes].every((checkbox) => checkbox.checked)).toBe(true)

    await act(async () => platformCheckboxes[0].click())
    expect(platformCheckboxes[0].checked).toBe(false)
    expect(platformCheckboxes[1].checked).toBe(true)
    expect(platformCheckboxes[1].disabled).toBe(true)

    const saveForm = container.querySelector<HTMLFormElement>('.dialog-form')
    await act(async () => saveForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(onSaveGame).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Hollow Knight',
      providerId: '123',
      coverUrl: 'https://images.igdb.com/cover.jpg',
      platforms: ['Nintendo Switch'],
    }))
  })

  it('passes the platform filter and shows the returned result count', async () => {
    mocks.searchIgdbGames.mockResolvedValue(Array.from({ length: 15 }, (_, index) => ({
      providerId: String(index),
      title: index === 0 ? 'Stray' : `Game ${index}`,
      coverUrl: null,
      platforms: ['PlayStation 5'],
    })))
    await act(async () => {
      root.render(<GameFormDialog busy={false} onClose={onClose} onSave={vi.fn().mockResolvedValue(undefined)} />)
    })

    const queryInput = container.querySelector<HTMLInputElement>('.catalog-search input[type="search"]')
    const platformSelect = container.querySelector<HTMLSelectElement>('.catalog-platform-field select')
    const searchForm = container.querySelector<HTMLFormElement>('.catalog-search-form')
    await act(async () => {
      const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      inputSetter?.call(queryInput, 'Stray')
      queryInput?.dispatchEvent(new Event('input', { bubbles: true }))
      const selectSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
      selectSetter?.call(platformSelect, 'PlayStation 5')
      platformSelect?.dispatchEvent(new Event('change', { bubbles: true }))
      searchForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mocks.searchIgdbGames).toHaveBeenCalledWith('Stray', 'google-id-token', 'PlayStation 5')
    expect(container.querySelector('.catalog-results')?.getAttribute('aria-label')).toBe('Resultados da busca (15)')
  })

  it('preselects the discovered platform when adding a discovery card', async () => {
    await act(async () => {
      root.render(
        <GameFormDialog
          busy={false}
          initialGame={{
            providerId: '456',
            title: 'Featured game',
            coverUrl: null,
            platforms: ['PlayStation 5'],
          }}
          onClose={onClose}
          onSave={vi.fn().mockResolvedValue(undefined)}
        />,
      )
    })

    const checkbox = container.querySelector<HTMLInputElement>('.platform-checkbox input')
    expect(checkbox?.checked).toBe(true)
    expect(checkbox?.disabled).toBe(true)
  })

  it('requires a platform for manual games and keeps one selection checked', async () => {
    const onSaveGame = vi.fn().mockResolvedValue(undefined)
    await act(async () => {
      root.render(<GameFormDialog busy={false} onClose={onClose} onSave={onSaveGame} />)
    })

    const titleInput = container.querySelector<HTMLInputElement>('.dialog-form .form-field input')
    const saveForm = container.querySelector<HTMLFormElement>('.dialog-form')
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      valueSetter?.call(titleInput, 'Manual game')
      titleInput?.dispatchEvent(new Event('input', { bubbles: true }))
      saveForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Selecione pelo menos uma plataforma.')
    expect(onSaveGame).not.toHaveBeenCalled()

    const checkbox = container.querySelector<HTMLInputElement>('.platform-checkbox input')
    expect(checkbox?.checked).toBe(false)
    await act(async () => checkbox?.click())
    expect(checkbox?.checked).toBe(true)
    expect(checkbox?.disabled).toBe(true)

    await act(async () => saveForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(onSaveGame).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Manual game',
      platforms: ['PC'],
    }))
  })
})
