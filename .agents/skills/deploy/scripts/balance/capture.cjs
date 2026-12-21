const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { parseEnv } = require('node:util')
const { PGlite } = require('@electric-sql/pglite')
const { Client } = require('pg')
const { parse } = require('pg-connection-string')

const migration = /^migration\/V(\d{3})_(\d{8})__[a-z0-9_]+\.sql$/
const parameters = `SELECT g.name AS obj, p.name AS param, pv.value
  FROM parameter_values pv
  LEFT JOIN game_objects g ON g.id = pv.game_object_id
  LEFT JOIN parameters p ON p.id = pv.parameter_id`

function git(dir, ...args) {
  return execFileSync('git', ['-C', dir, ...args], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// 실제 DB에는 SELECT만 보내고 마이그레이션은 메모리 안에서만 실행한다.
async function replay(repo, db, ref) {
  const files = git(repo, 'ls-tree', '-r', '--name-only', ref, 'migration/').trim().split('\n')
  const read = file => git(repo, 'show', ref + ':' + file)
  const hooks = kind => files.filter(f => f.startsWith('migration/callbacks/' + kind + '__') && f.endsWith('.sql')).map(read)
  const before = hooks('beforeEachMigrate')
  await db.exec('CREATE TABLE flyway_schema_history(installed_rank serial, version text, script text, success boolean)')
  let latest
  for (const file of files.filter(f => f.startsWith('migration/V') && f.endsWith('.sql'))) {
    const match = migration.exec(file)
    if (!match) throw Error('Unexpected migration name: ' + file)
    latest = path.basename(file)
    try {
      for (const sql of before) await db.exec(sql)
      await db.exec(read(file))
      await db.query('INSERT INTO flyway_schema_history(version, script, success) VALUES ($1, $2, true)',
        [Number(match[1]) + '.' + match[2], latest])
    } catch (e) {
      throw Error('Replay failed at ' + latest + ' (' + e.code + ')')
    }
  }
  if (!latest) throw Error('No migrations found')
  for (const sql of hooks('afterMigrate')) await db.exec(sql)
  return latest
}

function devClient(env) {
  if (env.SOURCE_LABEL !== 'dev' || !env.SOURCE_DATABASE_URL ||
      !env.SOURCE_DATABASE_USER || !env.SOURCE_DATABASE_PASSWORD) throw Error('Missing dev DB configuration')
  try {
    // pg가 connectionString의 빈 사용자명과 비밀번호로 별도 인증 설정을 덮어쓰므로 URL부터 해석한다.
    const url = new URL(env.SOURCE_DATABASE_URL.replace(/^jdbc:/, ''))
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) throw Error()
    const config = parse(url.href)
    if (!config.host || !config.database || config.connectionString) throw Error()
    return new Client({
      ...config, user: env.SOURCE_DATABASE_USER, password: env.SOURCE_DATABASE_PASSWORD,
      connectionTimeoutMillis: 10000, statement_timeout: 15000,
    })
  } catch {
    throw Error('Invalid dev DB configuration')
  }
}

async function readDev(latest) {
  const client = devClient(parseEnv(fs.readFileSync('.db.env', 'utf8')))
  try {
    await client.connect()
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    const { rows } = await client.query(`SELECT script, success FROM flyway_schema_history
      WHERE version IS NOT NULL OR NOT success ORDER BY success, installed_rank DESC LIMIT 1`)
    if (!rows[0]?.success || rows[0].script !== latest) throw Error('history')
    return (await client.query(parameters)).rows
  } catch (e) {
    throw Error(e.message === 'history' ? 'dev DB migration history differs from origin/dev' :
      'Cannot read dev balance (' + (e.code || 'connection') + ')')
  } finally {
    await client.end()
  }
}

function index(rows) {
  const result = new Map()
  for (const { obj, param, value } of rows) {
    if (![obj, param].every(s => typeof s === 'string' && /^[a-z0-9_-]+$/i.test(s)) ||
        (value !== null && !Number.isFinite(value))) throw Error('Invalid balance row')
    const key = obj + '.' + param
    if (result.has(key)) throw Error('Duplicate parameter: ' + key)
    result.set(key, value)
  }
  if (!result.size) throw Error('Empty balance data')
  return result
}

function changes(expected, live) {
  const base = index(expected)
  const dev = index(live)
  const diff = []
  for (const key of [...new Set([...base.keys(), ...dev.keys()])].sort()) {
    const [obj, param] = key.split('.')
    if (param === 'id' || param.endsWith('_id')) continue
    if (!base.has(key) || !dev.has(key)) throw Error('Review added or removed parameter: ' + key)
    if (base.get(key) !== dev.get(key)) diff.push({ obj, param, old: base.get(key), value: dev.get(key) })
  }
  return diff
}

function render(diff, version) {
  const literal = n => (n === null ? 'NULL' : n) + '::float8'
  const values = diff.map(r => `        ('${r.obj}', '${r.param}', ${literal(r.old)}, ${literal(r.value)})`).join(',\n')
  return `-- no-tags: 기존 전투 파라미터의 수동 변경만 반영한다.
DO $balance$
DECLARE
    r record;
    existing parameter_values%ROWTYPE;
BEGIN
    FOR r IN SELECT * FROM (VALUES
${values}
    ) AS changes(obj, param, previous_value, target_value) LOOP
        SELECT pv.* INTO STRICT existing FROM parameter_values pv
        JOIN game_objects g ON g.id = pv.game_object_id
        JOIN parameters p ON p.id = pv.parameter_id
        WHERE g.name = r.obj AND p.name = r.param FOR UPDATE OF pv;
        IF existing.value IS NOT DISTINCT FROM r.target_value THEN CONTINUE; END IF;
        IF existing.value IS DISTINCT FROM r.previous_value THEN
            RAISE EXCEPTION 'Unexpected %.%: %', r.obj, r.param, existing.value;
        END IF;
        UPDATE parameter_values SET value = r.target_value, updated_at = now()
        WHERE id = existing.id;
        UPDATE magics SET updated_at = now()
        WHERE name = r.obj OR name IN (
            SELECT magic_name FROM magic_game_object_aliases WHERE game_object_name = r.obj
        );
    END LOOP;
END $balance$;

SELECT balance_lab_capture_version('${version}');
`
}

function nextVersion(repo) {
  const refs = git(repo, 'for-each-ref', '--format=%(refname)', 'refs/remotes/origin').trim().split('\n')
  let highest = 0
  for (const ref of refs) {
    for (const file of git(repo, 'ls-tree', '--name-only', ref, 'migration/').split('\n')) {
      const match = migration.exec(file)
      if (match) highest = Math.max(highest, Number(match[1]))
    }
  }
  // 다른 작업 폴더에 아직 푸시하지 않은 마이그레이션이 있으면 그 번호도 건너뛴다.
  const paths = new Set([repo])
  for (const field of git(repo, 'worktree', 'list', '--porcelain', '-z').split('\0')) {
    if (field.startsWith('worktree ')) paths.add(field.slice('worktree '.length))
  }
  for (const root of paths) {
    const dir = path.join(root, 'migration')
    if (!fs.existsSync(dir)) continue
    for (const name of fs.readdirSync(dir)) {
      const match = migration.exec('migration/' + name)
      if (match) highest = Math.max(highest, Number(match[1]))
    }
  }
  if (!highest || highest >= 999) throw Error('Cannot allocate migration number')
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()).replaceAll('-', '')
  return (highest + 1) + '.' + date
}

