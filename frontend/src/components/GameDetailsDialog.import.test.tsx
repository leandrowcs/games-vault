// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Game } from '../types/game'
import { GameDetailsDialog } from './GameDetailsDialog'

const mocks = vi.hoisted(() => ({ importMissions: vi.fn() }))
vi.mock('../services/gameRepository', () => ({
  importMissions: mocks.importMissions,
  addGuide: vi.fn(), addMission: vi.fn(), removeGuide: vi.fn(), removeMission: vi.fn(), updateMission: vi.fn(),
}))

const game: Game = {
  id: 'game-1', title: 'Test game', providerId: null, coverUrl: null, platforms: ['PC'],
  status: 'playing', startedAt: null, completedAt: null, manualProgress: 0, notes: '',
  createdAt: '', updatedAt: '', missions: [], guides: [],
}
const json = JSON.stringify({ missions: [{ title: 'New operation', chapter: 'Act 1', category: 'side' }] })

describe('mission import confirmation', () => {
  let root: Root
  let container: HTMLDivElement

  function element<T extends Element>(selector: string): T {
    const found = container.querySelector<T>(selector)
    if (!found) throw new Error(`Element not found: ${selector}`)
    return found
  }

  function confirmation() { return element<HTMLDialogElement>('.mission-import-confirmation') }
  function confirmButton() { return element<HTMLButtonElement>('.mission-import-confirmation .button-primary') }
  function cancelButton() { return element<HTMLButtonElement>('.mission-import-confirmation .button-ghost') }

  async function renderGame(value = game) {
    await act(async () => root.render(<GameDetailsDialog game={value} uid="alice" onClose={vi.fn()} onUpdate={vi.fn()} onError={vi.fn()} />))
  }

  async function prepareImport(override = false) {
    await act(async () => {
      element<HTMLDetailsElement>('.mission-import').open = true
      const input = element<HTMLTextAreaElement>('.mission-import textarea')
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(input, json)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      const category = element<HTMLSelectElement>('.mission-import select')
      category.value = 'challenge'
      category.dispatchEvent(new Event('change', { bubbles: true }))
      if (override) element<HTMLInputElement>('.mission-import-category-override input').click()
    })
    await act(async () => element<HTMLFormElement>('.mission-import form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.importMissions.mockResolvedValue({ imported: 1, skipped: 0 })
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = true },
    })
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await renderGame()
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    vi.unstubAllGlobals()
  })

  it('shows the JSON category and does not write until the user confirms', async () => {
    await prepareImport()
    expect(confirmation().open).toBe(true)
    expect(confirmation().textContent).toContain('Missões secundárias')
    expect(mocks.importMissions).not.toHaveBeenCalled()
    await act(async () => confirmButton().click())
    expect(mocks.importMissions).toHaveBeenCalledWith('alice', 'game-1', [expect.objectContaining({ title: 'New operation', category: 'side' })])
    expect(container.querySelector('.mission-import-confirmation')).toBeNull()
    expect(element<HTMLParagraphElement>('.mission-import [role="status"]').textContent).toContain('1 missões importadas')
  })

  it('previews and saves the selected category only when the override is enabled', async () => {
    await prepareImport(true)
    expect(confirmation().textContent).toContain('Desafios')
    expect(confirmation().textContent).not.toContain('Missões secundárias')
    await act(async () => confirmButton().click())
    expect(mocks.importMissions).toHaveBeenCalledWith('alice', 'game-1', [expect.objectContaining({ category: 'challenge' })])
  })

  it('cancels without saving or clearing the input', async () => {
    await prepareImport()
    await act(async () => cancelButton().click())
    expect(mocks.importMissions).not.toHaveBeenCalled()
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe(json)
    expect(container.querySelector('.mission-import-confirmation')).toBeNull()
  })

  it('explains duplicates and prevents reimporting them even with a different category', async () => {
    await renderGame({ ...game, missions: [{ id: 'saved', title: 'New operation', chapter: 'Act 1', category: 'side', status: 'completed', sortOrder: 0, referenceUrl: null, createdAt: '', updatedAt: '' }] })
    await prepareImport(true)
    expect(confirmation().textContent).toContain('Não há novas missões para importar')
    expect(confirmation().textContent).toContain('Suas categorias e seu progresso serão mantidos')
    expect(confirmButton().disabled).toBe(true)
    expect(mocks.importMissions).not.toHaveBeenCalled()
  })

  it('keeps the review and original input after a failed import so it can be retried', async () => {
    mocks.importMissions.mockRejectedValueOnce(new Error('Sem conexão'))
    await prepareImport()
    await act(async () => confirmButton().click())
    expect(confirmation().textContent).toContain('Sem conexão')
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe(json)
    expect(confirmButton().disabled).toBe(false)
    await act(async () => confirmButton().click())
    expect(mocks.importMissions).toHaveBeenCalledTimes(2)
    expect(container.querySelector('.mission-import-confirmation')).toBeNull()
  })

  it('prevents repeated confirmation and cancellation while saving', async () => {
    let complete: (result: { imported: number; skipped: number }) => void = () => undefined
    mocks.importMissions.mockImplementationOnce(() => new Promise((resolve) => { complete = resolve }))
    await prepareImport()
    await act(async () => { const button = confirmButton(); button.click(); button.click() })
    expect(mocks.importMissions).toHaveBeenCalledTimes(1)
    expect(confirmButton().disabled).toBe(true)
    expect(cancelButton().disabled).toBe(true)
    await act(async () => confirmation().dispatchEvent(new Event('cancel', { cancelable: true })))
    expect(confirmation().open).toBe(true)
    await act(async () => complete({ imported: 1, skipped: 0 }))
  })
})
