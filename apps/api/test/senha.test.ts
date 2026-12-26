import { describe, expect, it } from 'vitest'
import { segredosIguais } from '../src/lib/senha'

describe('segredosIguais', () => {
  it('compara corretamente segredos iguais e diferentes, inclusive com comprimentos distintos', () => {
    expect(segredosIguais('token-secreto', 'token-secreto')).toBe(true)
    expect(segredosIguais('token-secreto', 'token-secreta')).toBe(false)
    expect(segredosIguais('curto', 'mais longo')).toBe(false)
    expect(segredosIguais('', '')).toBe(true)
  })
})
