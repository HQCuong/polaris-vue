// Shared plumbing of the entry scripts in scripts/*.mjs: the repo root, option parsing,
// one error style and one log style. Importing this module has no side effects.
//
// Every entry script exports `main(argv)` and ends with `runIfMain(import.meta.url, main)`,
// so it runs from the command line and can be imported (by a test or another script)
// without running.

import { realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** Absolute path of the repository root. */
export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** An expected failure with a message for the person running the script (no stack trace). */
export class ScriptError extends Error {
  name = 'ScriptError'
}

/**
 * Stops the script with `message`. `runIfMain` prints it as `[script-name] message` and
 * sets a non-zero exit code; library code never calls `process.exit`.
 *
 * @param {string} message
 * @returns {never}
 */
export function fail(message) {
  throw new ScriptError(message)
}

/**
 * Fails with `message` unless `condition` holds.
 *
 * @param {unknown} condition
 * @param {string} message
 * @returns {asserts condition}
 */
export function assert(condition, message) {
  if (!condition) fail(message)
}

/**
 * The name scripts log under: the file name without its extension.
 *
 * @param {string} url the script's `import.meta.url`
 */
export function scriptName(url) {
  return path.basename(fileURLToPath(url)).replace(/\.m?js$/, '')
}

/**
 * A logger for one script: progress goes to stdout, warnings to stderr, both prefixed
 * with `[script-name]`.
 *
 * @param {string} url the script's `import.meta.url`
 * @param {{ stdout?: { write(text: string): unknown }, stderr?: { write(text: string): unknown } }} [streams]
 */
export function createLog(url, streams = {}) {
  const prefix = `[${scriptName(url)}]`
  const { stdout = process.stdout, stderr = process.stderr } = streams
  return {
    /** @param {string} message */
    info: (message) => void stdout.write(`${prefix} ${message}\n`),
    /** @param {string} message */
    warn: (message) => void stderr.write(`${prefix} ${message}\n`),
  }
}

/**
 * Parses command-line options with `node:util` `parseArgs`. An unknown option, a missing
 * value or an unexpected positional argument fails with a clear message.
 *
 * @param {string[]} argv arguments after the script name
 * @param {import('node:util').ParseArgsConfig['options']} [options]
 * @param {{ positionals?: boolean }} [settings] `positionals: true` allows positional arguments
 * @returns {{ values: Record<string, string | boolean | undefined>, positionals: string[] }}
 */
export function parseOptions(argv, options = {}, { positionals = false } = {}) {
  try {
    const parsed = parseArgs({ args: argv, options, allowPositionals: positionals, strict: true })
    return { values: parsed.values, positionals: parsed.positionals }
  } catch (error) {
    if (error instanceof TypeError && String(error.code).startsWith('ERR_PARSE_ARGS_')) {
      fail(error.message)
    }
    throw error
  }
}

/**
 * Whether the module at `url` is the script Node was started with.
 *
 * @param {string} url the module's `import.meta.url`
 * @param {string | undefined} [entry] defaults to `process.argv[1]`
 */
export function isMain(url, entry = process.argv[1]) {
  if (!entry) return false
  let resolved = path.resolve(entry)
  try {
    resolved = realpathSync(resolved)
  } catch {
    // Not a file on disk (`node -e`, a REPL): not this module.
  }
  return resolved === fileURLToPath(url)
}

/**
 * Runs `main(argv)` when the module at `url` was started from the command line. A
 * `ScriptError` is printed as `[script-name] message` on stderr and sets exit code 1;
 * any other error is a bug and is rethrown with its stack.
 *
 * @param {string} url the script's `import.meta.url`
 * @param {(argv: string[]) => unknown} main
 */
export async function runIfMain(url, main) {
  if (!isMain(url)) return
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    if (!(error instanceof ScriptError)) throw error
    createLog(url).warn(error.message)
    process.exitCode = 1
  }
}
