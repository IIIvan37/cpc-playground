import { describe, expect, it } from 'vitest'
import { createRasmAssembler, rasmConfig } from '../rasm-assembler'

describe('RASM Assembler', () => {
  describe('rasmConfig', () => {
    it('should have correct type', () => {
      expect(rasmConfig.type).toBe('rasm')
    })

    it('should have correct name', () => {
      expect(rasmConfig.name).toBe('RASM')
    })

    it('should support sna and dsk formats', () => {
      expect(rasmConfig.supportedFormats).toContain('sna')
      expect(rasmConfig.supportedFormats).toContain('dsk')
    })

    it('should default to sna format', () => {
      expect(rasmConfig.defaultFormat).toBe('sna')
    })

    it('should support CPC Plus', () => {
      expect(rasmConfig.supportsCpcPlus).toBe(true)
    })

    it('should have error parser', () => {
      expect(rasmConfig.errorParser).toBeDefined()
      expect(rasmConfig.errorParser.extractLineNumber).toBeInstanceOf(Function)
    })
  })

  describe('createRasmAssembler', () => {
    const assembler = createRasmAssembler()

    it('should return assembler with config', () => {
      expect(assembler.config).toBe(rasmConfig)
    })

    describe('getCompileArgs', () => {
      it('should return correct arguments', () => {
        const args = assembler.getCompileArgs('/input.asm', '/output')
        expect(args).toEqual(['/input.asm', '-o', '/output'])
      })
    })

    describe('getOutputFilePath', () => {
      it('should return .sna path for sna format', () => {
        expect(assembler.getOutputFilePath('sna')).toBe('/output.sna')
      })

      it('should return .dsk path for dsk format', () => {
        expect(assembler.getOutputFilePath('dsk')).toBe('/output.dsk')
      })
    })

    describe('getAlternateOutputPaths', () => {
      it('should return alternate paths for sna', () => {
        const paths = assembler.getAlternateOutputPaths('sna')
        expect(paths).toContain('output.sna')
      })

      it('should return alternate paths for dsk', () => {
        const paths = assembler.getAlternateOutputPaths('dsk')
        expect(paths).toContain('program.dsk')
        expect(paths).toContain('output.dsk')
      })
    })
  })
})
