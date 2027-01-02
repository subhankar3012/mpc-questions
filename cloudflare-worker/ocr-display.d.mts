export function displayHtml(paper: {
  extracted_questions_html?: string | null
  ocr_text?: string | null
  ocr_status?: string | null
}): string
export function cleanPageStart(body: string): string
export function scanNote(slug?: string): { href: string, label: string } | null
