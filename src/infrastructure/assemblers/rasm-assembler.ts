/**
 * RASM Assembler Implementation
 * https://github.com/EdouardBERGE/rasm
 */

import type {
  AssemblerConfig,
  IAssembler,
  OutputFormat
} from '@/domain/services/assembler.interface'
import { createRasmErrorParser } from './rasm-error-parser'

const CDN_BASE = import.meta.env.VITE_CDN_BASE ?? '/cdn'

/**
 * The worker prepends 2 lines to the source (see `prepareRasmSource`):
 * - SNA: BUILDSNA + BANKSET
 * - DSK: blank line + __cpc_playground_start equ
 */
const RASM_LINE_OFFSET = 2

export const rasmConfig: AssemblerConfig = {
  type: 'rasm',
  name: 'RASM',
  description:
    'Powerful Z80 assembler by Roudoudou with advanced macro support',
  supportedFormats: ['sna', 'dsk'],
  defaultFormat: 'sna',
  wasmUrl: `${CDN_BASE}/rasm.wasm`,
  jsUrl: `${CDN_BASE}/rasm.js`,
  errorParser: createRasmErrorParser({ lineOffset: RASM_LINE_OFFSET }),
  supportsCpcPlus: true,
  docsUrl: 'https://github.com/EdouardBERGE/rasm'
}

/**
 * Create RASM assembler instance
 */
export function createRasmAssembler(): IAssembler {
  return {
    config: rasmConfig,

    getCompileArgs(sourceFile: string, _outputFile: string): string[] {
      return [sourceFile, '-o', '/output']
    },

    getOutputFilePath(format: OutputFormat): string {
      return format === 'dsk' ? '/output.dsk' : '/output.sna'
    },

    getAlternateOutputPaths(format: OutputFormat): string[] {
      return format === 'dsk'
        ? ['program.dsk', '/program.dsk', 'output.dsk']
        : ['output.sna', '/output.sna']
    }
  }
}
