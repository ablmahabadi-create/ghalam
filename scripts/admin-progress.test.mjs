import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { COLUMNS, parseCsv, run, validate, renderProgress } from './admin-progress.mjs'

function row(overrides) {
  return {
    id: 'ADM-000',
    phase: 'A00',
    requirement: 'کار آزمایشی',
    priority: 'P0',
    status: 'TODO',
    depends_on: '',
    acceptance: 'پذیرش آزمایشی',
    files: '',
    db_change: '',
    api_ui: '',
    tests: '',
    evidence: '',
    blocker: '',
    next_action: 'گام بعدی',
    updated_utc: '2026-12-16T10:00:00Z',
    ...overrides,
  }
}

function csvOf(rows) {
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  return [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => esc(r[c])).join(','))].join('\n') + '\n'
}

function makeRepo(rows, masterIds = ['ADM-000'], extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-progress-'))
  const admin = path.join(root, 'DOCS', 'admin')
  fs.mkdirSync(path.join(admin, 'evidence'), { recursive: true })
  const master = '# سند\n\n' + masterIds.map((id) => `- ${id} [P0] نیاز`).join('\n') + '\n'
  fs.writeFileSync(path.join(admin, 'ADMIN_MASTER.md'), master, 'utf8')
  fs.writeFileSync(path.join(admin, 'TASKS.csv'), csvOf(rows), 'utf8')
  for (const [rel, content] of Object.entries(extra)) {
    const p = path.join(root, rel)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, content, 'utf8')
  }
  return root
}

const adminDir = (root) => path.join(root, 'DOCS', 'admin')

test('CSV parser handles quotes, commas and newlines inside fields', () => {
  const rows = parseCsv('a,b\n"x, y","line1\nline2"\n"he said ""hi""",z\n')
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'line1\nline2'], ['he said "hi"', 'z']])
})

test('valid dataset passes validation and writes PROGRESS.md', () => {
  const root = makeRepo([
    row({ id: 'ADM-000', status: 'VERIFIED', evidence: 'ADM-000', files: 'README.md' }),
    row({ id: 'ADM-001', depends_on: 'ADM-000' }),
  ], ['ADM-000', 'ADM-001'], { 'README.md': '# r\n' })
  fs.mkdirSync(adminDir(root), { recursive: true })
  fs.writeFileSync(path.join(adminDir(root), 'evidence', 'ADM-000.md'), '# ADM-000\n\nمدرک کافی برای تأیید این کار آزمایشی.\n', 'utf8')
  const result = run(root)
  assert.deepEqual(result.errors, [])
  assert.equal(result.stats.verified, 1)
  assert.equal(result.stats.domain, 2)
  assert.ok(fs.existsSync(path.join(adminDir(root), 'PROGRESS.md')))
})

test('duplicate row id is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000' }), row({ id: 'ADM-000' })], ['ADM-000'])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('تکراری')))
})

test('ID in master missing from CSV is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000' })], ['ADM-000', 'ADM-009'])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('ADM-009')))
})

test('unknown dependency is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', depends_on: 'ADM-099' })])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('وابستگی')))
})

test('cyclic dependency is rejected', () => {
  const root = makeRepo([
    row({ id: 'ADM-000', depends_on: 'ADM-001' }),
    row({ id: 'ADM-001', depends_on: 'ADM-000' }),
  ], ['ADM-000', 'ADM-001'])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('حلقه‌ای')))
})

test('VERIFIED without evidence is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', status: 'VERIFIED', files: 'README.md' })], ['ADM-000'], { 'README.md': '# r\n' })
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('بدون مدرک')))
})

test('VERIFIED with missing evidence file is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', status: 'VERIFIED', evidence: 'ADM-000', files: 'README.md' })], ['ADM-000'], { 'README.md': '# r\n' })
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('evidence/ADM-000.md')))
})

test('VERIFIED with missing referenced file is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', status: 'VERIFIED', evidence: 'ADM-000', files: 'missing.txt' })], ['ADM-000'])
  fs.writeFileSync(path.join(adminDir(root), 'evidence', 'ADM-000.md'), '# ADM-000\n\nمدرک کافی برای تأیید این کار آزمایشی.\n', 'utf8')
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('فایل ارجاعی')))
})

test('BLOCKED without reason is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', status: 'BLOCKED' })])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('BLOCKED')))
})

test('invalid status is rejected', () => {
  const root = makeRepo([row({ id: 'ADM-000', status: 'DONE' })])
  const result = validate(root)
  assert.ok(result.errors.some((e) => e.includes('وضعیت نامعتبر')))
})

test('NOT_APPLICABLE with reason is excluded from denominator', () => {
  const root = makeRepo([
    row({ id: 'ADM-000', status: 'VERIFIED', evidence: 'ADM-000', files: 'N/A' }),
    row({ id: 'ADM-001', status: 'NOT_APPLICABLE', blocker: 'خارج از دامنه محصول' }),
  ], ['ADM-000', 'ADM-001'])
  fs.writeFileSync(path.join(adminDir(root), 'evidence', 'ADM-000.md'), '# ADM-000\n\nمدرک کافی برای تأیید این کار آزمایشی.\n', 'utf8')
  const result = validate(root)
  assert.deepEqual(result.errors, [])
  assert.equal(result.stats.domain, 1)
  assert.equal(result.stats.percent, 100)
})

test('parent task is not counted again when sub-task exists', () => {
  const root = makeRepo([
    row({ id: 'ADM-000', status: 'IN_PROGRESS' }),
    row({ id: 'ADM-000-UI', requirement: 'زیرکار ADM-000 — رابط کاربری', status: 'VERIFIED', evidence: 'ADM-000-UI', files: 'N/A' }),
  ], ['ADM-000'])
  fs.writeFileSync(path.join(adminDir(root), 'evidence', 'ADM-000-UI.md'), '# ADM-000-UI\n\nمدرک کافی برای تأیید این زیرکار آزمایشی.\n', 'utf8')
  const result = validate(root)
  assert.deepEqual(result.errors, [])
  assert.equal(result.stats.leaves, 1)
  assert.equal(result.stats.domain, 1)
  assert.equal(result.stats.percent, 100)
})

test('--check fails on stale PROGRESS.md and passes after regeneration', () => {
  const root = makeRepo([row({ id: 'ADM-000' })])
  const first = run(root, { check: true })
  assert.ok(first.errors.some((e) => e.includes('PROGRESS.md')))
  run(root)
  const second = run(root, { check: true })
  assert.deepEqual(second.errors, [])
  const text = fs.readFileSync(path.join(adminDir(root), 'PROGRESS.md'), 'utf8')
  assert.match(text, /سه اقدام بعدی/)
})

test('renderProgress is deterministic except timestamp', () => {
  const tasks = [row({ id: 'ADM-000' })]
  const a = renderProgress(tasks, { tasks: 1, leaves: 1, domain: 1, verified: 0, percent: 0, notApplicable: 0, parents: 0 })
  const b = renderProgress(tasks, { tasks: 1, leaves: 1, domain: 1, verified: 0, percent: 0, notApplicable: 0, parents: 0 })
  const strip = (s) => s.replace(/آخرین بازتولید \(UTC\): .*/m, '')
  assert.equal(strip(a), strip(b))
})
