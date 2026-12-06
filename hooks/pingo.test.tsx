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
