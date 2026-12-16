import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { buildTextMap, resolveSuggestionRange } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'

export interface HighlightState {
  suggestions: DocumentSuggestion[]
  activeId: string | null
}

export interface SuggestionHighlightOptions {
  getState: () => HighlightState
}

/** افزونéen نمایشhighlight قرمز برای پیشنهادها داخل متن.
 * وقتی کاربر رویhighlight کلیک می‌کند، منوی کمکی Accept/Show باز می‌شود.
 */
export const SuggestionHighlight = Extension.create<SuggestionHighlightOptions>({
  name: 'suggestionHighlight',

  addOptions() {
    return {
      getState: () => ({ suggestions: [], activeId: null }),
    }
  },

  addProseMirrorPlugins() {
    const getHighlightState = this.options.getState

    return [
      new Plugin({
        key: new PluginKey('suggestionHighlight'),
        props: {
          decorations(state) {
            const { suggestions, activeId } = getHighlightState()
            if (!suggestions || suggestions.length === 0) {
              return DecorationSet.empty
            }

            const map = buildTextMap(state.doc)
            const decorations:Decoration[] = []

            for (const suggestion of suggestions) {
              const range = resolveSuggestionRange(map, suggestion)
              if (!range) continue

              //highlight واحد قرمز برای همه دسته‌ها
              const highlightClass = 'q-suggestion-highlight'

              decorations.push(
                Decoration.inline(range.from, range.to, {
                  class: highlightClass,
                  'data-suggestion-id': suggestion.id,
                  title: suggestion.title,
                }),
              )
            }

            return DecorationSet.create(state.doc, decorations)
          },
        },
      }),
    ]
  }
})