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

test('Pingo rests, then counts a read, said once: in the session card', async ($, on) => {
  on('clock.every', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const before = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await before.find({ type: 'Text', text: /pronto pra começar/ }))?.text).toMatch(
    /^(Bom dia|Boa tarde|Boa noite)! Pingo está pronto pra começar\. 💧$/,
  )
  await before.unmount()

  await $.tool.call({ tool: 'Read', file_path: '/a/b/notes.md' })
  await $.turn.complete({ answer: 'ok', text: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never)

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    // No row of counters under Pingo, on any surface.
    expect(await ui.find({ type: 'Text', text: /lidos?\b/ })).toBeUndefined()
    if (surface !== 'terminal') {
      const alts = (await ui.findAll({ type: 'Svg' })).map(one => String(one.props.alt))

      // A count still at zero has no tile.
      expect(alts.find(one => one.startsWith('Sessão:'))).toBe('Sessão: <1 min de sessão; 1 lido')
    }
    await ui.unmount()
  }
})

test('the pane and the status line show what is left', async ($, on) => {
  const lines: (string | undefined)[] = []

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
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
  // What is left is said once: not "30% usado" beside "70% disponível".
  expect(await terminal.find({ type: 'Text', text: /% usado/ })).toBeUndefined()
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
      'Uso de tokens: Contexto 75% livre, 50k de 200k usados; Limite de 5 horas 70% disponível, renova em 2h10; Limite semanal 10% disponível',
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
  const toasts: string[] = []

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', (_, e) => (toasts.push(String(e.text)), { value: undefined }))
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

  return { filled, lines, toasts }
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

  expect(await ui.find({ type: 'Text', text: /^1 arquivo \(\+800 −0\)$/ })).toBeDefined()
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
      expect(await ui.find({ type: 'Text', text: /🧪  Rodando os testes · agora/ })).toBeDefined()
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
  expect(await after.find({ type: 'Text', text: /^Os testes passaram! ✅$/ })).toBeDefined()
  await after.unmount()
})

test('helpers leave the list when they end together or unheard', async ($, on) => {
  const { lines } = engine(on, 0)
  let id = 0

  on('tool.call', () => ({
    result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: `b${++id}` },
  }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('classic.Stop', () => ({}))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  for (const name of ['um', 'dois', 'três', 'quatro']) {
    await $.tool.call({ tool: 'Bash', command: `sleep 9 # ${name}`, description: name, run_in_background: true })
  }
  expect(lines.at(-1)).toMatch(/⏳ 4 em segundo plano$/)

  // Two tasks that ended together: one prompt, two notifications.
  await $.prompt.submit({
    text:
      '<task-notification><task-id>b1</task-id><status>completed</status></task-notification>\n' +
      '<task-notification><task-id>b2</task-id><status>failed</status></task-notification>',
    origin: { kind: 'task-notification' },
    wait: false,
  })
  expect(lines.at(-1)).toMatch(/⏳ 2 em segundo plano$/)

  // The turn ends and the engine runs only b4: b3 ended with no notification.
  await $.classic.Stop({
    stop_hook_active: false,
    background_tasks: [{ id: 'b4', type: 'shell', status: 'running', description: 'quatro' }],
  })
  expect(lines.at(-1)).toMatch(/⏳ 1 em segundo plano$/)

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /quatro/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /três/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /✓ 2 concluídas/ })).toBeDefined()
  await ui.unmount()
})

test("a subagent's background commands end with it", async ($, on) => {
  engine(on, 0)
  let task = 0

  on('tool.call', () => ({
    result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: `b${++task}` },
  }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'sleep 5', description: 'Da conversa', run_in_background: true })
  await $.tool.call({
    tool: 'Bash',
    command: 'sleep 7',
    description: 'Do ajudante',
    run_in_background: true,
    agentId: 'sub-9',
  })
  await $.turn.complete({ answer: 'ok', text: 'ok', durationMs: 1, isAborted: false, turnId: 't9', reason: 'answer', agentId: 'sub-9' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Do ajudante/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Da conversa/ })).toBeDefined()
  await ui.unmount()
})

test('/pingo limpar empties the background list', async ($, on) => {
  engine(on, 0)
  on('tool.call', () => ({ result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b7' } }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'sleep 9', description: 'Esquecida', run_in_background: true })

  const said = await $.command.run({ command: 'pingo', args: 'limpar' } as never)

  expect(said.text).toBe('Pingo tirou 1 tarefa da lista de segundo plano.')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Esquecida/ })).toBeUndefined()
  await ui.unmount()
})

