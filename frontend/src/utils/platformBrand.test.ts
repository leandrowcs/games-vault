import { describe, expect, it } from 'vitest'
import { getPlatformBrand } from './platformBrand'

describe('getPlatformBrand', () => {
  it('maps console platforms to their brand color categories', () => {
    expect(getPlatformBrand('PlayStation 5')).toBe('playstation')
    expect(getPlatformBrand('PS4')).toBe('playstation')
    expect(getPlatformBrand('Nintendo Switch 2')).toBe('nintendo')
    expect(getPlatformBrand('Xbox Series X|S')).toBe('xbox')
    expect(getPlatformBrand('PC')).toBeNull()
  })
})
