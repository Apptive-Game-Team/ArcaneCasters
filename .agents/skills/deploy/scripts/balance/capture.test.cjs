const { test } = require('node:test')
const assert = require('node:assert/strict')
const { PGlite } = require('@electric-sql/pglite')
const { changes, render, replay, parameters, nextVersion } = require('./capture.cjs')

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
