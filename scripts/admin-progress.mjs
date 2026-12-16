#!/usr/bin/env node
// Generate and validate DOCS/admin/PROGRESS.md from DOCS/admin/TASKS.csv.
// Usage:
//   node scripts/admin-progress.mjs            write PROGRESS.md and validate
//   node scripts/admin-progress.mjs --write    same as above
//   node scripts/admin-progress.mjs --check    validate and fail if PROGRESS.md is stale
//   node scripts/admin-progress.mjs --dir DIR  use DIR as repo root (tests)
// Exit code 0 = ok, 1 = validation or staleness error.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const COLUMNS = [
  'id', 'phase', 'requirement', 'priority', 'status', 'depends_on',
  'acceptance', 'files', 'db_change', 'api_ui', 'tests', 'evidence',
  'blocker', 'next_action', 'updated_utc',
]

export const STATUSES = ['TODO', 'IN_PROGRESS', 'IMPLEMENTED', 'VERIFIED', 'BLOCKED', 'DEFERRED', 'NOT_APPLICABLE']
export const PRIORITIES = ['P0', 'P1', 'P2']
export const PHASES = ['A00', 'A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09']
export const PHASE_TITLES = {
  A00: 'شناخت مخزن و خط مبنا',
  A01: 'ساخت واقعی دیتابیس و مسیر ارتقا',
  A02: 'سازگاری کتاب، فصل و ویرایشگر',
  A03: 'هویت، مجوز و ثبت عملیات',
  A04: 'پوسته و ابزار مشترک مدیریت',
  A05: 'کاربران، نقش‌ها، منوها و حساب مدیر',
  A06: 'مرکز عملیات کتاب‌ها',
  A07: 'تنظیمات، چاپ و شیوه‌نامه',
  A08: 'داشبورد، گزارش و پیگیری عملیات',
  A09: 'آزمون تحویل و مستندات بهره‌برداری',
}

/** RFC-4180-style parser (quotes, doubled quotes, commas and newlines inside quotes). */
export function parseCsv(text) {
  const src = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++ }
        else inQuotes = false
      } else field += ch
      continue
    }
    if (ch === '"') { inQuotes = true; continue }
    if (ch === ',') { row.push(field); field = ''; continue }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field); field = ''
      if (!(row.length === 1 && row[0] === '')) rows.push(row)
      row = []
      continue
    }
    field += ch
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

