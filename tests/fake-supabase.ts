/** A recording stand-in for the Supabase client: every chained call is logged; awaiting returns a scripted result. */
type Op = [string, ...unknown[]];
export type Call = { table: string; ops: Op[] };
type Responder = (ops: Op[]) => { data?: unknown; error?: { message: string } | null; count?: number };

export function fakeDb(responders: Record<string, Responder> = {}, files: string[] = []) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const proxy: unknown = new Proxy({}, {
      get(_t, prop: string) {
        if (prop === "then") {
          const r = responders[table]?.(call.ops) ?? {};
          return (resolve: (v: unknown) => void) => resolve({ data: r.data ?? null, error: r.error ?? null, count: r.count ?? null });
        }
        return (...args: unknown[]) => { call.ops.push([prop, ...args]); return proxy; };
      },
    });
    return proxy;
  };
  const removed: string[][] = [];
  const storage = {
    from: () => ({
      list: async () => ({ data: files.map((name) => ({ name })) }),
      remove: async (paths: string[]) => { removed.push(paths); return {}; },
      getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.example/audio/${p}` } }),
    }),
  };
  return { from, storage, calls, removed };
}

export const op = (c: Call | undefined, name: string) => c?.ops.find((o) => o[0] === name);
export const has = (ops: Op[], name: string) => ops.some((o) => o[0] === name);
