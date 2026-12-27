// Loads one of the app's TypeScript files into a test, with stand-ins for the
// browser and for anything it imports. Keeps the tests free of extra packages.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);

export function readSource(path) {
  return readFileSync(new URL(path, root), 'utf8');
}

export function loadTs(path, { imports = {}, globals = {} } = {}) {
  const { outputText } = ts.transpileModule(readSource(path), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const exports = {};
  const require = (name) => {
    if (name in imports) return imports[name];
    throw new Error(`${path} imports ${name}, which this test does not provide`);
  };
  vm.runInNewContext(outputText, { exports, module: { exports }, require, ...globals });
  return exports;
}

/** Lets promises that are already settled run their callbacks. */
export const settle = () => new Promise((resolve) => setImmediate(resolve));

/** A clock the test moves by hand. */
export function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const add = (fn, ms, every) => {
    timers.set(nextId, { fn, at: now + (ms ?? 0), every });
    return nextId++;
  };
  return {
    now: () => now,
    pending: () => timers.size,
    setTimeout: (fn, ms) => add(fn, ms),
    setInterval: (fn, ms) => add(fn, ms, ms),
    clearTimeout: (id) => timers.delete(id),
    clearInterval: (id) => timers.delete(id),
    async tick(ms) {
      const end = now + ms;
      for (;;) {
        await settle();
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, timer] = due;
        now = timer.at;
        if (timer.every) timer.at += timer.every;
        else timers.delete(id);
        timer.fn();
      }
      now = end;
      await settle();
    },
  };
}