export function serializeCsvField(value) {
  const s = String(value ?? '')
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

function splitList(value) {
  return String(value ?? '')
    .split(/[;؛]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function readTasksCsv(file) {
  const raw = fs.readFileSync(file, 'utf8')
  const rows = parseCsv(raw)
  if (rows.length === 0) return { error: 'TASKS.csv خالی است.' }
  const header = rows[0]
  if (header.length !== COLUMNS.length || header.some((h, i) => h !== COLUMNS[i])) {
    return { error: `سرستون TASKS.csv با قرارداد نمی‌خواند. انتظار: ${COLUMNS.join(',')}` }
  }
  const tasks = rows.slice(1).map((cells, index) => {
    if (cells.length !== COLUMNS.length) {
      return { __error: `سطر ${index + 2}: تعداد ستون‌ها ${cells.length} است، باید ${COLUMNS.length} باشد.` }
    }
    return Object.fromEntries(COLUMNS.map((c, i) => [c, cells[i]]))
  })
  return { tasks }
}

/** Validate repository memory. Returns { errors, tasks, stats }. */
export function validate(rootDir) {
  const errors = []
  const adminDir = path.join(rootDir, 'DOCS', 'admin')
  const csvPath = path.join(adminDir, 'TASKS.csv')
  const masterPath = path.join(adminDir, 'ADMIN_MASTER.md')
  const evidenceDir = path.join(adminDir, 'evidence')

  if (!fs.existsSync(csvPath)) return { errors: ['DOCS/admin/TASKS.csv یافت نشد.'] }
  const parsed = readTasksCsv(csvPath)
  if (parsed.error) return { errors: [parsed.error] }
  if (parsed.tasks.some((t) => t.__error)) {
    return { errors: parsed.tasks.filter((t) => t.__error).map((t) => t.__error) }
  }
  const tasks = parsed.tasks
  const byId = new Map()

  for (const task of tasks) {
    const id = task.id.trim()
    task.id = id
    if (!/^ADM-\d{3}(?:-[A-Z0-9]+)?$/.test(id)) errors.push(`شناسه نامعتبر: «${task.id}»`)
    if (byId.has(id)) errors.push(`شناسه تکراری: ${id}`)
    else byId.set(id, task)
  }

  for (const task of tasks) {
    const where = `${task.id || '(بدون شناسه)'}`
    if (!PHASES.includes(task.phase.trim())) errors.push(`${where}: فاز نامعتبر «${task.phase}».`)
    if (!PRIORITIES.includes(task.priority.trim())) errors.push(`${where}: اولویت نامعتبر «${task.priority}».`)
    if (!STATUSES.includes(task.status.trim())) errors.push(`${where}: وضعیت نامعتبر «${task.status}».`)
    if (!task.requirement.trim()) errors.push(`${where}: شرح نیاز خالی است.`)
    if (!task.acceptance.trim()) errors.push(`${where}: معیار پذیرش خالی است.`)
    if (!task.next_action.trim()) errors.push(`${where}: اقدام بعدی خالی است.`)
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(task.updated_utc.trim())) {
      errors.push(`${where}: updated_utc باید UTC و به شکل YYYY-MM-DDTHH:MM:SSZ باشد.`)
    }

    const status = task.status.trim()
    const evidenceIds = splitList(task.evidence)
    if (status === 'VERIFIED') {
      if (evidenceIds.length === 0) {
        errors.push(`${where}: وضعیت VERIFIED بدون مدرک مجاز نیست.`)
      } else {
        for (const ev of evidenceIds) {
          const evFile = path.join(evidenceDir, `${ev}.md`)
          if (!/^ADM-\d{3}(?:-[A-Z0-9]+)?$/.test(ev)) errors.push(`${where}: شناسه مدرک نامعتبر «${ev}».`)
          else if (!fs.existsSync(evFile) || fs.statSync(evFile).size < 40) {
            errors.push(`${where}: فایل مدرک evidence/${ev}.md وجود ندارد یا خالی است.`)
          }
        }
      }
      const fileEntries = splitList(task.files)
      if (fileEntries.length === 0) {
        errors.push(`${where}: وضعیت VERIFIED بدون فایل ارجاعی مجاز نیست.`)
      } else {
        for (const entry of fileEntries) {
          if (entry.startsWith('N/A')) continue
          const rel = entry.replace(/^`|`$/g, '')
          if (!fs.existsSync(path.join(rootDir, rel))) {
            errors.push(`${where}: فایل ارجاعی «${rel}» وجود ندارد.`)
          }
        }
      }
    }
    if (status === 'BLOCKED' && !task.blocker.trim()) {
      errors.push(`${where}: وضعیت BLOCKED بدون علت مانع مجاز نیست.`)
    }
    if (status === 'NOT_APPLICABLE' && !task.blocker.trim()) {
      errors.push(`${where}: وضعیت NOT_APPLICABLE بدون دلیل مستند مجاز نیست.`)
    }
    if (status === 'DEFERRED' && !task.blocker.trim()) {
      errors.push(`${where}: وضعیت DEFERRED بدون ثبت تصمیم مالک مجاز نیست.`)
    }
  }

  // Dependencies
  for (const task of tasks) {
    const deps = splitList(task.depends_on)
    for (const dep of deps) {
      if (!byId.has(dep)) errors.push(`${task.id}: وابستگی «${dep}» در جدول وجود ندارد.`)
      if (dep === task.id) errors.push(`${task.id}: وابستگی به خود مجاز نیست.`)
    }
  }
  // Cycle detection (DFS colors)
  const color = new Map()
  const stack = []
  const visit = (id) => {
    if (color.get(id) === 1) {
      const start = stack.indexOf(id)
      errors.push(`وابستگی حلقه‌ای: ${[...stack.slice(start), id].join(' → ')}`)
      return
    }
    if (color.get(id) === 2) return
    color.set(id, 1)
    stack.push(id)
    const task = byId.get(id)
    for (const dep of splitList(task?.depends_on)) if (byId.has(dep)) visit(dep)
    stack.pop()
    color.set(id, 2)
  }
  for (const id of byId.keys()) visit(id)

  // Cross-check master document IDs
  if (!fs.existsSync(masterPath)) {
    errors.push('DOCS/admin/ADMIN_MASTER.md یافت نشد.')
  } else {
    const master = fs.readFileSync(masterPath, 'utf8')
    const masterIds = [...new Set([...master.matchAll(/ADM-\d{3}/g)].map((m) => m[0]))]
    for (const id of masterIds) {
      if (!byId.has(id)) errors.push(`شناسه سند اصلی در TASKS.csv نیست: ${id}`)
    }
    for (const id of byId.keys()) {
      if (!masterIds.includes(id) && !byId.get(id).requirement.includes('زیرکار')) {
        // New IDs are allowed, but they must point to a parent task.
        const parentRef = byId.get(id).requirement.match(/ADM-\d{3}/)
        if (!parentRef) errors.push(`${id}: شناسه تازه باید در شرح نیاز به والد ارجاع دهد.`)
      }
    }
  }

  // Stats
  const parentIds = new Set()
  for (const task of tasks) {
    const m = task.requirement.match(/زیرکار\s+(ADM-\d{3})/)
    if (m && byId.has(m[1])) parentIds.add(m[1])
  }
  const leaves = tasks.filter((t) => !parentIds.has(t.id))
  const justifiedNa = leaves.filter((t) => t.status.trim() === 'NOT_APPLICABLE' && t.blocker.trim())
  const domain = leaves.filter((t) => !justifiedNa.includes(t))
  const verified = leaves.filter((t) => t.status.trim() === 'VERIFIED')
  const stats = {
    tasks: tasks.length,
    leaves: leaves.length,
    domain: domain.length,
    verified: verified.length,
    percent: domain.length === 0 ? null : Math.round((verified.length / domain.length) * 1000) / 10,
    notApplicable: justifiedNa.length,
    parents: parentIds.size,
  }

  return { errors, tasks, stats }
}

function statusLabel(status) {
  return {
    TODO: 'باز (TODO)',
    IN_PROGRESS: 'در جریان (IN_PROGRESS)',
    IMPLEMENTED: 'پیاده‌شده، در انتظار تأیید (IMPLEMENTED)',
    VERIFIED: 'تأییدشده (VERIFIED)',
    BLOCKED: 'مسدود (BLOCKED)',
    DEFERRED: 'معوق (DEFERRED)',
    NOT_APPLICABLE: 'نامرتبط (NOT_APPLICABLE)',
  }[status] ?? status
}

export function renderProgress(tasks, stats) {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  const lines = []
  lines.push('# پیشرفت اجرای پنل مدیریت و پایگاه داده «قلم آخر»')
  lines.push('')
  lines.push('> این فایل از `DOCS/admin/TASKS.csv` تولید می‌شود. آن را دستی ویرایش نکنید؛ با `node scripts/admin-progress.mjs` بازتولید کنید و با `--check` بررسی کنید.')
  lines.push('')
  lines.push(`آخرین بازتولید (UTC): ${now}`)
  lines.push('')
  lines.push('## پیشرفت کلی')
  lines.push('')
  if (stats.percent === null) {
    lines.push('- درصد پیشرفت: نامشخص (مخرج صفر؛ همه کارها نامرتبط یا هنوز وارد نشده‌اند)')
  } else {
    lines.push(`- درصد پیشرفت: ${stats.percent}٪ — ${stats.verified} برگ VERIFIED از ${stats.domain} برگ دامنه`)
  }
  lines.push(`- کل ردیف‌ها: ${stats.tasks} — برگ‌ها: ${stats.leaves} — والدها (دوباره شمرده نمی‌شوند): ${stats.parents} — NOT_APPLICABLE موجه (از دامنه خارج): ${stats.notApplicable}`)
  lines.push('- «معوق» و «مسدود» موفق حساب نمی‌شوند؛ «کد نوشته شد» مساوی «تأیید شد» نیست.')
  lines.push('')
  lines.push('## وضعیت هر فاز')
  lines.push('')
  lines.push('| فاز | عنوان | VERIFIED | دامنه | IMPLEMENTED | TODO | IN_PROGRESS | BLOCKED | DEFERRED | NOT_APPLICABLE |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const phase of PHASES) {
    const rows = tasks.filter((t) => t.phase.trim() === phase)
    if (rows.length === 0) continue
    const count = (s) => rows.filter((t) => t.status.trim() === s).length
    const na = rows.filter((t) => t.status.trim() === 'NOT_APPLICABLE' && t.blocker.trim()).length
    const domain = rows.filter((t) => t.status.trim() !== 'NOT_APPLICABLE' || !t.blocker.trim()).length
    lines.push(`| ${phase} | ${PHASE_TITLES[phase] ?? ''} | ${count('VERIFIED')} | ${domain} | ${count('IMPLEMENTED')} | ${count('TODO')} | ${count('IN_PROGRESS')} | ${count('BLOCKED')} | ${count('DEFERRED')} | ${na} |`)
  }
  lines.push('')

  const section = (title, rows, renderRow) => {
    lines.push(`## ${title}`)
    lines.push('')
    if (rows.length === 0) lines.push('- موردی نیست.')
    else for (const t of rows) lines.push(renderRow(t))
    lines.push('')
  }

  section('تأییدشده (VERIFIED)', tasks.filter((t) => t.status.trim() === 'VERIFIED'),
    (t) => `- **${t.id}** (${t.phase}, ${t.priority}): ${t.requirement} — مدرک: ${splitList(t.evidence).map((e) => `[evidence/${e}.md](evidence/${e}.md)`).join('، ')}`)
  section('پیاده‌شده، در انتظار تأیید (IMPLEMENTED)', tasks.filter((t) => t.status.trim() === 'IMPLEMENTED'),
    (t) => `- **${t.id}** (${t.phase}, ${t.priority}): ${t.requirement} — اقدام بعدی: ${t.next_action}`)
  section('در جریان (IN_PROGRESS)', tasks.filter((t) => t.status.trim() === 'IN_PROGRESS'),
    (t) => `- **${t.id}** (${t.phase}, ${t.priority}): ${t.requirement} — اقدام بعدی: ${t.next_action}`)
  section('باز (TODO)', tasks.filter((t) => t.status.trim() === 'TODO'),
    (t) => `- **${t.id}** (${t.phase}, ${t.priority}): ${t.requirement}`)
  section('مسدود (BLOCKED)', tasks.filter((t) => t.status.trim() === 'BLOCKED'),
    (t) => `- **${t.id}** (${t.phase}): ${t.requirement} — مانع: ${t.blocker} — اقدام بعدی: ${t.next_action}`)
  section('معوق (DEFERRED)', tasks.filter((t) => t.status.trim() === 'DEFERRED'),
    (t) => `- **${t.id}** (${t.phase}): ${t.requirement} — تصمیم مالک: ${t.blocker}`)
  section('نامرتبط (NOT_APPLICABLE)', tasks.filter((t) => t.status.trim() === 'NOT_APPLICABLE'),
    (t) => `- **${t.id}** (${t.phase}): ${t.requirement} — دلیل: ${t.blocker}`)

  // Next three actions: ready tasks (deps all VERIFIED) ordered by phase then priority then id.
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const ready = tasks.filter((t) => {
    const s = t.status.trim()
    if (!['TODO', 'IN_PROGRESS', 'BLOCKED'].includes(s)) return false
    const deps = splitList(t.depends_on)
    return deps.every((d) => byId.get(d)?.status.trim() === 'VERIFIED')
  })
  const prioRank = { P0: 0, P1: 1, P2: 2 }
  ready.sort((a, b) => a.phase.localeCompare(b.phase) || prioRank[a.priority] - prioRank[b.priority] || a.id.localeCompare(b.id))
  lines.push('## سه اقدام بعدی')
  lines.push('')
  if (ready.length === 0) lines.push('- کار آماده اجرا نیست؛ وابستگی‌ها را بررسی کنید.')
  else ready.slice(0, 3).forEach((t, i) => lines.push(`${i + 1}. **${t.id}** (${t.phase}, ${t.priority}, ${statusLabel(t.status.trim())}): ${t.next_action}`))
  lines.push('')
  return lines.join('\n')
}

export function run(rootDir, { check = false } = {}) {
  const result = validate(rootDir)
  if (result.errors.length > 0) return result
  const progressPath = path.join(rootDir, 'DOCS', 'admin', 'PROGRESS.md')
  const expected = renderProgress(result.tasks, result.stats)
  if (check) {
    const current = fs.existsSync(progressPath) ? fs.readFileSync(progressPath, 'utf8') : ''
    const stripTime = (s) => s.replace(/^آخرین بازتولید \(UTC\): .*$/m, '')
    if (stripTime(current) !== stripTime(expected)) {
      result.errors.push('PROGRESS.md با TASKS.csv همگام نیست؛ `node scripts/admin-progress.mjs` را اجرا کنید.')
    }
  } else {
    fs.writeFileSync(progressPath, expected, 'utf8')
  }
  return result
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const check = args.includes('--check')
  const dirIndex = args.indexOf('--dir')
  const root = dirIndex >= 0 && args[dirIndex + 1]
    ? path.resolve(args[dirIndex + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const result = run(root, { check })
  if (result.errors.length > 0) {
    console.error('خطا در حافظه پروژه:')
    for (const err of result.errors) console.error(' - ' + err)
    process.exit(1)
  }
  console.log(`OK — ${result.stats.verified}/${result.stats.domain} VERIFIED (${result.stats.percent ?? 'نامشخص'}٪)`)
}
