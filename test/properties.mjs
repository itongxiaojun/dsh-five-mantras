#!/usr/bin/env node
/**
 * Property checks for the dsh-four-mantras Client half.
 *
 * Every bug this plugin has actually shipped becomes a property below:
 *   - a blank/whitespace draft must not start with a blank line
 *   - the four capsules must exist, in order, with their exact labels
 *   - the send capsule must call setDraft before submit, exactly once
 *   - nothing may fire while the composer is busy
 *   - the strip must use theme tokens and composer geometry, never literal colors
 *   - a session without the input face must render nothing instead of throwing
 *
 * Run: node test/properties.mjs
 * It imports the real client.js with a 40-line React stand-in. No dependencies.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const CLIENT = path.join(here, '..', 'client.js')

// ---- React stand-in: element objects + hooks in call order ----------------
const hooks = []
let slot = 0
const React = {
  createElement: (type, props, ...children) => ({
    type,
    props: { ...(props || {}), children: children.length > 1 ? children : children[0] },
  }),
  useState: (initial) => {
    const index = slot++
    if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial
    const set = (value) => {
      hooks[index] = typeof value === 'function' ? value(hooks[index]) : value
    }
    return [hooks[index], set]
  },
  useEffect: (fn) => {
    hooks[slot++] = fn
  },
}

// ---- load the real module ------------------------------------------------
let mod
globalThis.window = {
  __ModuleLoader__: {
    load: (loaded) => {
      mod = loaded
    },
  },
}
await import(pathToFileURL(CLIENT).href + '?v=' + Date.now())

const requireStub = (name) => {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
}

// ---- render helpers ------------------------------------------------------
const el = (type, props, ...children) => React.createElement(type, props, ...children)

function expand(node) {
  if (node === null || node === undefined || typeof node !== 'object') return node
  if (Array.isArray(node)) return node.map(expand)
  if (typeof node.type === 'function') {
    slot = 0
    return expand(node.type(node.props))
  }
  return { ...node, props: { ...node.props, children: expand(node.props.children) } }
}

const walk = (node, visit) => {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) return node.forEach((child) => walk(child, visit))
  visit(node)
  walk(node.props.children, visit)
}
const findAll = (tree, type) => {
  const found = []
  walk(tree, (node) => {
    if (node.type === type) found.push(node)
  })
  return found
}
const textOf = (node) => (node && node.props ? node.props.children : undefined)

// ---- fixtures ------------------------------------------------------------
let registrations = []
function build(active = 'zh') {
  registrations = []
  const plugin = mod.factory(requireStub)
  const ctx = {
    locale: { getSnapshot: () => ({ active }), subscribe: () => () => {} },
    slots: {
      inject: (key, callback) => {
        ctx.injected = key
        callback()
      },
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  plugin.apply(ctx)
  return { plugin, ctx, entry: registrations[0] }
}

function mount(entry, { draft = '', phase = 'plain', keep = false } = {}) {
  if (!keep) hooks.length = 0
  const calls = []
  const props = {
    useInput: (select) => select({ draft, phase }),
    inputActions: {
      setDraft: (text) => calls.push(['draft', text]),
      submit: () => calls.push(['submit']),
    },
  }
  const tree = expand(el(entry.component, props))
  return { tree, calls, buttons: findAll(tree, 'button'), props }
}

const click = (button) => button.props.onClick({ preventDefault() {} })

// ---- assertions ----------------------------------------------------------
const failures = []
let checks = 0
function check(name, condition, detail) {
  checks += 1
  if (!condition) failures.push(name + (detail === undefined ? '' : ' — ' + detail))
}

// 1. registration contract
{
  const { plugin, ctx, entry } = build('zh')
  check('inject slot key', ctx.injected === 'conversation.input.dock', ctx.injected)
  check('inject deps', ['slots', 'locale'].every((key) => plugin.inject.includes(key)), plugin.inject)
  check('single registration', registrations.length === 1, registrations.length)
  check('registration slot', entry.options.name === 'conversation.input.dock', entry.options.name)
  check('registration id', entry.options.id === 'five-mantras', entry.options.id)
  check('registration order', entry.options.order === 30, entry.options.order)
  check('registration label thunk', typeof entry.options.label === 'function' && entry.options.label().length > 0)
  check('component is a function', typeof entry.component === 'function')
  const pkgName = JSON.parse(readFileSync(path.join(here, '..', 'package.json'), 'utf8')).name
  check('loader id equals package name', mod.id === pkgName, mod.id + ' vs ' + pkgName)
}

// 2. structure and labels
{
  const entry = build('zh').entry
  const { tree, buttons } = mount(entry)
  check('exactly five capsules', buttons.length === 5, buttons.length)
  check('all type=button', buttons.every((b) => b.props.type === 'button'))
  const labels = buttons.map((b) => textOf(b))
  check('labels and order', JSON.stringify(labels) === JSON.stringify(['复述确认', '反向采访', '借脑破局', '要证据', '狂想级']), labels.join('|'))
  check('only the last one sends', buttons.map((b) => b.props.className.includes('dfm-pill--send')).join() === 'false,false,false,false,true')
  check('group role and name', tree.props.role === 'group' && tree.props['aria-label'].length > 0)
  check('one style element', findAll(tree, 'style').length === 1)
  check('status live region', findAll(tree, 'span').some((s) => s.props.role === 'status'))
  check('mousedown keeps focus', buttons.every((b) => typeof b.props.onMouseDown === 'function'))
}

// 3. append property: blank draft gains no leading blank line
{
  const entry = build('zh').entry
  const payloads = [0, 1, 2, 3, 4].map((index) => {
    const probe = mount(entry)
    click(probe.buttons[index])
    return probe.calls[0][1]
  })
  const drafts = ['', '   ', '\n\n', '\u00a0', 'hello', 'hello  ', 'hello\n\n', 'a\uFEFF', '多行\n草稿\n']
  for (const draft of drafts) {
    for (const index of [0, 1, 2, 3]) {
      const probe = mount(entry, { draft })
      click(probe.buttons[index])
      const written = probe.calls[0][1]
      const base = draft.replace(/[\s\u00a0\ufeff]+$/u, '')
      const expected = base === '' ? payloads[index] : base + '\n' + payloads[index]
      check('append rule ' + JSON.stringify(draft).slice(0, 12), written === expected, JSON.stringify(written))
      check('no leading newline ' + JSON.stringify(draft).slice(0, 12), !written.startsWith('\n'))
    }
  }
}

// 4. the send capsule writes then submits, exactly once
{
  const entry = build('zh').entry
  for (const draft of ['', 'draft text']) {
    const probe = mount(entry, { draft })
    click(probe.buttons[4])
    check('send: draft then submit (' + JSON.stringify(draft) + ')',
      JSON.stringify(probe.calls.map((c) => c[0])) === JSON.stringify(['draft', 'submit']), JSON.stringify(probe.calls))
  }
  for (const index of [0, 1, 2, 3]) {
    const probe = mount(entry, { draft: 'x' })
    click(probe.buttons[index])
    check('append-only pill never submits (' + index + ')', !probe.calls.some((c) => c[0] === 'submit'))
  }
}

// 5. nothing fires while the composer is busy
{
  const entry = build('zh').entry
  for (const phase of ['sending', 'submitting', 'claimed', 'adjudicating']) {
    const probe = mount(entry, { draft: 'x', phase })
    check('disabled while ' + phase, probe.buttons.every((b) => b.props.disabled === true))
    probe.buttons.forEach(click)
    check('inert while ' + phase, probe.calls.length === 0, JSON.stringify(probe.calls))
  }
}

// 6. fuzz the append rule (seeded, reproducible)
{
  const entry = build('zh').entry
  const alphabet = ['a', 'Z', '0', ' ', '\n', '\t', '\u00a0', '\ufeff', '中', '文', '🚀', '.', '；']
  let seed = 20261206
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const payload = (() => {
    const probe = mount(entry)
    click(probe.buttons[0])
    return probe.calls[0][1]
  })()
  for (let run = 0; run < 400; run += 1) {
    const length = Math.floor(random() * 24)
    let draft = ''
    for (let i = 0; i < length; i += 1) draft += alphabet[Math.floor(random() * alphabet.length)]
    const probe = mount(entry, { draft })
    click(probe.buttons[0])
    const written = probe.calls[0][1]
    const base = draft.replace(/[\s\u00a0\ufeff]+$/u, '')
    const ok = written === (base === '' ? payload : base + '\n' + payload)
    check('fuzz append run ' + run, ok, JSON.stringify({ draft, written }))
    check('fuzz suffix run ' + run, written.endsWith(payload))
  }
}

// 7. theme + geometry: tokens only, real composer alignment
{
  const entry = build('zh').entry
  const css = textOf(findAll(mount(entry).tree, 'style')[0]) || ''
  for (const token of ['--dsw-alias-interactive-bg-hover', '--dsw-alias-interactive-bg-active',
    '--dsw-alias-label-secondary', '--dsw-alias-border-l2', '--dsw-alias-brand-primary',
    '--dsh-composer-card-max-width', '--dsh-composer-side-clearance', '--dsh-composer-dock-inset']) {
    check('css uses ' + token, css.includes(token))
  }
  check('css aligns with the composer card', css.includes('margin:0 auto') && css.includes('padding:0 var(--dsh-composer-dock-inset'))
  check('css has no literal colors', !/#[0-9a-fA-F]{3,8}\b/.test(css) && !/\brgba?\(/.test(css))
  check('css has no !important', !css.includes('!important'))
}

// 8. inert without the session input face
{
  const { component } = build('zh').entry
  for (const props of [{}, { inputActions: {} }, { useInput: () => ({}), inputActions: {} }, { useInput: () => ({ draft: '', phase: 'plain' }) }]) {
    let tree
    let threw = false
    try {
      tree = component(props)
    } catch (_error) {
      threw = true
    }
    check('inert without props', !threw && tree === null, JSON.stringify(threw))
  }
}

// 9. locale routing: labels stay Chinese, tooltips and status follow the locale
{
  const zh = build('zh').entry
  const en = build('en').entry
  const zhTree = mount(zh).tree
  const enTree = mount(en).tree
  check('zh group label', zhTree.props['aria-label'] === '快捷提示胶囊', zhTree.props['aria-label'])
  check('en group label', enTree.props['aria-label'] === 'Quick prompt capsules', enTree.props['aria-label'])
  check('zh tooltip', findAll(zhTree, 'button')[0].props.title.startsWith('追加：'))
  check('en tooltip', findAll(enTree, 'button')[0].props.title.startsWith('Appends:'))
  check('labels stay Chinese', findAll(enTree, 'button').map(textOf).every((label) => /[\u4e00-\u9fa5]/.test(label)))
}

// 10. announced feedback after a click
{
  const entry = build('zh').entry
  const probe = mount(entry, { draft: '' })
  click(probe.buttons[0])
  const tree = expand(el(entry.component, probe.props))
  const status = findAll(tree, 'span').find((s) => s.props.role === 'status')
  check('status announces the append', textOf(status) === '已追加到草稿末尾。', JSON.stringify(textOf(status)))
}

// ---- report --------------------------------------------------------------
const totalLines = readFileSync(CLIENT, 'utf8').split('\n').length
console.log(`client.js: ${totalLines} lines`)
console.log(`checks: ${checks}, passed: ${checks - failures.length}, failed: ${failures.length}`)
if (failures.length > 0) {
  for (const failure of failures.slice(0, 20)) console.error('  FAIL ' + failure)
  process.exit(1)
}
console.log('all properties hold')
