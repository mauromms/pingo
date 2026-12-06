import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'pingo',
  component: 'Pane',
  requestId: 'pingo',
  props: {
    title: 'Pingo',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('Pingo rests, then counts a read, on every surface', async ($, on) => {
  on('clock.every', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const before = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await before.find({ type: 'Text', text: /de boa/ }))?.text).toBe(
    'Pingo está de boa, esperando você.',
  )
  await before.unmount()

  await $.tool.call({ tool: 'Read', file_path: '/a/b/notes.md' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    const counted = surface === 'terminal' ? /lidos 1 · buscas 0/ : /📖 1 lido$/

    expect(await ui.find({ type: 'Text', text: counted })).toBeDefined()
    await ui.unmount()
  }
})

test('the pane and the status line show what is left', async ($, on) => {
  const lines: (string | undefined)[] = []

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.status', (_, e) => (lines.push(e.text), { value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-12-06T12:00:00Z') }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 50_000, window: 200_000, percent: 25 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 30, resetsAt: '2026-12-06T14:10:00Z' },
        { kind: 'seven_day', percentUsed: 90 },
      ],
    },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const terminal = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await terminal.find({ type: 'Text', text: /50k de 200k usados/ })).toBeDefined()
  expect(await terminal.find({ type: 'Text', text: /renova em 2h10/ })).toBeDefined()
  await terminal.unmount()

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const card = await ui.find({ type: 'Svg', text: /Uso de tokens/ })
    const all = await ui.findAll({ type: 'Svg' })
    const alt = all.map(one => String(one.props.alt)).find(one => one.startsWith('Uso'))

    expect(card ?? alt).toBeDefined()
    for (const one of all) {
      expect(typeof one.props.width).toBe('number')
      expect(typeof one.props.height).toBe('number')
    }
    expect(all.find(one => String(one.props.alt).startsWith('Uso'))?.props.width).toBe(304)
    expect(alt).toBe(
      'Uso de tokens: Contexto 75% livre; Limite de 5 horas 70% disponível, renova em 2h10; Limite semanal 10% disponível',
    )
    await ui.unmount()
  }
  expect(lines.at(-1)).toBe(
    '💧 contexto 75% livre · 5h 70% disp. (renova em 2h10) · semana 10% disp.',
  )
})

const REPO = {
  vcs: 'git',
  root: '/repo',
  mainRoot: null,
  revision: 'abc1234',
  branch: 'claude/novo-painel',
  defaultBranch: 'main',
  remote: 'origin',
}

const file = (path: string, added: number, removed: number) => ({
  path,
  renamedFrom: null,
  added,
  removed,
  isBinary: false,
  isUntracked: false,
})

// The engine beneath every test of the new cards.
type Body = Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>

const engine = (on: Parameters<Body>[1], open: number) => {
  const filled: string[] = []
  const lines: (string | undefined)[] = []

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-12-06T12:00:00Z') }))
  on('ui.status', (_, e) => (lines.push(e.text), { value: undefined }))
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  on('vcs.detect', () => REPO)
  on('vcs.diff', (_, e) =>
    e.base === 'default'
      ? { base: 'main', files: [file('a.ts', 2400, 30), file('b.ts', 28, 4)] }
      : { base: 'HEAD', files: open === 0 ? [] : [file('a.ts', open, 0)] },
  )
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  return { filled, lines }
}

test('the project card shows the branch and what changed, on every surface', async ($, on) => {
  const { filled, lines } = engine(on, 0)

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  const terminal = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await terminal.find({ type: 'Text', text: /claude\/novo-painel/ })).toBeDefined()
  expect(await terminal.find({ type: 'Text', text: /\+2\.428 −34/ })).toBeDefined()
  expect(await terminal.find({ type: 'Text', text: /Tudo salvo em commits/ })).toBeDefined()
  await terminal.unmount()

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const all = await ui.findAll({ type: 'Svg' })
    const alt = all.map(one => String(one.props.alt)).find(one => one.startsWith('Projeto'))

    expect(alt).toBe(
      'Projeto na branch claude/novo-painel; 2 arquivos, 2.428 linhas somadas e 34 removidas, nesta branch, comparada com a main; Tudo salvo em commits; dica: Esta branch está pronta para virar um pull request.',
    )
    await ui.press({ key: 'ask-pr' })
    await ui.unmount()
  }
  expect(filled.at(-1)).toMatch(/^Abra um pull request/)
  expect(lines.at(-1)).toBe('💧 ⎇ claude/novo-painel +2,4k −34')
})

test('a lot of uncommitted work earns a tip and a commit suggestion', async ($, on) => {
  engine(on, 800)

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /1 arquivo sem commit \(\+800 −0\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /bastante coisa sem commit \(800 linhas\)/ })).toBeDefined()
  expect(await ui.find({ key: 'ask-commit' })).toBeDefined()
  await ui.unmount()
})

test('Pingo celebrates a commit', async ($, on) => {
  engine(on, 0)
  on('tool.call', () => ({
    result: { stdout: '[claude/novo-painel 9f8e7d6] Pingo ganha um cartão\n 2 files changed', stderr: '', interrupted: false },
  }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "Pingo ganha um cartão"' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /Commit feito! 🎉 “Pingo ganha um cartão”/ })).toBeDefined()
  await ui.unmount()
})

test('a background command shows as a helper until its notification', async ($, on) => {
  const { lines } = engine(on, 0)

  on('tool.call', () => ({
    result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b42' },
  }))
  on('prompt.submit', (_, e) => ({ text: e.text }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({
    tool: 'Bash',
    command: 'npm test',
    description: 'Rodando os testes',
    run_in_background: true,
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    if (surface === 'terminal') {
      expect(await ui.find({ type: 'Text', text: /⌨  Rodando os testes · agora/ })).toBeDefined()
    } else {
      const all = await ui.findAll({ type: 'Svg' })

      expect(all.map(one => String(one.props.alt))).toContain(
        'Em segundo plano: Comando · Rodando os testes, começou agora',
      )
    }
    await ui.unmount()
  }
  expect(lines.at(-1)).toMatch(/⏳ 1 em segundo plano$/)

  await $.prompt.submit({
    text: '<task-notification><task-id>b42</task-id><status>completed</status></task-notification>',
    origin: { kind: 'task-notification' },
    wait: false,
  })

  const after = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await after.find({ type: 'Text', text: /✓ 1 concluída/ })).toBeDefined()
  expect(await after.find({ type: 'Text', text: /Rodando os testes/ })).toBeUndefined()
  await after.unmount()
})

test("a subagent's reads count, but Pingo keeps the main mood", async ($, on) => {
  engine(on, 0)
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/repo/a.ts', agentId: 'sub-1' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /de boa/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /lidos 1 · buscas 0/ })).toBeDefined()
  await ui.unmount()
})
