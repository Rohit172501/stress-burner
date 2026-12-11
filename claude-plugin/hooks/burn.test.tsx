import { expect, mock, test } from 'claude-code/testing'

const RANT = 'WHY DOES IT PASS LOCALLY AND FAIL IN CI?!! I HATE THIS'

const BAND = {
  plugin: 'stress-burner',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 12,
    bodyColumns: 70,
    scroll: { offset: 0, bodyRows: 12 },
    view: {},
  },
} as const

test('the rant is masked before the command is recorded, and never stored', async ($, on) => {
  const clock = mock.clock(on)
  const seenArgs: string[] = []
  const stored: string[] = []
  // Stands for the engine beneath: what it records is what reaches it.
  on('command.run', (_, e) => {
    seenArgs.push(e.args)
    return { text: '' }
  })
  on('state.set', (_, e, next) => {
    stored.push(JSON.stringify(e))
    return next(e)
  })

  for (const command of ['burn', 'shred', 'launch']) {
    const out = await $.command.run({ command, args: RANT })
    expect(out.text ?? '').not.toContain('HATE')
    expect(out.context ?? []).toEqual([])
  }

  expect(seenArgs).toEqual(['', '', ''])
  expect(stored.join('\n')).not.toContain('HATE')
  await clock.advance(10_000)
})

test('the band animates the rant, then shows only "Gone."', async ($, on) => {
  const clock = mock.clock(on)
  on('command.run', () => ({ text: '' }))
  await $.command.run({ command: 'burn', args: RANT })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /BURNING/ }))?.text).toContain('STRESS BURNER')
    await ui.unmount()
  }

  await clock.advance(3_400)
  const after = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await after.find({ type: 'Text', text: /HATE/ })).toBeFalsy()
  expect((await after.find({ type: 'Text', text: /Gone/ }))?.text).toContain('Nothing was kept')
  await after.unmount()

  await clock.advance(2_000)
})

test('an empty /burn opens the panel, or explains itself where panels cannot show', async ($, on) => {
  on('command.run', () => ({ text: '' }))
  let placed = true
  on('ui.open', () => ({ value: { isPlaced: placed } }))
  expect((await $.command.run({ command: 'burn', args: '   ' })).text).toContain('panel')
  placed = false
  expect((await $.command.run({ command: 'burn', args: '' })).text).toContain('/burn <your rant>')
})

const PANEL = {
  plugin: 'stress-burner',
  component: 'Pane',
  requestId: 'stress-burner',
  props: {
    title: 'Stress Burner',
    isFocused: true,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('the panel: type, the meter moves, BURN clears the field and plays', async ($, on) => {
  const clock = mock.clock(on)
  const surfaces = ['terminal', 'desktop', 'vscode'] as const
  for (let i = 0; i < surfaces.length; i++) {
    const ui = await $.ui.mount({ ...PANEL, surface: surfaces[i] })
    expect(await ui.find({ type: 'Text', text: /STRESS BURNER/ })).toBeTruthy()
    await ui.input({ key: `rant-${i}`, text: RANT, kind: 'change' })
    expect(await ui.find({ type: 'Text', text: /BOILING|CRITICAL/ })).toBeTruthy()
    await ui.press({ key: 'burn' })
    expect(await ui.find({ type: 'Text', text: /BURNING/ })).toBeTruthy()
    await clock.advance(3_400)
    expect(await ui.find({ type: 'Text', text: /HATE/ })).toBeFalsy()
    expect(await ui.find({ type: 'Text', text: /Gone/ })).toBeTruthy()
    await clock.advance(2_000)
    // field is back, empty, under a new key
    expect(await ui.find({ key: `rant-${i + 1}` })).toBeTruthy()
    await ui.unmount()
  }
})

test('every frame of every method draws, and the text is gone at the end', async ($, on) => {
  const clock = mock.clock(on)
  on('command.run', () => ({ text: '' }))
  for (const command of ['shred', 'burn', 'launch'] as const) {
    await $.command.run({ command, args: RANT })
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    for (let ms = 0; ms < 3_300; ms += 80) {
      await clock.advance(80)
    }
    expect(await ui.find({ type: 'Text', text: /HATE/ })).toBeFalsy()
    expect(await ui.find({ type: 'Text', text: /Gone/ })).toBeTruthy()
    await ui.unmount()
    await clock.advance(2_000)
  }
})
