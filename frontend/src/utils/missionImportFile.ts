export async function readMissionImportFile(file: File): Promise<string> {
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Selecione um arquivo .json.')
  }
  if (file.size > 1024 * 1024) {
    throw new Error('O arquivo deve ter no máximo 1 MB.')
  }

  let text: string
  try {
    text = (await file.text()).replace(/^\uFEFF/, '')
  } catch {
    throw new Error('Não foi possível ler o arquivo. Selecione-o novamente.')
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('O arquivo não contém um JSON válido.')
  }
  if (typeof value !== 'object' || value === null) {
    throw new Error('Use um array JSON de missões ou um objeto com a propriedade "missions".')
  }
  return text
}
