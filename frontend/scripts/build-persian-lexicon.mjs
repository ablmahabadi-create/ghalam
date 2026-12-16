import { readFileSync, writeFileSync } from 'node:fs'

const [wordsPath, verbsPath, licensePath] = process.argv.slice(2)
if (!wordsPath || !verbsPath || !licensePath) throw new Error('Pass Hazm words.dat, verbs.dat and LICENSE paths')

const rows = new Map()
for (const line of readFileSync(wordsPath, 'utf8').split(/\r?\n/)) {
  const [word, count, tags] = line.split('\t')
  if (!word || !tags || !/^[\p{Script=Arabic}\p{M}\u200c]+$/u.test(word)) continue
  const frequency = Number(count) || 0
  const nominal = tags.split(',').some((tag) => tag === 'N' || tag === 'AJ')
  const previous = rows.get(word)
  rows.set(word, [Math.max(previous?.[0] ?? 0, frequency), nominal || previous?.[1] === true])
}

const data = [...rows].map(([word, [frequency, nominal]]) => `${word}\t${frequency}\t${Number(nominal)}`)
const stemPattern = /^[\p{Script=Arabic}\p{M}\u200c]*$/u
const verbRows = readFileSync(verbsPath, 'utf8').split(/\r?\n/).flatMap((line) => {
  const [past, present, extra] = line.trim().split('#')
  if (extra !== undefined || !present || !stemPattern.test(past) || !stemPattern.test(present)) return []
  return [`#verb\t${past}\t${present}`]
})
writeFileSync(new URL('../public/persian-lexicon-hazm.txt', import.meta.url), [...data, ...verbRows].join('\n') + '\n')
writeFileSync(new URL('../public/persian-lexicon-hazm-LICENSE.txt', import.meta.url), readFileSync(licensePath))
console.log(`${rows.size} Persian entries and ${verbRows.length} verb stem pairs`)
