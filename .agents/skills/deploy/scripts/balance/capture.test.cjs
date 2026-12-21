const { test } = require('node:test')
const assert = require('node:assert/strict')
const { PGlite } = require('@electric-sql/pglite')
const { devClient, changes, render, replay, parameters, nextVersion } = require('./capture.cjs')

test('use the separate dev credentials for a JDBC URL without embedded credentials', () => {
  const env = {
    SOURCE_LABEL: 'dev', SOURCE_DATABASE_URL: 'jdbc:postgresql://localhost:5433/test_dev',
    SOURCE_DATABASE_USER: 'fixture', SOURCE_DATABASE_PASSWORD: 'sample:/@%#',
  }
  const client = devClient(env)
  assert.equal(client.user, env.SOURCE_DATABASE_USER)
  assert.equal(client.password, env.SOURCE_DATABASE_PASSWORD)
  assert.equal(client.database, 'test_dev')
  assert.equal(client.port, 5433)
  assert.throws(() => devClient({ ...env, SOURCE_LABEL: 'production' }), /Missing dev/)
  assert.throws(() => devClient({ ...env, SOURCE_DATABASE_URL: 'invalid' }), /Invalid dev/)
})

test('reserve unpublished migrations in a sibling worktree', t => {
  const fs = require('node:fs')
  const path = require('node:path')
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'balance-version-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => require('node:child_process').execFileSync('git', args, { cwd: dir, stdio: 'pipe' })
  git('init', '-q')
  fs.mkdirSync(path.join(dir, 'migration'))
  fs.writeFileSync(path.join(dir, 'migration/V001_20261221__initial.sql'), '')
  git('add', 'migration')
  git('-c', 'user.name=fixture', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false',
    'commit', '-qm', 'fixture')
  git('update-ref', 'refs/remotes/origin/dev', 'HEAD')
  git('worktree', 'add', '--detach', 'pending changes', 'HEAD')
  fs.writeFileSync(path.join(dir, 'pending changes/migration/V002_20261221__pending.sql'), '')
  assert.match(nextVersion(dir), /^3[.]\d{8}$/)
})

test('ignore environment IDs and reject ambiguous inputs', () => {
  const row = { obj: 'tower', param: 'hp', value: 10 }
  const id = { ...row, param: 'magic_id' }
  assert.deepEqual(changes([row, id], [{ ...id, value: 42 }, row]), [])
  assert.throws(() => changes([row], [row, row]), /Duplicate/)
  assert.throws(() => changes([row], [id]), /removed/)
  for (const invalid of [{ param: "a'b" }, { obj: null }, { value: Infinity }]) {
    assert.throws(() => changes([row], [{ ...row, ...invalid }]), /Invalid/)
  }
})

test('replay actual migrations, apply manual edits twice and reject a conflicting value', async t => {
  const repo = process.env.BALANCE_TEST_DATABASE || require('node:path').resolve(process.env.INIT_CWD || '.', 'database')
  const db = new PGlite()
  t.after(() => db.close())
  const latest = await replay(repo, db, 'origin/dev')
  const version = nextVersion(repo)
  assert.ok(Number(version.split('.')[0]) > Number(latest.slice(1, 4)))
  const read = async () => (await db.query(parameters)).rows
  const base = await read()
  assert.deepEqual(changes(base, base), [])
  const live = structuredClone(base)
  const row = live.find(r => r.obj === 'mana_well' && r.param === 'hp')
  row.value += 1.5
  live.find(r => r.param === 'speed' && r.value !== null).value = null
  const diff = changes(base, live)
  assert.equal(diff.length, 2)
  const sql = render(diff, version)
  await db.exec(sql)
  const timestamps = async () => (await db.query('SELECT id, updated_at::text FROM parameter_values ORDER BY id')).rows
  const once = await timestamps()
  await db.exec(sql)
  assert.deepEqual(await timestamps(), once)
  assert.deepEqual(changes(await read(), live), [])
  row.value += 1
  await assert.rejects(db.exec(render(changes(base, live), version)), /Unexpected mana_well.hp/)
  t.diagnostic(latest + ', ' + base.length + ' parameters')
})