test("a subagent's reads count, but Pingo keeps the main mood", async ($, on) => {
  engine(on, 0)
  on('tool.call', () => ({ result: {} }))
  on('command.run', () => ({ text: '' }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/repo/a.ts', agentId: 'sub-1' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /pronto pra começar/ })).toBeDefined()
  await ui.unmount()
  await $.turn.complete({ answer: 'ok', text: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never)

  const summed = await $.command.run({ command: 'pingo', args: 'resumo' } as never)

  expect(summed.text).toMatch(/1 arquivo lido/)
})

test('a subagent at work is a mini-Pingo that says what it is at', async ($, on) => {
  engine(on, 0)
  on('agent.spawn', () => ({ model: 'haiku', agentId: 'sub-1' }))
  on('agent.list', () => ({ value: [] }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', (_, e) => ({ text: e.answer }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  await $.agent.spawn({
    tool_use_id: 't1',
    description: 'Explorar os hooks',
    prompt: 'olhe',
    subagentType: 'Explore',
    provider: { kind: 'core' },
    parentModel: 'opus',
    background: false,
    fork: false,
  } as never)
  await $.tool.call({ tool: 'Read', file_path: '/repo/hooks/pane.tsx', agentId: 'sub-1' })

  const terminal = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await terminal.find({ type: 'Text', text: /\(o-o\)|\(-o-\)/ })).toBeDefined()
  expect(await terminal.find({ type: 'Text', text: /^Explorar os hooks$/ })).toBeDefined()
  expect(await terminal.find({ type: 'Text', text: /^lendo pane\.tsx · agora$/ })).toBeDefined()
  await terminal.unmount()

  const desktop = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const all = await desktop.findAll({ type: 'Svg' })

  expect(all.map(one => String(one.props.alt))).toContain(
    'Em segundo plano: Ajudante · Explorar os hooks (lendo pane.tsx), começou agora',
  )
  await desktop.unmount()

  await $.turn.complete({ agentId: 'sub-1', reason: 'answer', answer: 'pronto' } as never)

  const after = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await after.find({ type: 'Text', text: /Explorar os hooks/ })).toBeUndefined()
  expect(await after.find({ type: 'Text', text: /✓ 1 concluída/ })).toBeDefined()
  await after.unmount()
})

test('tests that fail worry Pingo; tests that pass cheer him', async ($, on) => {
  engine(on, 0)
  let answer: unknown = {}

  on('tool.call', () => answer as never)

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  answer = {
    isError: true,
    result: 'Exit code 1\nTests:       2 failed, 5 passed, 7 total',
    text: 'Exit code 1\nTests:       2 failed, 5 passed, 7 total',
  }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })

  const failed = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await failed.find({ type: 'Text', text: /^2 testes falharam\. 😟$/ })).toBeDefined()
  await failed.unmount()

  answer = { result: { stdout: ' 7 pass\n 0 fail\nRan 7 tests', stderr: '', interrupted: false } }
  await $.tool.call({ tool: 'Bash', command: 'claude plugin test .' })

  const passed = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await passed.find({ type: 'Text', text: /^Os testes passaram! ✅ 7 testes ok$/ })).toBeDefined()
  await passed.unmount()
})

test('Pingo waves when the session waits on the person', async ($, on) => {
  engine(on, 0)
  on('session.state', (_, e) => ({ status: e.status }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /preciso da sua permissão/ })).toBeDefined()
  await ui.unmount()

  await $.session.state({ status: 'busy' })

  const after = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await after.find({ type: 'Text', text: /preciso da sua permissão/ })).toBeUndefined()
  await after.unmount()
})

test('a nearly full context raises an alert, said once, with a button to compact', async ($, on) => {
  const { filled, toasts } = engine(on, 0)

  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 170_000, window: 200_000, percent: 85 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 95, resetsAt: '2026-12-06T13:30:00Z' }],
    },
  }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect(await ui.find({ type: 'Text', text: /só 15% do contexto livre/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Restam 5% do limite de 5 horas, que renova em 1h30/ })).toBeDefined()
    await ui.press({ key: 'alert-compact' })
    await ui.unmount()
  }
  expect(filled.at(-1)).toBe('/compact')
  expect(toasts.filter(one => /contexto livre/.test(one))).toHaveLength(1)
  expect(toasts.filter(one => /limite de 5 horas/.test(one))).toHaveLength(1)
})

