import { expect, test } from 'claude-code/testing';
import { alertsOf, freshAlerts } from './alerts';
import { checkOf, checkSays, outcomeOf } from './checks';
import { fitPath, syncLine, syncOf, tipOf, topOf } from './project';
import { mascotSvg, mascotText } from './mascot';
import { choiceOf, festiveOf, hatOf, hatText } from './outfit';
import { greetingOf, moodOf, saysOf } from './scene';
import { NO_STATS, milestoneOf, summaryText } from './summary';
test('checkOf tells tests, builds and linters apart', () => {
    expect(checkOf('npm test')).toBe('test');
    expect(checkOf('pnpm run test -- --watch=false')).toBe('test');
    expect(checkOf('cd app && pytest -q')).toBe('test');
    expect(checkOf('go test ./...')).toBe('test');
    expect(checkOf('cargo test')).toBe('test');
    expect(checkOf('claude plugin test .')).toBe('test');
    expect(checkOf('npm run build')).toBe('build');
    expect(checkOf('tsc -p .')).toBe('build');
    expect(checkOf('make')).toBe('build');
    expect(checkOf('npx eslint src')).toBe('lint');
    expect(checkOf('ruff check .')).toBe('lint');
    expect(checkOf('git status')).toBeUndefined();
    expect(checkOf('ls tests')).toBeUndefined();
    expect(checkOf('cat jest.config.js')).toBeUndefined();
    expect(checkOf('cmake ..')).toBeUndefined();
});
test('outcomeOf reads the runners’ summaries', () => {
    expect(outcomeOf('Tests:       2 failed, 10 passed, 12 total', true)).toEqual({
        isPassed: false,
        passed: 10,
        failed: 2,
    });
    expect(outcomeOf('==== 5 passed in 0.31s ====', false)).toEqual({ isPassed: true, passed: 5 });
    expect(outcomeOf(' 7 pass\n 0 fail', false)).toEqual({ isPassed: true, passed: 7, failed: 0 });
    expect(outcomeOf('test result: ok. 3 passed; 0 failed', false)).toEqual({ isPassed: true, passed: 3, failed: 0 });
    expect(outcomeOf('Exit code 2\nerror TS2322', false).isPassed).toBe(false);
    expect(outcomeOf('', false)).toEqual({ isPassed: true });
    expect(checkSays('test', { isPassed: false, failed: 1 })).toBe('1 teste falhou. 😟');
    expect(checkSays('build', { isPassed: true })).toBe('Compilou sem erros! ✅');
});
test('the project reads git’s counts and keeps the files that changed most', () => {
    expect(syncOf('1\t2\n')).toEqual({ behind: 1, ahead: 2 });
    expect(syncOf('fatal: no upstream')).toBeUndefined();
    const file = (path, added, removed) => ({
        path,
        renamedFrom: null,
        added,
        removed,
        isBinary: false,
        isUntracked: false,
    });
    expect(topOf([file('a', 1, 0), file('b', 50, 5), file('c', 0, 0), file('d', 10, 10), file('e', 3, 3)])).toEqual([
        { path: 'b', added: 50, removed: 5 },
        { path: 'd', added: 10, removed: 10 },
        { path: 'e', added: 3, removed: 3 },
    ]);
    expect(fitPath('src/very/long/path/to/a/component/Button.tsx', 30)).toBe('…/Button.tsx');
    expect(fitPath('src/a.ts', 30)).toBe('src/a.ts');
    expect(syncLine({ isRepo: true, ahead: 0, behind: 0, hasUpstream: true })).toBe('Em dia com o remoto');
    expect(tipOf({ isRepo: true, branch: 'f', defaultBranch: 'main', open: { files: 0, added: 0, removed: 0 }, ahead: 3, behind: 0 })).toEqual({ text: 'Você tem 3 commits que ainda não foram enviados para o remoto.', ask: 'push' });
    expect(tipOf({
        isRepo: true,
        branch: 'f',
        defaultBranch: 'main',
        open: { files: 0, added: 0, removed: 0 },
        onBranch: { files: 2, added: 5, removed: 1 },
        hasUpstream: false,
    })?.ask).toBe('push');
});
test('alerts are said once, and again only after they ease', () => {
    const usage = (percent) => ({
        contextWindow: 200_000,
        contextPercent: percent,
        limits: [],
        at: 0,
    });
    expect(alertsOf(usage(50))).toEqual([]);
    const first = freshAlerts(usage(85), new Set());
    expect(first.fresh.map(one => one.key)).toEqual(['context']);
    expect(freshAlerts(usage(88), first.keep).fresh).toEqual([]);
    // Still above 70%: no new alert, the old one kept.
    expect(freshAlerts(usage(75), first.keep).keep.has('context')).toBe(true);
    const eased = freshAlerts(usage(40), first.keep);
    expect(eased.keep.size).toBe(0);
    expect(freshAlerts(usage(82), eased.keep).fresh).toHaveLength(1);
});
test('Pingo’s words: moods, greetings, milestones', () => {
    expect(moodOf('Bash', { command: 'npm test' })).toBe('testing');
    expect(moodOf('Bash', { command: 'ls' })).toBe('working');
    expect(moodOf('AskUserQuestion')).toBe('asking');
    expect(greetingOf(8)).toBe('Bom dia');
    expect(greetingOf(14)).toBe('Boa tarde');
    expect(greetingOf(22)).toBe('Boa noite');
    expect(greetingOf(3)).toBe('Boa noite');
    expect(milestoneOf('reads', 100)).toBe('📚 100 arquivos lidos nesta sessão!');
    expect(milestoneOf('reads', 99)).toBeUndefined();
    expect(saysOf({ mood: 'done', detail: 'Os testes passaram! ✅', reads: 0, searches: 0, writes: 0 })).toBe('Os testes passaram! ✅');
    expect(saysOf({ mood: 'done', detail: '', reads: 0, searches: 0, writes: 0 })).toBe('Prontinho! Terminei.');
    expect(summaryText(NO_STATS, { mood: 'idle', detail: '', reads: 0, searches: 0, writes: 0 })).toMatch(/ainda não tem o que resumir/);
});
test('hats: the names people use, the dates, the moods', () => {
    expect(choiceOf('coroa')).toBe('coroa');
    expect(choiceOf('Chapéu de Palha')).toBe('palha');
    expect(choiceOf('o gorro de lã')).toBe('gorro');
    expect(choiceOf('Papai Noel')).toBe('noel');
    expect(choiceOf('laço')).toBe('laco');
    expect(choiceOf('boné')).toBe('bone');
    expect(choiceOf('automático')).toBe('auto');
    expect(choiceOf('sem')).toBe('nenhum');
    expect(choiceOf('sombrero')).toBeUndefined();
    expect(festiveOf(12, 6)).toBe('noel');
    expect(festiveOf(12, 25)).toBe('noel');
    expect(festiveOf(12, 28)).toBeUndefined();
    expect(festiveOf(12, 31)).toBe('cartola');
    expect(festiveOf(1, 1)).toBe('cartola');
    expect(festiveOf(10, 31)).toBe('bruxa');
    expect(festiveOf(6, 24)).toBe('palha');
    expect(festiveOf(3, 10)).toBeUndefined();
    expect(hatOf({ choice: 'auto', festive: 'noel' }, 'idle')).toBe('noel');
    expect(hatOf({ choice: 'auto' }, 'idle')).toBeUndefined();
    expect(hatOf({ choice: 'coroa', festive: 'noel' }, 'reading')).toBe('coroa');
    expect(hatOf({ choice: 'coroa' }, 'sleeping')).toBe('touca');
    expect(hatOf({ choice: 'coroa' }, 'party')).toBeUndefined();
    expect(hatOf({ choice: 'nenhum', festive: 'noel' }, 'sleeping')).toBeUndefined();
    // The sprout hides under a Santa hat and pokes out of a straw hat.
    const leaf = 'M110 37 C102 24';
    expect(mascotSvg('idle').includes(leaf)).toBe(true);
    expect(mascotSvg('idle', 220, 0, 'noel').includes(leaf)).toBe(false);
    expect(mascotSvg('idle', 220, 0, 'palha').indexOf(leaf)).toBeGreaterThan(mascotSvg('idle', 220, 0, 'palha').indexOf('#F2C76B'));
    // In text, the hat takes the sprout's line and keeps what was beside it.
    expect(mascotText('idle', 0, 'coroa').split('\n')[0]).toBe('   ♔');
    expect(hatText('    ,      z\n   / \\', 'cartola').split('\n')[0]).toBe('   _█_     z');
});
