// What is running out: the context window, the 5-hour limit, the week's.
// Each alert shows in the pane while it holds, and is said once when it
// starts, again only after it has eased (or its window renewed).
import { untilReset } from './usage';
/** Context fill, in percent, that raises the alert, and that eases it. */
export const CONTEXT_WARN = 80;
const CONTEXT_EASED = 70;
/** A plan limit's use, in percent, that raises its alert. */
export const LIMIT_WARN = 90;
const LIMIT_WORDS = {
    five_hour: 'do limite de 5 horas',
    seven_day: 'do limite semanal',
    spend_limit: 'do limite de gasto',
};
/** The alerts that hold now. */
export const alertsOf = (usage) => {
    const alerts = [];
    const context = usage.contextPercent;
    if (usage.contextWindow > 0 && context !== undefined && context >= CONTEXT_WARN) {
        const free = Math.max(0, Math.round(100 - context));
        alerts.push({
            key: 'context',
            level: context >= 90 ? 'low' : 'mid',
            text: `A conversa está quase cheia: só ${free}% do contexto livre. Compactar agora ajuda a continuar sem perder o fio.`,
            ask: 'compact',
        });
    }
    for (const one of usage.limits) {
        if (one.percentUsed < LIMIT_WARN)
            continue;
        const free = Math.max(0, Math.round(100 - one.percentUsed));
        const reset = untilReset(one.resetsAt, usage.at);
        alerts.push({
            key: `${one.kind}@${one.resetsAt ?? ''}`,
            level: 'low',
            text: `Restam ${free}% ${LIMIT_WORDS[one.kind] ?? `do limite ${one.kind}`}` +
                (reset === undefined ? '.' : `, que renova ${reset}.`),
        });
    }
    return alerts;
};
/**
 * The alerts that just started, given the keys already said; and the keys
 * to keep, dropping those that eased so they can be said again.
 */
export const freshAlerts = (usage, said) => {
    const now = alertsOf(usage);
    const keep = new Set();
    for (const key of said) {
        // The context alert eases only well below where it started.
        if (key === 'context') {
            if ((usage.contextPercent ?? 0) >= CONTEXT_EASED)
                keep.add(key);
        }
        else if (now.some(one => one.key === key))
            keep.add(key);
    }
    const fresh = now.filter(one => !keep.has(one.key));
    for (const one of fresh)
        keep.add(one.key);
    return { fresh, keep };
};
/** What the prompt box is filled with by an alert's button. */
export const ALERT_ASKS = {
    compact: { label: '🧹  Compactar a conversa', text: '/compact' },
};
