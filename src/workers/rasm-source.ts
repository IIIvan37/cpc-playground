export interface ProjectFile {
  name: string
  content: string
  projectName?: string // Optional project name for namespacing
}

// Low enough for large programs, clear of the RST vectors that they patch
const DEFAULT_ORIGIN = '#1000'

const EQU_AFTER_COLON =
  /^([ \t]*[.@]?[A-Za-z_](?:[\w.]|\{\w+\})*)[ \t]*:([ \t]*equ\b)/i

// Matches up to the parenthesis, where `0+` marks the operand as a value.
// A macro parameter `{…}` can hold a register: leave it alone.
const BEFORE_PARENTHESISED_VALUE =
  /^\s*(?:add|adc|sub|sbc|and|or|xor|cp)[ \t]+(?:a[ \t]*,[ \t]*)?(?=\((?!\s*(?:hl|ix|iy)\b)[^{]*\)\s*$)/i

const REPT = /^(\s*)rept(?=[ \t]+(?!equ\b|=)\S)/i
const ENDR = /^(\s*)endr(?=\s*$)/i

// A colon separates statements only outside comments and strings
const CODE = /^[^;"']*/

/**
 * Rewrites the old RASM syntax that RASM 3 rejects.
 * Keeps the line count, so that error lines still match the editor.
 */
export function normalizeLegacySyntax(source: string): string {
  // Without `endr`, `rept` is a macro of the user
  const hasEndr = /\bendr\b/i.test(source)
  // `endr` is also a legal label: rename it only to close a renamed `rept`
  let hasRept = false

  const normalizeStatement = (statement: string): string => {
    if (hasEndr && REPT.test(statement)) {
      hasRept = true
      return statement.replace(REPT, '$1repeat')
    }
    if (hasRept && ENDR.test(statement)) {
      return statement.replace(ENDR, '$1rend')
    }
    return statement.replace(BEFORE_PARENTHESISED_VALUE, '$&0+')
  }

  const normalizeCode = (code: string): string =>
    code
      .replace(EQU_AFTER_COLON, '$1 $2')
      .split(':')
      .map(normalizeStatement)
      .join(':')

  return source
    .split('\n')
    .map((line) => line.replace(CODE, normalizeCode))
    .join('\n')
}

function prepareDskSource(source: string): string {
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

const STRING_OR_COMMENT = /"[^"\n]*"|'[^'\n]*'|;.*/g
const LAYOUT_DIRECTIVE =
  /(?:^|:)[ \t]*(?:[^\s:]+[ \t]+)?(?:org|run|buildsna|bankset)\b/im

function setsMemoryLayout(source: string): boolean {
  return LAYOUT_DIRECTIVE.test(source.replace(STRING_OR_COMMENT, ''))
}

function prepareSnaSource(source: string): string {
  const hasBuildsna = /^[ \t]*BUILDSNA\b/im.test(source)
  const hasBankset = /^[ \t]*BANKSET\b/im.test(source)
  const defaultOrigin = setsMemoryLayout(source)
    ? ''
    : ` : ORG ${DEFAULT_ORIGIN} : RUN $`

  // The error parser always subtracts 2 lines: keep a blank line for a
  // directive that the source already has
  const buildsna = hasBuildsna ? '' : 'BUILDSNA'
  const bankset = hasBankset ? '' : `BANKSET 0${defaultOrigin}`
  return `${buildsna}\n${bankset}\n${source}`
}

/**
 * Rewrites the old syntax and adds the directives that produce the output file.
 * A snapshot source that sets no memory layout loads and starts at #1000.
 */
export function prepareRasmSource(
  source: string,
  outputFormat: 'sna' | 'dsk'
): string {
  const normalized = normalizeLegacySyntax(source)

  return outputFormat === 'sna'
    ? prepareSnaSource(normalized)
    : prepareDskSource(normalized)
}

/** Rewrites the old syntax of the included files and gives their RASM path. */
export function prepareAdditionalFiles(
  files: ProjectFile[]
): { path: string; content: string }[] {
  return files.map(({ name, content, projectName }) => ({
    path: projectName ? `/${projectName}/${name}` : `/${name}`,
    content: normalizeLegacySyntax(content)
  }))
}
