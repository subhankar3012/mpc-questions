// Presentation only. Keep editor input and the original transcription intact.
const runaway = /(?:\\ ){40,}/
// Visually checked double spreads. Other shared upload folders are not evidence
// of a continuation. Do not move a scan or combine two papers' transcriptions.
const spreads = [
  ['b-sc-zool-sem-1-botany-minor-core-1-1-us-i-bot-c-1-1-major-semester-2024',
   'b-sc-zool-sem-1-botany-major-us-i-bot-c-1-2-major-semester-2024', 'Botany 1.1', 'Botany 1.2'],
  ['b-sc-zool-sem-1-evs-disaster-management-aec-i-us-i-aec-i-evs-dm-i-semester-2024',
   'b-sc-zool-sem-1-botany-mdc-us-i-mdc-bot-1-semester-2024', 'Environmental Studies', 'Botany MDC']
]
export function scanNote(slug) {
  for (const [previous, next, left, right] of spreads) {
    if (slug === previous) return { href: '/questions/' + next,
      label: 'See page 4 of ' + left + ' on the left side of the next scan.' }
    if (slug === next) return { href: '/questions/' + previous,
      label: right + ' starts on the right. The left side continues ' + left + '.' }
  }
  return null
}
const escapeText = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export function cleanPageStart(body) {
  // Only the provider's first line is a page directive. Keep real marks and codes.
  return body.replace(/^(?:OUTPUT[ \t]+)?PAGE:[ \t]*([^\r\n]*)(?:\r?\n|$)/i, (original, value) => {
    const tag = value.trim()
    if (/^(?:\d{1,3}|\?|F\.M\.|(?:1_(?:if|of)_)?Full[ _]Marks\s*\/F\.M\.\/[ _]?Time[ _]header(?:[ _]else[ _]\?)?)$/i.test(tag.replace(/\s*\/\s*/g, '/'))) return ''
    if (/^(?:(?:Full marks?|F\.M\.)\s*[-:]\s*\d+|[A-Z]{2}-[A-Z0-9-]+)$/i.test(tag)) return tag + '\n'
    return original
  })
}

export function displayHtml({ extracted_questions_html: html, ocr_text: text, ocr_status: status }) {
  if (!html?.trim()) return text?.trim() ? '<p>' + escapeText(text).replace(/\n/g, '<br>') + '</p>' : ''
  if (status !== 'auto_extracted') return html
  return html.replace(/(<div class="plain-page-body"[^>]*>)([\s\S]*?)(<\/div>)/g, (_, start, body, end) => {
    let value = cleanPageStart(body)
      .replace(/&lt;br\s*\/?&gt;/gi, ' ')
      .replace(/&lt;(?:\/?center|\/div|div align=&quot;right&quot;)&gt;/gi, '')
    // Recover only a broken final block, matching the same question in the
    // independent plain transcription. Never guess missing words or options.
    if (runaway.test(value) && value.includes('&lt;h2&gt;') && text && !runaway.test(text)) {
      const prefix = value.split(runaway)[0]
      const line = prefix.lastIndexOf('\n') + 1
      const anchor = prefix.slice(line).split('$')[0].trim()
      const offset = text.indexOf(anchor)
      if (anchor.length >= 20 && offset >= 0 && offset === text.lastIndexOf(anchor) && html.endsWith(body + end + '</section>')) {
        value = prefix.slice(0, line) + escapeText(text.slice(offset))
      }
    }
    return start + value + end
  })
}
