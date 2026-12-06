// Commands that check the work: tests, builds and linters. Pingo watches
// them run, then cheers when they pass and worries when they fail.

import type { CheckKind } from '../types'

// Each runner, matched where a command (or one part of a `&&` chain) starts.
const TEST =
  /(^|[;&|(]\s*|\s)((npm|pnpm|yarn|bun)\s+(run\s+)?test\b|npx\s+(jest|vitest|mocha|playwright\s+test)\b|(jest|vitest|mocha|pytest|rspec|phpunit|tox|nox)\b|python3?\s+-m\s+(pytest|unittest)\b|go\s+test\b|cargo\s+(test|nextest)\b|deno\s+test\b|mix\s+test\b|dotnet\s+test\b|(mvn|\.\/mvnw)\s+[^;&|]*\btest\b|(gradle|\.\/gradlew)\s+[^;&|]*\btest\b|make\s+(test|check)\b|claude\s+plugin\s+test\b|bundle\s+exec\s+(rspec|rake\s+test)\b|swift\s+test\b|ctest\b)/
const BUILD =
  /(^|[;&|(]\s*|\s)((npm|pnpm|yarn|bun)\s+(run\s+)?build\b|npx\s+(tsc|vite\s+build|next\s+build|webpack)\b|tsc(\s|$)|vite\s+build\b|next\s+build\b|go\s+build\b|cargo\s+build\b|(mvn|\.\/mvnw)\s+[^;&|]*\b(package|compile|install)\b|(gradle|\.\/gradlew)\s+[^;&|]*\b(build|assemble)\b|make(\s+(build|all))?\s*($|[;&|])|dotnet\s+build\b|swift\s+build\b|docker\s+build\b)/
const LINT =
  /(^|[;&|(]\s*|\s)((npm|pnpm|yarn|bun)\s+(run\s+)?(lint|typecheck|check)\b|npx\s+(eslint|biome|prettier\s+--check)\b|(eslint|ruff|flake8|pylint|mypy|biome|golangci-lint|rubocop|shellcheck)\b|cargo\s+(clippy|check)\b|claude\s+plugin\s+validate\b)/

/** What a shell command checks, if anything. Tests win over a build. */
export const checkOf = (command: string): CheckKind | undefined => {
  // A command that only looks (cat, grep, echo) names a runner without running it.
  if (/^\s*(cat|grep|rg|echo|less|head|tail|ls|which|man)\b/.test(command)) return undefined
  if (TEST.test(command)) return 'test'
  if (LINT.test(command)) return 'lint'
  if (BUILD.test(command)) return 'build'

  return undefined
}

/** How a finished check went: passed or not, and the counts it printed. */
export type CheckOutcome = { isPassed: boolean; passed?: number; failed?: number }

const lastNumber = (text: string, pattern: RegExp): number | undefined => {
  let found: number | undefined

  for (const match of text.matchAll(pattern)) found = Number(match[1])

  return found
}

/** The exit code an errored shell call names ("Exit code 2"), if any. */
export const exitCodeOf = (text: string): number | undefined => {
  const code = /^\s*Exit code (\d+)/m.exec(text)?.[1]

  return code === undefined ? undefined : Number(code)
}

/**
 * Reads what a check printed. `isError` says the shell reported a failure
 * (a non-zero exit, most of the time); the counts come from the runners'
 * own summaries (Jest, Vitest, pytest, Bun, Mocha, Cargo).
 */
export const outcomeOf = (output: string, isError: boolean): CheckOutcome => {
  const failed = lastNumber(output, /(\d+)\s+(?:tests?\s+)?(?:failed|failing|fail)\b/gi)
  const passed = lastNumber(output, /(\d+)\s+(?:tests?\s+)?(?:passed|passing|pass)\b/gi)
  const code = exitCodeOf(output)
  const isFailed = isError || (code !== undefined && code !== 0) || (failed ?? 0) > 0

  return {
    isPassed: !isFailed,
    ...(passed === undefined ? {} : { passed }),
    ...(failed === undefined ? {} : { failed }),
  }
}

/** What Pingo says while a check runs. */
export const CHECK_RUNNING: Record<CheckKind, string> = {
  test: 'Rodando os testes…',
  build: 'Compilando o projeto…',
  lint: 'Conferindo o código…',
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** What Pingo says once a check ends. */
export const checkSays = (kind: CheckKind, outcome: CheckOutcome): string => {
  if (kind === 'test') {
    if (outcome.isPassed) {
      return outcome.passed === undefined
        ? 'Os testes passaram! ✅'
        : `Os testes passaram! ✅ ${plural(outcome.passed, 'teste ok', 'testes ok')}`
    }

    return outcome.failed === undefined || outcome.failed === 0
      ? 'Os testes falharam. 😟'
      : `${plural(outcome.failed, 'teste falhou', 'testes falharam')}. 😟`
  }
  if (kind === 'build') return outcome.isPassed ? 'Compilou sem erros! ✅' : 'O build falhou. 😟'

  return outcome.isPassed ? 'Código conferido, tudo certo! ✅' : 'O linter achou problemas. 😟'
}
