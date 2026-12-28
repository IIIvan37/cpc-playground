// Low enough for large programs, clear of the RST vectors that they patch
const DEFAULT_ORIGIN = '#1000'

const EQU_AFTER_COLON =
  /^([ \t]*[.@]?[A-Za-z_](?:[\w.]|\{\w+\})*)[ \t]*:([ \t]*equ\b)/i

const PARENTHESISED_VALUE =
  /^(?<opcode>\s*(?:add|adc|sub|sbc|and|or|xor|cp)[ \t]+(?:a[ \t]*,[ \t]*)?)(?<value>\((?!\s*(?:hl|ix|iy)\b).*\)\s*)$/i

const REPT = /^(\s*)rept(?=[ \t]+(?!equ\b)\S)/i
const ENDR = /^(\s*)endr(?=\s*$)/i

function normalizeLine(
  line: string,
  normalizeStatement: (statement: string) => string
): string {
  // A colon separates statements only outside comments and strings
  const literalStart = line.search(/[;"']/)
  const codeEnd = literalStart === -1 ? line.length : literalStart
  const code = line.slice(0, codeEnd).replace(EQU_AFTER_COLON, '$1 $2')

  return code.split(':').map(normalizeStatement).join(':') + line.slice(codeEnd)
}

/**
 * Rewrites the old RASM syntax that RASM 3 rejects.
 * Keeps the line count, so that error lines still match the editor.
 */
export function normalizeLegacySyntax(source: string): string {
  // `endr` is also a legal label: rename it only to close a renamed `rept`
  let hasRept = false

  const normalizeStatement = (statement: string): string => {
    if (REPT.test(statement)) {
      hasRept = true
      return statement.replace(REPT, '$1repeat')
    }
    if (hasRept && ENDR.test(statement)) {
      return statement.replace(ENDR, '$1rend')
    }
    return statement.replace(PARENTHESISED_VALUE, '$<opcode>0+$<value>')
  }

  return source
    .split('\n')
    .map((line) => normalizeLine(line, normalizeStatement))
    .join('\n')
}

function prepareDskSource(source: string): string {
  // [&$#]? matches optional prefix, [\\da-f]+ matches hex digits (case insensitive via /i flag)
  const orgPattern = /org\s+[&$#]?([\da-f]+)/i
  const orgMatch = orgPattern.exec(source)
  const orgAddress = orgMatch ? `#${orgMatch[1]}` : '#4000'

  return `
__cpc_playground_start equ ${orgAddress}
${source}
__cpc_playground_end:
SAVE 'PROGRAM.BIN',__cpc_playground_start,__cpc_playground_end-__cpc_playground_start,DSK,'/output.dsk'
`
}

function setsAddress(source: string): boolean {
  const code = source.replace(/;.*/g, '')
  return /(?:^|:)[ \t]*(?:[\w.]+:?[ \t]+)?(?:org|run)\b/im.test(code)
}

function prepareSnaSource(source: string): string {
  const hasBuildsna = /^\s*BUILDSNA\b/im.test(source)
  const hasBankset = /^\s*BANKSET\b/im.test(source)
  const needsOrigin = !hasBuildsna && !hasBankset && !setsAddress(source)

  // The error parser subtracts a fixed header of 2 lines: keep ORG on line 2
  const origin = needsOrigin ? ` : ORG ${DEFAULT_ORIGIN} : RUN $` : ''

  let result = source
  if (!hasBankset) {
    result = `BANKSET 0${origin}\n${result}`
  }
  if (!hasBuildsna) {
    result = `BUILDSNA\n${result}`
  }
  return result
}

/** Adds the directives that produce the output file. */
export function prepareRasmSource(
  source: string,
  outputFormat: 'sna' | 'dsk'
): string {
  const normalized = normalizeLegacySyntax(source)

  return outputFormat === 'sna'
    ? prepareSnaSource(normalized)
    : prepareDskSource(normalized)
}