async function main(args, source = readDev) {
  if (args.length && (args.length !== 2 || args[0] !== '--write-to')) throw Error('Usage: capture.cjs [--write-to DATABASE_WORKTREE]')
  const repo = fs.realpathSync('database')
  const head = git(repo, 'rev-parse', 'origin/dev').trim()
  const db = new PGlite()
  try {
    const latest = await replay(repo, db, head)
    const expected = (await db.query(parameters)).rows
    const live = await source(latest)
    const diff = changes(expected, live)
    console.log(latest, expected.length, 'parameters,', diff.length, 'changes')
    for (const r of diff) console.log(r.obj + '.' + r.param, r.old, '->', r.value)
    if (!diff.length || !args.length) return
    const out = fs.realpathSync(args[1])
    if (out === repo || fs.realpathSync(git(out, 'rev-parse', '--show-toplevel').trim()) !== out ||
        git(out, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim() !==
          git(repo, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim() ||
        git(out, 'rev-parse', 'HEAD').trim() !== head || git(out, 'status', '--porcelain').trim() ||
        git(repo, 'rev-parse', 'origin/dev').trim() !== head) throw Error('Expected a clean isolated database worktree at origin/dev')
    const version = nextVersion(repo)
    const sql = render(diff, version)
    await db.exec(sql)
    await db.exec(sql)
    if (changes((await db.query(parameters)).rows, live).length) throw Error('Replay mismatch')
    const file = 'V' + version.replace('.', '_') + '__capture_manual_combat_balance.sql'
    fs.writeFileSync(path.join(out, 'migration', file), sql, { flag: 'wx' })
    console.log(file)
  } finally {
    await db.close()
  }
}

module.exports = { devClient, main, replay, parameters, changes, render, nextVersion }
if (require.main === module) main(process.argv.slice(2)).catch(e => {
  console.error('Balance check failed:', e.message)
  process.exitCode = 1
})
