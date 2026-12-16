export interface PersianLexicon {
  words: Map<string, number>
  nominal: Set<string>
  compounds: Map<string, { form: string; count: number }>
  hamzaSpellings: Map<string, string>
  verbForms: Set<string>
}

const pastEndings = ['', 'م', 'ی', 'یم', 'ید', 'ند']
const presentEndings = ['م', 'ی', 'د', 'یم', 'ید', 'ند']

export function compactPersianWord(word: string) {
  return word.replace(/[\u200c\p{M}]/gu, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
}

export function parsePersianLexicon(data: string): PersianLexicon {
  const lexicon: PersianLexicon = { words: new Map(), nominal: new Set(), compounds: new Map(), hamzaSpellings: new Map(), verbForms: new Set() }
  const ambiguousSpellings = new Set<string>()
  for (const row of data.split('\n')) {
    const [word, frequency, nominal] = row.split('\t')
    if (word === '#verb') {
      if (frequency) for (const ending of pastEndings) lexicon.verbForms.add(compactPersianWord(frequency + ending))
      if (nominal) for (const ending of presentEndings) lexicon.verbForms.add(compactPersianWord(nominal + ending))
      continue
    }
    if (!word || !frequency) continue
    const count = Number(frequency)
    lexicon.words.set(word, count)
    if (nominal === '1') lexicon.nominal.add(word)
    if (word.includes('أ') && nominal === '1' && count >= 100) {
      const plain = word.replace(/أ/g, 'ا')
      if (lexicon.hamzaSpellings.has(plain)) ambiguousSpellings.add(plain)
      lexicon.hamzaSpellings.set(plain, word)
    }
    if (!word.includes('\u200c')) continue
    const compact = compactPersianWord(word)
    const previous = lexicon.compounds.get(compact)
    if (!previous || previous.count < count) lexicon.compounds.set(compact, { form: word, count })
  }
  for (const plain of lexicon.hamzaSpellings.keys()) {
    if (ambiguousSpellings.has(plain) || lexicon.nominal.has(plain) || (lexicon.words.get(plain) ?? 0) > 0) {
      lexicon.hamzaSpellings.delete(plain)
    }
  }
  return lexicon
}

let pending: Promise<PersianLexicon> | undefined

export function loadPersianLexicon(): Promise<PersianLexicon> {
  pending ??= fetch('/persian-lexicon-hazm.txt')
    .then((response) => {
      if (!response.ok) throw new Error('Could not load Persian lexicon')
      return response.text()
    })
    .then(parsePersianLexicon)
    .catch((error: unknown) => {
      pending = undefined
      throw error
    })
  return pending
}
