import vm from 'vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = readFileSync(join(process.cwd(), 'uxp-plugin/bridge.js'), 'utf8');

/** Runs the real panel script against stubbed UXP modules and DOM. */
function loadPanel(getEntryWithUrl: jest.Mock) {
  const elements: Record<string, any> = {};
  const element = () => {
    const handlers: Record<string, () => void> = {};
    return {
      value: '', textContent: '', className: '', disabled: false, children: [],
      appendChild() {}, removeChild() {},
      addEventListener: (name: string, fn: () => void) => { handlers[name] = fn; },
      click: () => handlers.click?.(),
    };
  };
  const store = new Map<string, string>();
  let ready: () => Promise<void> = async () => {};
  const modules: Record<string, unknown> = {
    uxp: { storage: { localFileSystem: { getEntryWithUrl } }, host: {}, versions: {}, entrypoints: { setup() {} } },
    premierepro: {},
  };
  vm.runInNewContext(SOURCE, {
    require: (name: string) => modules[name],
    document: { getElementById: (id: string) => (elements[id] ??= element()), createElement: element },
    window: { addEventListener: (_: string, fn: () => Promise<void>) => { ready = fn; } },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    console: { log() {} },
    setTimeout, clearTimeout, setInterval, clearInterval,
  });
  return { open: () => ready(), el: (id: string) => elements[id] };
}

function folder(): any {
  return {
    isFolder: true,
    nativePath: '/private/tmp/premiere-mcp-bridge',
    getEntry: async () => folder(),
    getEntries: async () => [],
    createFile: async () => ({ write: async () => undefined }),
  };
}

describe('UXP transcript panel auto-start', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('starts when the panel opens, and a second start adds no timers', async () => {
    const panel = loadPanel(jest.fn(async () => folder()));
    await panel.open();
    expect(panel.el('status').textContent).toBe('Running');
    expect(jest.getTimerCount()).toBe(2);

    panel.el('start').click();
    await jest.advanceTimersByTimeAsync(0);
    expect(jest.getTimerCount()).toBe(2);

    panel.el('stop').click();
    expect(panel.el('status').textContent).toBe('Stopped');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('retries until the bridge root exists', async () => {
    const getEntry = jest.fn(async () => folder()).mockRejectedValueOnce(new Error('missing'));
    const panel = loadPanel(getEntry);
    await panel.open();
    expect(panel.el('status').textContent).toBe('Waiting for bridge root');

    await jest.advanceTimersByTimeAsync(5000);
    expect(panel.el('status').textContent).toBe('Running');
  });

  it('stops retrying when Stop is clicked', async () => {
    const getEntry = jest.fn(async () => { throw new Error('missing'); });
    const panel = loadPanel(getEntry);
    await panel.open();
    expect(panel.el('stop').disabled).toBe(false);
    panel.el('stop').click();

    await jest.advanceTimersByTimeAsync(20000);
    expect(getEntry).toHaveBeenCalledTimes(1);
    expect(panel.el('status').textContent).toBe('Stopped');
  });

  it('honors Stop clicked while the bridge root is still opening', async () => {
    let resolve: (value: unknown) => void = () => {};
    const panel = loadPanel(jest.fn(() => new Promise((r) => { resolve = r; })));
    const opening = panel.open();
    await jest.advanceTimersByTimeAsync(0);
    panel.el('stop').click();
    resolve(folder());
    await opening;
    expect(panel.el('status').textContent).toBe('Stopped');
    expect(jest.getTimerCount()).toBe(0);
  });
});
