import { describe, expect, it } from 'vitest'
import { normalizeLegacySyntax, prepareRasmSource } from '../rasm-source'

describe('normalizeLegacySyntax', () => {
  it.each([
    ['SCREEN: equ #c000', 'SCREEN  equ #c000'],
    ['  .loop : EQU 5 ; count', '  .loop  EQU 5 ; count'],
    ['line_{idx}: equ $', 'line_{idx}  equ $']
  ])('removes the colon between a label and equ: %s', (legacy, expected) => {
    expect(normalizeLegacySyntax(legacy)).toBe(expected)
  })

  it.each([
    ['  add (2*SEP) ; next', '  add 0+(2*SEP) ; next'],
    ['  cp a,(MAX)', '  cp a,0+(MAX)'],
    ['loop: and (MASK) : ret', 'loop: and 0+(MASK) : ret']
  ])('marks a parenthesised operand as a value: %s', (legacy, expected) => {
    expect(normalizeLegacySyntax(legacy)).toBe(expected)
  })

  it.each([
    '  add (hl)',
    '  cp ( IX + 1 )',
    '  add (SEP)+1',
    '  ld a,(SEP)',
    '  ; add (SEP)',
    '  db "x: add (SEP)"'
  ])('keeps an operand that RASM already accepts: %s', (source) => {
    expect(normalizeLegacySyntax(source)).toBe(source)
  })

  it.each([
    ['  rept 4\n  nop\n  endr', '  repeat 4\n  nop\n  rend'],
    ['  REPT 4 : nop : ENDR', '  repeat 4 : nop : rend']
  ])('renames rept blocks: %j', (legacy, expected) => {
    expect(normalizeLegacySyntax(legacy)).toBe(expected)
  })

  it('keeps a label named endr when no rept block needs it', () => {
    const source = 'endr: ret\n  jp endr'

    expect(normalizeLegacySyntax(source)).toBe(source)
  })
})

describe('prepareRasmSource', () => {
  describe('sna', () => {
    it('loads and starts a source without ORG and RUN at #1000', () => {
      expect(prepareRasmSource('  ld a,1', 'sna')).toBe(
        'BUILDSNA\nBANKSET 0 : ORG #1000 : RUN $\n  ld a,1'
      )
    })

    it('ignores ORG and RUN in comments', () => {
      expect(prepareRasmSource(';org #4000\n  nop ; run $', 'sna')).toBe(
        'BUILDSNA\nBANKSET 0 : ORG #1000 : RUN $\n;org #4000\n  nop ; run $'
      )
    })

    it.each([
      '  org #4000\n  nop',
      'start: ORG #4000',
      'start org #4000',
      '  nop : run $'
    ])('keeps the addresses that the source sets: %j', (source) => {
      expect(prepareRasmSource(source, 'sna')).toBe(
        `BUILDSNA\nBANKSET 0\n${source}`
      )
    })

    it('adds only the missing directive when the source has its own header', () => {
      expect(prepareRasmSource('  BUILDSNA\n  nop', 'sna')).toBe(
        'BANKSET 0\n  BUILDSNA\n  nop'
      )
      expect(prepareRasmSource('  BANKSET 0\n  nop', 'sna')).toBe(
        'BUILDSNA\n  BANKSET 0\n  nop'
      )
    })

    it('normalizes the legacy syntax', () => {
      expect(prepareRasmSource('  org #4000\nX: equ 1', 'sna')).toBe(
        'BUILDSNA\nBANKSET 0\n  org #4000\nX  equ 1'
      )
    })
  })

  describe('dsk', () => {
    it('saves the normalized source from its ORG address', () => {
      expect(prepareRasmSource('  org #8000\nX: equ 1', 'dsk')).toBe(`
__cpc_playground_start equ #8000
  org #8000
X  equ 1
__cpc_playground_end:
SAVE 'PROGRAM.BIN',__cpc_playground_start,__cpc_playground_end-__cpc_playground_start,DSK,'/output.dsk'
`)
    })
  })
})
