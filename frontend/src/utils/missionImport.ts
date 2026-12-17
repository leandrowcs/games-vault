import { missionCategories, type MissionCategory, type MissionDraft } from '../types/game'
import { getMissionKey } from './missionIdentity'

const maximumImportedMissions = 100

export function parseMissionImport(
  value: string,
  defaultCategory: MissionCategory,
  lastSortOrder: number,
  overrideCategory = false,
): MissionDraft[] {
  const input = value.trim()
  if (!input) throw new Error('Cole uma lista de missões para importar.')

  const items = input.startsWith('[') || input.startsWith('{')
    ? parseJsonItems(input)
    : parseTextItems(input)
  if (items.length === 0) throw new Error('A lista não contém missões.')
  if (items.length > maximumImportedMissions) {
    throw new Error(`Importe no máximo ${maximumImportedMissions} missões por vez.`)
  }

  const seen = new Set<string>()
  return items.map((item, index) => {
    const mission = parseItem(item, defaultCategory)
    const duplicateKey = getMissionKey(mission)
    if (seen.has(duplicateKey)) {
      throw new Error(`A missão "${mission.title}" aparece mais de uma vez na lista.`)
    }
    seen.add(duplicateKey)

    return {
      ...mission,
      category: overrideCategory ? defaultCategory : mission.category,
      sortOrder: lastSortOrder + (index + 1) * 1000,
      status: 'pending',
    }
  })
}

function parseJsonItems(input: string): unknown[] {
  let value: unknown
  try {
    value = JSON.parse(input) as unknown
  } catch {
    throw new Error('O JSON da lista está inválido.')
  }

  if (Array.isArray(value)) return value
  if (isRecord(value) && Array.isArray(value.missions)) return value.missions
  throw new Error('Use um array JSON de missões ou um objeto com a propriedade "missions".')
}

function parseTextItems(input: string): unknown[] {
  return input
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:(?:[-*+]\s*)(?:\[[ xX]\]\s*)?|\d+[.)]\s*)/, '').trim())
    .filter(Boolean)
}

function parseItem(value: unknown, defaultCategory: MissionCategory): Omit<MissionDraft, 'sortOrder' | 'status'> {
  if (typeof value === 'string') {
    return { title: validateText(value, 'O título', 160), chapter: null, category: defaultCategory, referenceUrl: null }
  }

  if (!isRecord(value) || typeof value.title !== 'string') {
    throw new Error('Cada item JSON precisa ter um título de texto.')
  }

  const title = validateText(value.title, 'O título', 160)
  const chapter = value.chapter == null ? null : parseOptionalText(value.chapter, 'O capítulo', 120)
  const category = value.category == null ? defaultCategory : parseCategory(value.category)
  const referenceUrl = value.referenceUrl == null ? null : parseHttpsUrl(value.referenceUrl)
  return { title, chapter, category, referenceUrl }
}

function parseOptionalText(value: unknown, label: string, maximum: number): string {
  if (typeof value !== 'string') throw new Error(`${label} precisa ser um texto.`)
  return validateText(value, label, maximum)
}

function validateText(value: string, label: string, maximum: number): string {
  const text = value.trim()
  if (text.length === 0 || text.length > maximum) {
    throw new Error(`${label} deve ter entre 1 e ${maximum} caracteres.`)
  }
  return text
}

function parseCategory(value: unknown): MissionCategory {
  const category = typeof value === 'string'
    ? missionCategories.find((item) => item.id === value)
    : undefined
  if (category) return category.id
  throw new Error('Uma missão contém uma categoria desconhecida.')
}

function parseHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') throw new Error('O link da missão precisa ser um endereço HTTPS.')
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password && url.toString().length <= 2048) {
      return url.toString()
    }
  } catch {
    throw new Error('O link da missão precisa ser um endereço HTTPS válido.')
  }
  throw new Error('O link da missão precisa ser um endereço HTTPS válido.')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
