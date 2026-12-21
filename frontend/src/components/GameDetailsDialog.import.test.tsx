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

  function importFile(contents = json, name = 'missions.json') {
    const file = new File([contents], name, { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: vi.fn().mockResolvedValue(contents) })
    return file
  }

  async function selectFile(file: File) {
    await act(async () => {
      const input = element<HTMLInputElement>('.mission-import input[type="file"]')
      Object.defineProperty(input, 'files', { configurable: true, value: [file] })
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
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

  it('opens the GTABase map in a new tab for GTA 6 titles', async () => {
    await renderGame({ ...game, title: 'Grand Theft Auto VI' })
    const mapLink = element<HTMLAnchorElement>('.gta6-map-section a')
    expect(mapLink.textContent).toBe('Abrir Mapa Interativo (GTABase)')
    expect(mapLink.getAttribute('href')).toBe('https://www.gtabase.com/pt/gta-6/mapa/')
    expect(mapLink.getAttribute('target')).toBe('_blank')
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('shows overall progress based on missions across all categories', async () => {
    await renderGame({
      ...game,
      missions: [
        { id: 'main-done', title: 'Main', chapter: null, category: 'main', status: 'completed', sortOrder: 0, referenceUrl: null, createdAt: '', updatedAt: '' },
        { id: 'main-pending', title: 'Main pending', chapter: null, category: 'main', status: 'pending', sortOrder: 1, referenceUrl: null, createdAt: '', updatedAt: '' },
        { id: 'side-done', title: 'Side', chapter: null, category: 'side', status: 'completed', sortOrder: 2, referenceUrl: null, createdAt: '', updatedAt: '' },
        { id: 'challenge-pending', title: 'Challenge', chapter: null, category: 'challenge', status: 'pending', sortOrder: 3, referenceUrl: null, createdAt: '', updatedAt: '' },
        { id: 'collectible-pending', title: 'Collectible', chapter: null, category: 'collectible', status: 'pending', sortOrder: 4, referenceUrl: null, createdAt: '', updatedAt: '' },
      ],
    })
    const overallProgress = element<HTMLDivElement>('.detail-progress')
    expect(overallProgress.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40')
    expect(overallProgress.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe('Progresso geral de Test game')
    expect(overallProgress.textContent).toContain('40%')
  })

  it('closes the guide details dialog when clicking its backdrop', async () => {
    await renderGame({
      ...game,
      missions: [{
        id: 'mission-with-guide', title: 'Mission', chapter: null, category: 'main', status: 'pending',
        sortOrder: 0, referenceUrl: 'https://example.com/guide', createdAt: '', updatedAt: '',
      }],
    })
    await act(async () => element<HTMLButtonElement>('.reference-link').click())
    const guideDialog = element<HTMLDialogElement>('.guide-preview-dialog')
    expect(guideDialog.open).toBe(true)

    await act(async () => element<HTMLDivElement>('.guide-preview-body').dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(container.querySelector('.guide-preview-dialog')).not.toBeNull()

    await act(async () => guideDialog.dispatchEvent(new MouseEvent('click', { bubbles: true })))

    expect(container.querySelector('.guide-preview-dialog')).toBeNull()
  })

  it('does not show the GTABase map for other games', () => {
    expect(container.querySelector('.gta6-map-section')).toBeNull()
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

  it('reads a JSON file locally and saves only the reviewed missions after confirmation', async () => {
    await selectFile(importFile('\uFEFF' + json, 'missões.JSON'))
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe(json)
    expect(element<HTMLInputElement>('.mission-import input[type="file"]').value).toBe('')
    expect(container.textContent).toContain('missões.JSON')
    expect(mocks.importMissions).not.toHaveBeenCalled()
    await act(async () => element<HTMLFormElement>('.mission-import form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(confirmation().textContent).toContain('Missões secundárias')
    await act(async () => confirmButton().click())
    expect(mocks.importMissions).toHaveBeenCalledWith('alice', 'game-1', [expect.objectContaining({ title: 'New operation', category: 'side' })])
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe('')
    expect(container.textContent).not.toContain('missões.JSON')
  })

  it.each(['not JSON', '', 'null', '"Plain mission"', '{"missions":{}}', '{"missions":[{"title":""}]}'])('rejects invalid file contents without replacing the current checklist: %s', async (contents) => {
    await selectFile(importFile())
    await selectFile(importFile(contents))
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe(json)
    expect(element<HTMLParagraphElement>('.mission-import [role="alert"]').textContent).toBeTruthy()
    expect(mocks.importMissions).not.toHaveBeenCalled()
    // The same filename can be selected again after correcting the file.
    await selectFile(importFile())
    expect(container.querySelector('.mission-import [role="alert"]')).toBeNull()
  })

  it.each(['extension', 'size'])('rejects unsupported files before reading them: %s', async (reason) => {
    const file = importFile(json, reason === 'extension' ? 'missions.txt' : 'missions.json')
    if (reason === 'size') Object.defineProperty(file, 'size', { value: 1024 * 1024 + 1 })
    await selectFile(file)
    expect(file.text).not.toHaveBeenCalled()
    expect(element<HTMLParagraphElement>('.mission-import [role="alert"]').textContent).toContain(reason === 'size' ? '1 MB' : '.json')
    expect(mocks.importMissions).not.toHaveBeenCalled()
  })

  it('blocks review while reading and recovers after a file read error', async () => {
    let rejectRead: (error: Error) => void = () => undefined
    const file = importFile()
    vi.mocked(file.text).mockImplementation(() => new Promise((_resolve, reject) => { rejectRead = reject }))
    await selectFile(file)
    expect(element<HTMLButtonElement>('.mission-import button[type="submit"]').disabled).toBe(true)
    expect(element<HTMLTextAreaElement>('.mission-import textarea').disabled).toBe(true)
    await act(async () => element<HTMLFormElement>('.mission-import form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(container.querySelector('.mission-import-confirmation')).toBeNull()
    await act(async () => rejectRead(new Error('Read failed')))
    expect(element<HTMLParagraphElement>('.mission-import [role="alert"]').textContent).toContain('Não foi possível ler o arquivo')
    expect(element<HTMLButtonElement>('.mission-import button[type="submit"]').disabled).toBe(false)
    await selectFile(importFile())
    expect(element<HTMLTextAreaElement>('.mission-import textarea').value).toBe(json)
  })
})
