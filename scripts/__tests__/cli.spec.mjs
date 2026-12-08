import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ScriptError,
  assert,
  createLog,
  fail,
  isMain,
  parseOptions,
  repoRoot,
  runIfMain,
  scriptName,
} from '../lib/cli.mjs'

const here = fileURLToPath(import.meta.url)

describe('cli', () => {
  it('repoRoot is the repository root', () => {
    expect(repoRoot).toBe(path.resolve(path.dirname(here), '../..'))
  })

  it('fail and assert throw a ScriptError with the message', () => {
    expect(() => fail('nope')).toThrow(ScriptError)
    expect(() => assert(0, 'falsy')).toThrow('falsy')
    expect(() => assert('ok', 'unused')).not.toThrow()
  })

  it('scriptName is the file name without its extension', () => {
    expect(scriptName('file:///repo/scripts/api-diff.mjs')).toBe('api-diff')
  })

  it('logs progress to stdout and warnings to stderr, with the script name', () => {
    const out = []
    const err = []
    const log = createLog('file:///repo/scripts/generate.mjs', {
      stdout: { write: (text) => out.push(text) },
      stderr: { write: (text) => err.push(text) },
    })
    log.info('wrote 2 files')
    log.warn('careful')
    expect(out).toEqual(['[generate] wrote 2 files\n'])
    expect(err).toEqual(['[generate] careful\n'])
  })
})

describe('parseOptions', () => {
  const options = { base: { type: 'string', default: 'HEAD' }, changelog: { type: 'boolean' } }

  it('reads values, flags and defaults', () => {
    expect(parseOptions(['--changelog'], options).values).toEqual({
      base: 'HEAD',
      changelog: true,
    })
    expect(parseOptions(['--base', 'v1'], options).values.base).toBe('v1')
  })

  it('fails on an option with no value', () => {
    expect(() => parseOptions(['--base'], options)).toThrow(ScriptError)
    expect(() => parseOptions(['--base'], options)).toThrow(/--base <value>/)
  })

  it('fails on an unknown option', () => {
    expect(() => parseOptions(['--nope'], options)).toThrow(/Unknown option '--nope'/)
  })

  it('takes positional arguments only when allowed', () => {
    expect(() => parseOptions(['file.js'], options)).toThrow(ScriptError)
    expect(parseOptions(['a', 'b c'], {}, { positionals: true }).positionals).toEqual(['a', 'b c'])
  })
})

describe('runIfMain', () => {
  const entry = process.argv[1]
  const exitCode = process.exitCode
  afterEach(() => {
    process.argv[1] = entry
    process.exitCode = exitCode
    vi.restoreAllMocks()
  })

  it('isMain is true only for the script Node was started with', () => {
    expect(isMain(import.meta.url, here)).toBe(true)
    expect(isMain(import.meta.url, path.join(repoRoot, 'scripts/generate.mjs'))).toBe(false)
    expect(isMain(import.meta.url, undefined)).toBe(false)
  })

  it('does not run main when the module is imported', async () => {
    const main = vi.fn()
    await runIfMain(import.meta.url, main)
    expect(main).not.toHaveBeenCalled()
  })

  it('runs main with the arguments after the script name', async () => {
    process.argv[1] = here
    const main = vi.fn()
    await runIfMain(import.meta.url, main)
    expect(main).toHaveBeenCalledWith(process.argv.slice(2))
  })

  it('prints a ScriptError as [script-name] message and sets exit code 1', async () => {
    process.argv[1] = here
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)
    await runIfMain(import.meta.url, () => fail('it broke'))
    expect(write).toHaveBeenCalledWith('[cli.spec] it broke\n')
    expect(process.exitCode).toBe(1)
  })

  it('rethrows any other error', async () => {
    process.argv[1] = here
    await expect(
      runIfMain(import.meta.url, () => {
        throw new TypeError('a bug')
      }),
    ).rejects.toThrow(TypeError)
  })
})
