// Markdown helpers shared by the generators and api-diff. No I/O.

/**
 * A Markdown code span for any text: newlines are flattened, and the backtick fence is
 * longer than any backtick run inside the text (padded when the text starts or ends with
 * a backtick), so the span always closes where it should.
 *
 * @param {string} text
 * @param {{ maxLength?: number }} [options] `maxLength` cuts longer text and adds `…`
 */
export function codeSpan(text, { maxLength } = {}) {
  let flat = text.replace(/\n\s*/g, ' ')
  if (maxLength !== undefined && flat.length > maxLength) flat = `${flat.slice(0, maxLength)}…`
  const fence = '`'.repeat(Math.max(0, ...(flat.match(/`+/g) ?? []).map((run) => run.length)) + 1)
  const pad = flat.startsWith('`') || flat.endsWith('`') ? ' ' : ''
  return `${fence}${pad}${flat}${pad}${fence}`
}

/**
 * Escapes a value for a Markdown table cell: backslashes first (so a literal `\` can't
 * swallow the escape added next), then pipes, so a union type like `"a" | "b"` doesn't
 * split into extra columns; a newline becomes a space, as a row must stay on one line.
 *
 * @param {string} text
 */
export function escapeTableCell(text) {
  return text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

/**
 * @param {string[]} headers
 * @param {string[][]} rows already-escaped cells
 */
export function renderTable(headers, rows) {
  const lines = []
  lines.push(`| ${headers.join(' | ')} |`)
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`)
  for (const row of rows) {
    lines.push(`| ${row.join(' | ')} |`)
  }
  return lines.join('\n')
}

/**
 * YAML front matter. Values are JSON-quoted, so `<s-tag>`, colons and commas never need
 * escaping beyond `"` and `\`.
 *
 * @param {Record<string, string>} fields
 */
export function frontmatter(fields) {
  const lines = ['---']
  for (const [key, value] of Object.entries(fields)) {
    lines.push(`${key}: ${JSON.stringify(value)}`)
  }
  lines.push('---')
  return lines.join('\n')
}
