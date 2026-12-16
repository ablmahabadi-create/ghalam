const escapedBreak = /(?:\\r\\n|\\n){2,}|\\r\\n/g

export function restoreEditorLineBreaks(html: string): string {
  if (typeof document === 'undefined' || !html.includes('\\n')) return html

  const template = document.createElement('template')
  template.innerHTML = html
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const candidates: Text[] = []
  while (walker.nextNode()) candidates.push(walker.currentNode as Text)

  let changed = false
  for (const node of candidates) {
    if (node.parentElement?.closest('pre, code, a, script, style, textarea')) continue
    const matches = [...node.data.matchAll(escapedBreak)]
    if (matches.length === 0) continue

    const fragment = document.createDocumentFragment()
    let cursor = 0
    for (const match of matches) {
      fragment.append(node.data.slice(cursor, match.index))
      const count = match[0].match(/\\n/g)?.length ?? 1
      for (let index = 0; index < count; index++) fragment.append(document.createElement('br'))
      cursor = match.index + match[0].length
    }
    fragment.append(node.data.slice(cursor))
    node.replaceWith(fragment)
    changed = true
  }

  return changed ? template.innerHTML : html
}
