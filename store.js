'use strict';
// Tot el que parla amb Supabase viu aquí.
(() => {
  const { url, key } = window.GITO_CONFIG;
  const sb = url && key ? supabase.createClient(url, key) : null;
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const FIELDS = {
    clients: ['name', 'phone', 'email', 'okmsg', 'hair', 'col', 'skin', 'beard', 'serv', 'notes', 'bday'],
    appts: ['cid', 'name', 'date', 'time', 'dur', 'serv', 'price', 'st', 'note', 'told', 'remind_to'],
  };
  const clean = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? (k.startsWith('remind') ? null : '')]));

  // PostgREST torna com a molt 1.000 files per petició: es demanen per pàgines.
  async function rows(table) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const page = check(await sb.from(table).select('*').order('id').range(from, from + 999));
      out.push(...page.map(clean));
      if (page.length < 1000) return out;
    }
  }

  window.store = {
    ready: !!sb,
    async me() {
      const { session } = check(await sb.auth.getSession());
      if (!session) return null;
      return { email: session.user.email, role: check(await sb.rpc('my_role')) };
    },
    signIn: async (email, password) => check(await sb.auth.signInWithPassword({ email, password })),
    setPassword: async password => check(await sb.auth.updateUser({ password })),
    signOut: () => sb.auth.signOut(),
    async all() {
      const [clients, appts, conf] = await Promise.all([rows('clients'), rows('appts'), sb.from('config').select('data').eq('id', 'main').maybeSingle()]);
      return { clients, appts, cfg: check(conf)?.data || {} };
    },
    async set(table, id, o) {
      const row = { id };
      for (const k of FIELDS[table]) if (k in o) row[k] = o[k];
      if (table === 'clients') row.bday = o.bday || null;
      if (table === 'appts') row.cid = o.cid || null;
      check(await sb.from(table).upsert(row));
    },
    del: async (table, id) => check(await sb.from(table).delete().eq('id', id)),
    cfg: async data => check(await sb.from('config').upsert({ id: 'main', data })),
    watch(fn) {
      let t;
      const soon = () => { clearTimeout(t); t = setTimeout(fn, 400); };
      sb.channel('gito').on('postgres_changes', { event: '*', schema: 'public' }, soon).subscribe();
    },
  };
})();
