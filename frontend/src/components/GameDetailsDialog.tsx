import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ExternalLink, Plus, Trash2, X } from 'lucide-react'
import { addGuide, addMission, importMissions, removeGuide, removeMission, updateMission } from '../services/gameRepository'
import type { Game, GameStatus, Guide, GuideSource, Mission, MissionCategory, MissionDraft } from '../types/game'
import { gameStatuses, guideSources, missionCategories, missionStatuses } from '../types/game'
import { parseMissionImport } from '../utils/missionImport'
import { readMissionImportFile } from '../utils/missionImportFile'
import { getMissionChapters } from '../utils/missionChapters'
import { getCategoryProgress, getProgress } from '../utils/progress'
import { MissionChapterList } from './MissionChapterList'
import { MissionCategoryIcon } from './MissionCategoryIcon'
import { MissionImportConfirmation } from './MissionImportConfirmation'

interface GameDetailsDialogProps {
  game: Game
  uid: string
  onClose: () => void
  onUpdate: (gameId: string, changes: { status?: GameStatus; manualProgress?: number; notes?: string; startedAt?: string | null; completedAt?: string | null }) => Promise<void>
  onError: (message: string) => void
}

interface GuidePreview {
  title: string
  url: string
  metadata: string
}

export function GameDetailsDialog({ game, uid, onClose, onUpdate, onError }: GameDetailsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const guidePreviewDialogRef = useRef<HTMLDialogElement>(null)
  const importFeedbackRef = useRef<HTMLParagraphElement>(null)
  const importPendingRef = useRef(false)
  const [status, setStatus] = useState(game.status)
  const [manualProgress, setManualProgress] = useState(game.manualProgress)
  const [notes, setNotes] = useState(game.notes)
  const [missionTitle, setMissionTitle] = useState('')
  const [missionChapter, setMissionChapter] = useState('')
  const [missionUrl, setMissionUrl] = useState('')
  const [missionCategory, setMissionCategory] = useState<MissionCategory>('main')
  const [addMissionError, setAddMissionError] = useState<string | null>(null)
  const [editMissionError, setEditMissionError] = useState<string | null>(null)
  const [importCategory, setImportCategory] = useState<MissionCategory>('main')
  const [overrideImportCategory, setOverrideImportCategory] = useState(false)
  const [importReview, setImportReview] = useState<{ gameId: string; drafts: MissionDraft[] } | null>(null)
  const [importText, setImportText] = useState('')
  const [importFileName, setImportFileName] = useState<string | null>(null)
  const [readingImportFile, setReadingImportFile] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [guideTitle, setGuideTitle] = useState('')
  const [guideSource, setGuideSource] = useState<GuideSource>('official')
  const [guideUrl, setGuideUrl] = useState('')
  const [guidePlatform, setGuidePlatform] = useState('')
  const [guideLanguage, setGuideLanguage] = useState('pt-BR')
  const [savingGuide, setSavingGuide] = useState(false)
  const [editingMission, setEditingMission] = useState<string | null>(null)
  const [guidePreview, setGuidePreview] = useState<GuidePreview | null>(null)
  const [saving, setSaving] = useState(false)
  const [showGta6Map, setShowGta6Map] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    const dialog = guidePreviewDialogRef.current
    if (guidePreview && dialog && !dialog.open) dialog.showModal()
  }, [guidePreview])

  useEffect(() => {
    if (importSuccess) importFeedbackRef.current?.focus()
  }, [importSuccess])

  const progress = getProgress(game.missions, manualProgress)
  const categoryProgress = getCategoryProgress(game.missions)
  const missionChapters = getMissionChapters(game.missions)
  const completedCount = game.missions.filter((mission) => mission.status === 'completed').length
  const guideSearches = createGuideSearches(game)

  async function saveGameDetails() {
    setSaving(true)
    await onUpdate(game.id, {
      status,
      manualProgress,
      notes,
      startedAt: status === 'playing' && !game.startedAt ? new Date().toISOString().slice(0, 10) : game.startedAt,
      completedAt: status === 'completed' && !game.completedAt ? new Date().toISOString().slice(0, 10) : game.completedAt,
    })
    setSaving(false)
  }

  async function handleAddMission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAddMissionError(null)
    const title = missionTitle.trim()
    if (!title) return
    const referenceUrl = safeHttpsUrl(missionUrl)
    if (missionUrl.trim() && !referenceUrl) {
      setAddMissionError('O link da missão deve começar com https://')
      return
    }
    setSaving(true)
    try {
      await addMission(uid, game.id, {
        title,
        chapter: missionChapter.trim() || null,
        category: missionCategory,
        sortOrder: game.missions.reduce((maximum, mission) => Math.max(maximum, mission.sortOrder), -1000) + 1000,
        status: 'pending',
        referenceUrl,
      })
      setMissionTitle('')
      setMissionChapter('')
      setMissionUrl('')
    } catch (error) {
      setAddMissionError(error instanceof Error ? error.message : 'Não foi possível adicionar a missão.')
    } finally {
      setSaving(false)
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || readingImportFile || importPendingRef.current) return
    setReadingImportFile(true)
    setImportError(null)
    setImportSuccess(null)
    try {
      const text = await readMissionImportFile(file)
      // Validate before replacing any checklist the user already entered.
      parseMissionImport(text, importCategory, 0, overrideImportCategory)
      setImportText(text)
      setImportFileName(file.name)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Não foi possível carregar o arquivo.')
    } finally {
      setReadingImportFile(false)
    }
  }

  function handleImportMissions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (readingImportFile || importPendingRef.current) return
    setImportError(null)
    setImportSuccess(null)
    try {
      const lastSortOrder = game.missions.reduce((maximum, mission) => Math.max(maximum, mission.sortOrder), -1000)
      const drafts = parseMissionImport(importText, importCategory, lastSortOrder, overrideImportCategory)
      setImportReview({ gameId: game.id, drafts })
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Não foi possível preparar a importação.')
    }
  }

  async function confirmImportMissions(missions: MissionDraft[], alreadySkipped: number) {
    if (!importReview || importReview.gameId !== game.id || importPendingRef.current || missions.length === 0) return
    importPendingRef.current = true
    setImporting(true)
    setImportError(null)
    try {
      const result = await importMissions(uid, game.id, missions)
      const skipped = alreadySkipped + result.skipped
      const categories = [...new Set(missions.map((mission) => getMissionCategoryLabel(mission.category)))].join(', ')
      setImportText('')
      setImportFileName(null)
      setImportReview(null)
      const message = result.imported > 0 ? `${result.imported} missões importadas. Categorias: ${categories}.` : 'Nenhuma missão nova foi adicionada.'
      setImportSuccess(skipped > 0 ? `${message} ${skipped} missões já existentes foram ignoradas; o progresso salvo foi mantido.` : message)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Não foi possível importar as missões.')
    } finally {
      importPendingRef.current = false
      setImporting(false)
    }
  }

  async function handleAddGuide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = guideTitle.trim()
    const url = safeHttpsUrl(guideUrl)
    const language = guideLanguage.trim()
    if (!title || title.length > 160 || !url || language.length < 2 || language.length > 32) {
      onError('Informe um título, idioma e link HTTPS válidos para o guia.')
      return
    }

    setSavingGuide(true)
    try {
      await addGuide(uid, game.id, {
        title,
        source: guideSource,
        url,
        platform: guidePlatform || null,
        language,
      })
      setGuideTitle('')
      setGuideUrl('')
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível salvar o guia.')
    } finally {
      setSavingGuide(false)
    }
  }

  async function handleDeleteGuide(guide: Guide) {
    try {
      await removeGuide(uid, game.id, guide.id)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível remover o guia.')
    }
  }

  function openMissionGuide(mission: Mission) {
    const url = safeHttpsUrl(mission.referenceUrl ?? '')
    if (!url) {
      onError('O link deste guia não é um endereço HTTPS válido.')
      return
    }
    setGuidePreview({ title: mission.title, url, metadata: 'Guia externo associado à missão' })
  }

  async function changeMission(mission: Mission, changes: Parameters<typeof updateMission>[3]): Promise<boolean> {
    try {
      await updateMission(uid, game.id, mission.id, changes)
      return true
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível atualizar a missão.')
      return false
    }
  }

  async function handleDeleteMission(mission: Mission) {
    try {
      await removeMission(uid, game.id, mission.id)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível remover a missão.')
    }
  }

  async function moveMission(mission: Mission, direction: -1 | 1) {
    const chapter = missionChapters.find((item) => item.missions.some((itemMission) => itemMission.id === mission.id))
    const sorted = chapter?.categories.find((item) => item.category === mission.category)?.missions ?? []
    const currentIndex = sorted.findIndex((item) => item.id === mission.id)
    const neighbor = sorted[currentIndex + direction]
    if (!neighbor) return
    await Promise.all([
      changeMission(mission, { sortOrder: neighbor.sortOrder }),
      changeMission(neighbor, { sortOrder: mission.sortOrder }),
    ])
  }

  async function handleMissionEdit(event: FormEvent<HTMLFormElement>, mission: Mission) {
    event.preventDefault()
    setEditMissionError(null)
    const formData = new FormData(event.currentTarget)
    const title = String(formData.get('title') ?? '').trim()
    const chapter = String(formData.get('chapter') ?? '').trim()
    const rawUrl = String(formData.get('referenceUrl') ?? '').trim()
    const categoryValue = String(formData.get('category') ?? '')
    const statusValue = String(formData.get('status') ?? '')
    const category = missionCategories.find((item) => item.id === categoryValue)?.id
    const missionStatus = missionStatuses.find((item) => item.id === statusValue)?.id
    const referenceUrl = safeHttpsUrl(rawUrl)
    if (!title) return
    if (!category || !missionStatus) {
      setEditMissionError('Selecione uma categoria e um estado válidos para a missão.')
      return
    }
    if (rawUrl && !referenceUrl) {
      setEditMissionError('O link da missão deve começar com https://')
      return
    }
    try {
      await updateMission(uid, game.id, mission.id, { title, chapter: chapter || null, category, status: missionStatus, referenceUrl })
      setEditingMission(null)
    } catch (error) {
      setEditMissionError(error instanceof Error ? error.message : 'Não foi possível atualizar a missão.')
    }
  }

  return (
    <>
    <dialog className="app-dialog detail-dialog" ref={dialogRef} onCancel={onClose} onClose={onClose} aria-labelledby="game-detail-heading">
      <div className="dialog-header detail-header">
        {game.coverUrl && <img className="detail-header-cover" src={game.coverUrl} alt="" />}
        <div className="detail-header-copy">
          <p className="eyebrow">DETALHES DO JOGO</p>
          <h2 id="game-detail-heading">{game.title}</h2>
          <p>{game.platforms.join(' · ') || 'Plataforma não informada'}</p>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="Fechar"><X size={16} /></button>
      </div>

      <div className="game-detail">
        <div className="detail-progress">
          <div className="progress-track" role="progressbar" aria-label={`Progresso de ${game.title}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <strong>{progress}%</strong>
        </div>

        <div className="detail-toolbar">
          <label className="form-field">
            Estado
            <select value={status} onChange={(event) => setStatus(event.target.value as GameStatus)}>
              {gameStatuses.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <div className="form-field">
            Missões
            <span className="mission-caption">{completedCount} de {game.missions.length} concluídas</span>
          </div>
        </div>

        <section className="guide-section" aria-labelledby="guides-heading">
          <div className="mission-heading">
            <h3 id="guides-heading">Guias rápidos</h3>
            <span>Links externos; confira plataforma e versão</span>
          </div>
          <div className="guide-search-links">
            {guideSearches.map((search) => (
              <a key={search.id} className="guide-search-link" href={search.url} target="_blank" rel="noopener noreferrer">
                {search.label}<ExternalLink size={11} />
              </a>
            ))}
          </div>
          {game.guides.length > 0 && (
            <ul className="guide-list" aria-label="Guias salvos">
              {game.guides.map((guide) => (
                <li className="guide-row" key={guide.id}>
                  <button
                    className="guide-row-open"
                    onClick={() => setGuidePreview({
                      title: guide.title,
                      url: guide.url,
                      metadata: [getGuideSourceLabel(guide.source), guide.platform, guide.language].filter(Boolean).join(' · '),
                    })}
                    type="button"
                  >
                    <strong>{guide.title}</strong>
                    <span>{getGuideSourceLabel(guide.source)}{guide.platform ? ` · ${guide.platform}` : ''} · {guide.language}</span>
                  </button>
                  <button className="icon-button" onClick={() => void handleDeleteGuide(guide)} type="button" aria-label={`Remover guia ${guide.title}`}>
                    <Trash2 size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <details className="guide-add-details">
            <summary>Salvar um link de guia</summary>
            <form className="guide-add" onSubmit={handleAddGuide}>
              <label className="form-field">
                Nome do guia
                <input maxLength={160} value={guideTitle} onChange={(event) => setGuideTitle(event.target.value)} placeholder="Ex.: Walkthrough completo" required />
              </label>
              <label className="form-field">
                Link HTTPS
                <input type="url" maxLength={2048} value={guideUrl} onChange={(event) => setGuideUrl(event.target.value)} placeholder="https://" required />
              </label>
              <div className="guide-add-fields">
                <label className="form-field">
                  Fonte
                  <select value={guideSource} onChange={(event) => {
                    const source = guideSources.find((item) => item.id === event.target.value)
                    if (source) setGuideSource(source.id)
                  }}>
                    {guideSources.map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  Plataforma
                  <select value={guidePlatform} onChange={(event) => setGuidePlatform(event.target.value)}>
                    <option value="">Todas</option>
                    {game.platforms.map((platform) => <option key={platform} value={platform}>{platform}</option>)}
                  </select>
                </label>
              </div>
              <label className="form-field">
                Idioma
                <input maxLength={32} value={guideLanguage} onChange={(event) => setGuideLanguage(event.target.value)} placeholder="pt-BR" required />
              </label>
              <button className="button button-secondary" disabled={savingGuide} type="submit">
                <Plus size={14} /> {savingGuide ? 'Salvando…' : 'Salvar guia'}
              </button>
            </form>
          </details>
        </section>

        {isGta6Title(game.title) && (
          <section className="gta6-map-section" aria-labelledby="gta6-map-heading">
            <div className="mission-heading">
              <h3 id="gta6-map-heading">Mapa interativo</h3>
              <span>Mapa externo da GTABase</span>
            </div>
            <p className="gta6-map-note">
              O mapa é carregado diretamente da GTABase. Se não aparecer, o site pode não permitir incorporação.
            </p>
            <div className="gta6-map-actions">
              <button
                className="button button-secondary"
                type="button"
                aria-expanded={showGta6Map}
                aria-controls="gta6-map-frame"
                onClick={() => setShowGta6Map((shown) => !shown)}
              >
                {showGta6Map ? 'Fechar mapa' : 'Carregar mapa aqui'}
              </button>
              <a
                className="guide-search-link"
                href="https://www.gtabase.com/pt/gta-6/mapa/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir em nova aba <ExternalLink size={12} />
              </a>
            </div>
            {showGta6Map && (
              <div className="gta6-map-frame" id="gta6-map-frame">
                <iframe
                  src="https://www.gtabase.com/pt/gta-6/mapa/"
                  title="Mapa interativo de GTA 6 no site da GTABase"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            )}
          </section>
        )}

        {game.missions.length === 0 && (
          <div className="manual-progress">
            <label className="form-field" htmlFor="manual-progress">
              Progresso manual <output htmlFor="manual-progress">{manualProgress}%</output>
              <input id="manual-progress" type="range" min={0} max={100} value={manualProgress} onChange={(event) => setManualProgress(Math.min(100, Math.max(0, Number(event.target.value) || 0)))} />
            </label>
          </div>
        )}

        <div className="mission-heading">
          <h3>Missões</h3>
          <span>{game.missions.length === 0 ? 'Adicione missões para calcular o progresso' : `${game.missions.length} no total`}</span>
        </div>
        {categoryProgress.length > 0 && (
          <div className="mission-category-progress" aria-label="Progresso por categoria">
            {categoryProgress.map((item) => (
              <div className="category-progress-item" key={item.category}>
                <div><span className="category-label"><MissionCategoryIcon category={item.category} /><span>{item.label}</span></span><strong>{item.completed}/{item.total} · {item.percentage}%</strong></div>
                <div className="progress-track" role="progressbar" aria-label={`${item.label}: ${item.percentage}%`} aria-valuenow={item.percentage} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${item.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
        {game.missions.length > 0 && (
          <MissionChapterList key={game.id} chapters={missionChapters} renderMission={(mission, index, list) => (
              <li className={`mission-row${mission.status === 'completed' ? ' completed' : ''}${mission.status === 'in-progress' ? ' in-progress' : ''}`} key={mission.id}>
                {editingMission === mission.id ? (
                  <form className="mission-copy mission-edit-form" onSubmit={(event) => handleMissionEdit(event, mission)}>
                    <input name="title" defaultValue={mission.title} aria-label="Nome da missão" maxLength={160} required />
                    <input name="chapter" defaultValue={mission.chapter ?? ''} aria-label="Capítulo ou região" maxLength={120} placeholder="Capítulo ou região" />
                    <select name="category" aria-label="Categoria da missão" defaultValue={mission.category}>
                      {missionCategories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                    </select>
                    <select name="status" aria-label="Estado da missão" defaultValue={mission.status}>
                      {missionStatuses.map((missionStatus) => <option key={missionStatus.id} value={missionStatus.id}>{missionStatus.label}</option>)}
                    </select>
                    <input name="referenceUrl" defaultValue={mission.referenceUrl ?? ''} aria-label="Link externo" type="url" placeholder="https://" />
                    {editMissionError && <p className="catalog-message" role="alert">{editMissionError}</p>}
                    <button className="text-button" type="submit">Salvar</button>
                    <button className="text-button" onClick={() => setEditingMission(null)} type="button">Cancelar</button>
                  </form>
                ) : (
                  <>
                    <input
                      className="mission-check"
                      type="checkbox"
                      checked={mission.status === 'completed'}
                      onChange={(event) => void changeMission(mission, { status: event.target.checked ? 'completed' : 'pending' })}
                      aria-label={`Marcar ${mission.title} como ${mission.status === 'completed' ? 'pendente' : 'concluída'}`}
                    />
                    <span className="mission-copy">
                      <span className="mission-name">{mission.title}</span>
                      <span className="mission-category-label"><MissionCategoryIcon category={mission.category} size={14} /><span>{getMissionCategoryLabel(mission.category)} · {getMissionStatusLabel(mission.status)}</span></span>
                      {mission.chapter && <span className="mission-caption">{mission.chapter}</span>}
                    </span>
                    <span className="mission-row-controls">
                      <span className="mission-row-actions">
                        <button className="icon-button" disabled={index === 0} onClick={() => void moveMission(mission, -1)} type="button" aria-label={`Mover ${mission.title} para cima`}>↑</button>
                        <button className="icon-button" disabled={index === list.length - 1} onClick={() => void moveMission(mission, 1)} type="button" aria-label={`Mover ${mission.title} para baixo`}>↓</button>
                        <button className="icon-button" onClick={() => { setEditMissionError(null); setEditingMission(mission.id) }} type="button" aria-label={`Editar ${mission.title}`}>✎</button>
                        <button className="icon-button" onClick={() => void handleDeleteMission(mission)} type="button" aria-label={`Excluir ${mission.title}`}><Trash2 size={12} /></button>
                      </span>
                      {mission.referenceUrl && safeHttpsUrl(mission.referenceUrl) && (
                        <button className="button button-primary button-small reference-link" onClick={() => openMissionGuide(mission)} type="button">
                          Ver detalhes do guia <ExternalLink size={11} />
                        </button>
                      )}
                    </span>
                  </>
                )}
              </li>
          )} />
        )}

        <details className="mission-import">
          <summary>Importar checklist</summary>
          <form onSubmit={handleImportMissions}>
            <p className="form-help">Selecione um arquivo JSON ou cole uma lista abaixo. O JSON pode ser um array ou um objeto com <code>missions</code>, usando <code>title</code>, <code>chapter</code>, <code>category</code> e <code>referenceUrl</code>. Máximo de 100 missões por importação.</p>
            <p className="form-help">Missões já cadastradas com o mesmo título e capítulo serão ignoradas, preservando o progresso.</p>
            <label className="form-field">
              Carregar arquivo JSON
              <input type="file" accept=".json,application/json" onChange={handleImportFile} disabled={readingImportFile || importing} aria-describedby="mission-import-file-help" />
            </label>
            <p className="form-help" id="mission-import-file-help">Até 1 MB. O arquivo é lido apenas neste dispositivo e não fica armazenado no app. As missões só são salvas após sua confirmação.</p>
            {(readingImportFile || importFileName) && <p className="catalog-message" role="status">{readingImportFile ? 'Lendo arquivo…' : `Arquivo “${importFileName}” carregado. Revise a importação para continuar.`}</p>}
            <label className="form-field">
              Categoria padrão
              <select value={importCategory} onChange={(event) => {
                const category = missionCategories.find((item) => item.id === event.target.value)
                if (category) setImportCategory(category.id)
              }}>
                {missionCategories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span className="sr-only">Lista de missões para importar</span>
              <textarea rows={5} value={importText} disabled={readingImportFile || importing} onChange={(event) => { setImportText(event.target.value); setImportFileName(null); setImportError(null); setImportSuccess(null) }} placeholder={'- Primeira missão\n- Segunda missão'} required />
            </label>
            <p className="form-help">Categorias informadas no JSON têm prioridade. A categoria padrão é usada apenas nas missões sem categoria.</p>
            <label className="mission-import-category-override">
              <input type="checkbox" checked={overrideImportCategory} onChange={(event) => setOverrideImportCategory(event.target.checked)} />
              Aplicar {getMissionCategoryLabel(importCategory)} a todas as novas missões, substituindo a categoria do JSON
            </label>
            {importError && <p className="catalog-message" role="alert">{importError}</p>}
            {importSuccess && <p className="catalog-message" role="status" tabIndex={-1} ref={importFeedbackRef}>{importSuccess}</p>}
            <button className="button button-secondary" disabled={importing || readingImportFile} type="submit">
              Revisar importação
            </button>
          </form>
        </details>

        <form className="mission-add" onSubmit={handleAddMission}>
          <div className="mission-add-fields">
            <label className="form-field">
              <span className="sr-only">Nome da nova missão</span>
              <input maxLength={160} value={missionTitle} onChange={(event) => setMissionTitle(event.target.value)} placeholder="Adicionar missão..." required />
            </label>
            <label className="form-field">
              <span className="sr-only">Capítulo ou região</span>
              <input maxLength={120} value={missionChapter} onChange={(event) => setMissionChapter(event.target.value)} placeholder="Capítulo / região" />
            </label>
            <label className="form-field">
              <span className="sr-only">Categoria da nova missão</span>
              <select value={missionCategory} onChange={(event) => {
                const category = missionCategories.find((item) => item.id === event.target.value)
                if (category) setMissionCategory(category.id)
              }}>
                {missionCategories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
              </select>
            </label>
          </div>
          <label className="form-field">
            <span className="sr-only">Link de guia externo (opcional)</span>
            <input type="url" maxLength={2048} value={missionUrl} onChange={(event) => setMissionUrl(event.target.value)} placeholder="Link de guia externo (https://)" />
          </label>
          {addMissionError && <p className="catalog-message" role="alert">{addMissionError}</p>}
          <button className="button button-secondary" disabled={saving} type="submit"><Plus size={14} /> Adicionar missão</button>
        </form>

        <label className="form-field notes-field">
          Notas
          <textarea maxLength={10000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Anotações pessoais sobre este jogo..." />
        </label>
        <button className="button button-primary detail-save" disabled={saving} onClick={() => void saveGameDetails()} type="button">
          {saving ? 'Salvando…' : 'Salvar detalhes'}
        </button>
      </div>
    </dialog>
    {importReview && importReview.gameId === game.id && (
      <MissionImportConfirmation
        gameTitle={game.title}
        drafts={importReview.drafts}
        existing={game.missions}
        busy={importing}
        error={importError}
        onCancel={() => { if (!importPendingRef.current) { setImportReview(null); setImportError(null) } }}
        onConfirm={(missions, skipped) => void confirmImportMissions(missions, skipped)}
      />
    )}
    {guidePreview && (
      <dialog
        aria-describedby="guide-preview-description"
        aria-labelledby="guide-preview-heading"
        className="app-dialog guide-preview-dialog"
        onCancel={() => setGuidePreview(null)}
        onClose={() => setGuidePreview(null)}
        ref={guidePreviewDialogRef}
      >
        <div className="dialog-header">
          <div>
            <p className="eyebrow">GUIA EXTERNO</p>
            <h2 id="guide-preview-heading">{guidePreview.title}</h2>
            <p>{guidePreview.metadata}</p>
          </div>
          <button className="icon-button" onClick={() => guidePreviewDialogRef.current?.close()} type="button" aria-label="Fechar detalhes do guia">
            <X size={16} />
          </button>
        </div>
        <div className="guide-preview-body">
          <p id="guide-preview-description">O walkthrough continua hospedado na fonte original. Abra-o em uma nova aba para consultar o conteúdo.</p>
          <a className="button button-primary" href={guidePreview.url} rel="noopener noreferrer" target="_blank">
            Abrir walkthrough <ExternalLink size={14} />
          </a>
        </div>
      </dialog>
    )}
    </>
  )
}

function isGta6Title(title: string): boolean {
  return /\b(?:gta|grand theft auto)\s*(?:6|vi)\b/i.test(title)
}

function safeHttpsUrl(value: string): string | null {
  if (!value.trim()) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && url.toString().length <= 2048
      ? url.toString()
      : null
  } catch {
    return null
  }
}

function getMissionCategoryLabel(category: MissionCategory): string {
  return missionCategories.find((item) => item.id === category)?.label ?? 'Outros'
}

function getMissionStatusLabel(status: Mission['status']): string {
  return missionStatuses.find((item) => item.id === status)?.label ?? 'Não iniciada'
}

function getGuideSourceLabel(source: GuideSource): string {
  return guideSources.find((item) => item.id === source)?.label ?? 'Outro'
}

function createGuideSearches(game: Game) {
  const gameQuery = `${game.title} ${game.platforms.join(' ')}`.trim()
  return [
    {
      id: 'ign',
      label: 'IGN',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:ign.com/wikis ${gameQuery} walkthrough`)}`,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${gameQuery} walkthrough guide`)}`,
    },
    {
      id: 'strategywiki',
      label: 'StrategyWiki',
      url: `https://strategywiki.org/w/index.php?search=${encodeURIComponent(game.title)}`,
    },
    {
      id: 'gamefaqs',
      label: 'GameFAQs',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:gamefaqs.gamespot.com ${gameQuery} guide`)}`,
    },
    {
      id: 'official',
      label: 'Buscar guia oficial',
      url: `https://www.google.com/search?q=${encodeURIComponent(`${gameQuery} official guide`)}`,
    },
  ]
}