test('the project card says how far the branch is from its upstream', async ($, on) => {
  const { filled, lines } = engine(on, 0)

  on('process.run', () => ({
    value: { exitCode: 0, stdout: '1\t2\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /↑ 2 para enviar · ↓ 1 no remoto/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /O remoto tem 1 commit que você ainda não tem/ })).toBeDefined()
  await ui.press({ key: 'ask-pull' })
  await ui.unmount()
  expect(filled.at(-1)).toMatch(/^Atualize esta branch/)
  expect(lines.at(-1)).toBe('💧 ⎇ claude/novo-painel +2,4k −34 ↑2↓1')
})

test('/pingo resumo sums up the session', async ($, on) => {
  engine(on, 0)
  on('command.run', () => ({ text: '' }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({
    result: { stdout: '[claude/novo-painel 9f8e7d6] Pingo cresce\n 1 file changed', stderr: '', interrupted: false },
  }))

  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })

  const early = await $.command.run({ command: 'pingo', args: 'resumo' } as never)

  expect(early.text).toMatch(/ainda não tem o que resumir/)

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "Pingo cresce"' })
  await $.turn.complete({ answer: 'ok', text: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never)

  const summed = await $.command.run({ command: 'pingo', args: 'resumo' } as never)

  expect(summed.text).toMatch(/Resumo da sessão/)
  expect(summed.text).toMatch(/1 resposta/)
  expect(summed.text).toMatch(/1 commit, 0 pushes, 0 pull requests/)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const alts = (await ui.findAll({ type: 'Svg' })).map(one => String(one.props.alt))

  expect(alts.find(one => one.startsWith('Sessão:'))).toMatch(/1 commit/)
  await ui.unmount()
})

test('Pingo wears the hat of the date, a nightcap to doze, and the one picked with /pingo chapéu', async ($, on) => {
  const kept = new Map<string, unknown>()

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-12-06T12:00:00') }))
  on('command.run', () => ({ text: '' }))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => (kept.set(e.key, e.value), { value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const altOf = async (surface: 'desktop' | 'mobile') => {
    const ui = await $.ui.mount({ ...PANE, surface })
    const alt = (await ui.findAll({ type: 'Svg' })).map(one => String(one.props.alt)).find(one => one.startsWith('Pingo'))

    await ui.unmount()

    return alt
  }

  // December: a Santa hat, with nothing picked.
  expect(await altOf('desktop')).toMatch(/^Pingo, o mascote, de gorro de Papai Noel:/)

  const listed = await $.command.run({ command: 'pingo', args: 'chapéu' } as never)

  expect(listed.text).toMatch(/gorro de Papai Noel 🎅, para a data/)
  expect(listed.text).toMatch(/👑 coroa/)

  const picked = await $.command.run({ command: 'pingo', args: 'chapeu Coroa' } as never)

  expect(picked.text).toBe('Pingo agora está de coroa 👑')
  expect(kept.get('hat')).toBe('coroa')
  for (const surface of ['desktop', 'mobile'] as const) {
    expect(await altOf(surface)).toMatch(/^Pingo, o mascote, de coroa:/)
  }

  const terminal = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await terminal.find({ type: 'Text', text: /♔/ })).toBeDefined()
  await terminal.unmount()

  const unknown = await $.command.run({ command: 'pingo', args: 'chapéu sombrero' } as never)

  expect(unknown.text).toMatch(/não conhece o chapéu "sombrero"/)

  const none = await $.command.run({ command: 'pingo', args: 'chapéu nenhum' } as never)

  expect(none.text).toBe('Pingo tirou o chapéu. 💧')
  expect(await altOf('desktop')).toMatch(/^Pingo, o mascote: /)
})

test('a hat picked in an earlier session is still on', async ($, on) => {
  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-03-10T12:00:00') }))
  on('store.get', (_, e) => ({ value: e.key === 'hat' ? 'gorro' : undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const alt = (await ui.findAll({ type: 'Svg' })).map(one => String(one.props.alt)).find(one => one.startsWith('Pingo'))

  expect(alt).toMatch(/^Pingo, o mascote, de gorro de lã:/)
  await ui.unmount()
})

test('/pingo brings Pingo back to the front when another tab covers him', async ($, on) => {
  const opens: { focus?: true }[] = []
  let isShown = false

  on('command.register', () => ({ value: { command: 'pingo' } }))
  on('ui.open', (_, e) => (opens.push({ focus: e.focus }), { value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [{ id: 'pingo', title: 'Pingo', isShown, isFocused: false, isPlaced: true }] }))
  on('clock.every', () => ({ value: undefined }))
  on('command.run', () => ({ text: '' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  opens.length = 0

  // Behind the /diff view: a focused open raises him.
  const raised = await $.command.run({ command: 'pingo', args: '' } as never)

  expect(raised.text).toMatch(/^Pingo voltou para a frente!/)
  expect(opens).toEqual([{ focus: true }])

  // Already in front: no focus taken.
  isShown = true
  opens.length = 0
  const shown = await $.command.run({ command: 'pingo', args: '' } as never)

  expect(shown.text).toMatch(/^Pingo chegou!/)
  expect(opens).toEqual([{ focus: undefined }])
})
