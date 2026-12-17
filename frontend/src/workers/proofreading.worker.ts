import { analyzeProofreading } from '@/lib/proofreading/engine'
import { loadPersianLexicon } from '@/lib/proofreading/persian-lexicon'
import type { PersianLexicon } from '@/lib/proofreading/persian-lexicon'
import type { BookStyleGuide } from '@/lib/proofreading/book-style-guide'

interface WorkerRequest {
  requestId: number
  text: string
  protectedRanges: { start: number; end: number }[]
  style?: Pick<BookStyleGuide, 'virastarEnabled' | 'compoundsEnabled' | 'protectedTerms'>
}

interface WorkerResponse {
  requestId: number
  suggestions: ReturnType<typeof analyzeProofreading>
  error?: string
}

let lexiconPromise: Promise<PersianLexicon> | null = null

function getLexicon(): Promise<PersianLexicon> {
  lexiconPromise ??= loadPersianLexicon()
  return lexiconPromise
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { requestId, text, protectedRanges, style } = event.data
  try {
    const lexicon = await getLexicon()
    const suggestions = analyzeProofreading({ text, protectedRanges, lexicon, style })
    const response: WorkerResponse = { requestId, suggestions }
    self.postMessage(response)
  } catch (cause) {
    const response: WorkerResponse = { requestId, suggestions: [], error: String(cause) }
    self.postMessage(response)
  }
}