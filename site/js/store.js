/*
 * Comptes et bibliothèque de trajets.
 *
 * Entrée par la clé d'accès : la bibliothèque est celle de la clé (parcours
 * officiels de la clé, HR.presets, + trajets enregistrés avec cette clé,
 * table key_routes, voir supabase/key_routes.sql).
 *
 * Entrée par un compte (Supabase, e-mail + mot de passe) : chacun retrouve
 * ses trajets sur tous ses appareils (Row Level Security, supabase/schema.sql).
 *
 * Sinon, les trajets sont gardés sur l'appareil (localStorage).
 *
 * Un trajet : { id, name, distance, gain, loop, points:[{lat,lng,label}],
 *               path: polyligne encodée, source, created_at, updated_at }
 */
(() => {
  'use strict';
  const { LS, uid } = HR;
  const cfg = window.HARES_CONFIG || {};
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  const client = enabled ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }) : null;

  let user = null;
  const listeners = new Set();

  // Ne bloque jamais l'appli : une session expirée que Supabase n'arrive pas
  // à renouveler (réseau lent, serveur injoignable) le fait réessayer en
  // boucle ; au bout de quelques secondes on continue sans compte, et la
  // connexion se fera d'elle-même (événement SIGNED_IN) si elle aboutit.
  async function init(timeout = 3500) {
    if (!client) return null;
    client.auth.onAuthStateChange((event, session) => {
      user = session ? session.user : null;
      if (event !== 'INITIAL_SESSION') listeners.forEach(f => f(event, user));
    });
    const session = client.auth.getSession().then(({ data }) => data.session, () => null);
    const s = await Promise.race([session, new Promise(r => setTimeout(() => r(undefined), timeout))]);
    if (s === undefined) console.warn('Comptes : Supabase ne répond pas, on continue sans attendre.');
    else user = s ? s.user : null;
    return user;
  }
  const onAuth = f => listeners.add(f);

  // messages d'erreur Supabase traduits pour l'utilisateur
  function explain(error) {
    const m = (error && (error.message || error.error_description)) || '';
    if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse : ouvre le lien reçu par e-mail.';
    if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
    if (/password.*(at least|6|8)/i.test(m)) return 'Le mot de passe est trop court (8 caractères minimum).';
    if (/rate limit|too many/i.test(m)) return 'Trop de tentatives. Réessaie dans quelques minutes.';
    if (/fetch|network/i.test(m)) return 'Connexion au serveur impossible. Vérifie ta connexion internet.';
    return m || 'Une erreur est survenue.';
  }
  async function call(promise) {
    const { data, error } = await promise;
    if (error) throw new Error(explain(error));
    return data;
  }

  const auth = {
    signIn: (email, password) => call(client.auth.signInWithPassword({ email, password })),
    signUp: (email, password) => call(client.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })),
    signOut: () => call(client.auth.signOut()),
    resetPassword: email => call(client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })),
    updatePassword: password => call(client.auth.updateUser({ password })),
  };

  // ---------- clé d'accès ----------
  // Les trajets enregistrés avec une clé sont ceux de la clé : toute personne
  // qui l'a saisie les voit, sur n'importe quel appareil. Côté Supabase, la
  // clé est envoyée dans l'en-tête « x-hares-key » ; la base ne stocke que
  // son empreinte et ne rend que les trajets de cette empreinte
  // (supabase/key_routes.sql). Sans cette table, repli sur l'appareil.
  const key = { raw: LS.get('k', null), hash: LS.get('access', null) };
  let keyClient = null;
  function setKey(raw, hash) {
    key.raw = raw; key.hash = hash; keyClient = null;
    LS.set('k', raw); LS.set('access', hash);
  }
  function getKeyClient() {
    if (!enabled || !key.raw) return null;
    if (!keyClient) {
      keyClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        global: { headers: { 'x-hares-key': key.raw } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'haresrun-key' },
      });
    }
    return keyClient;
  }
  const keyMissing = e => /key_routes|does not exist|schema cache|could not find/i.test(e.message || '');

  // ---------- bibliothèque ----------
  // Où vont les trajets : clé saisie → trajets de la clé ; sinon compte
  // connecté → trajets du compte ; sinon → cet appareil.
  const store = name => ({
    all: () => LS.get(name, []),
    put(list) { LS.set(name, list); },
  });
  const local = store('library');
  const keyLocal = () => store('library:' + key.hash);
  const remote = () => enabled && user;
  const FIELDS = 'id,name,distance,gain,loop,points,path,source,created_at,updated_at';
  const byDate = list => list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  let keyRemoteOff = false; // table de la clé absente : on reste sur l'appareil

  // Supabase qui ne répond pas ne doit jamais bloquer : 8 s au plus.
  const withTimeout = (p, ms = 8000) => Promise.race([p,
    new Promise((_, no) => setTimeout(() => no(new Error('Supabase ne répond pas.')), ms))]);
  const isLocal = id => String(id || '').startsWith('local-');
  const strip = ({ id, created_at, preset, ...r }) => r;

  /** Met en ligne les trajets de la clé gardés sur l'appareil faute de réseau. */
  async function syncKeyLocal(kc) {
    const st = keyLocal(), pending = st.all();
    if (!pending.length) return;
    await withTimeout(call(kc.from('key_routes').insert(pending.map(strip))));
    st.put([]);
  }

  /** { items, where: 'key' | 'key-device' | 'account' | 'device', warn } */
  async function list() {
    if (key.hash) {
      const presets = ((HR.presets && HR.presets[key.hash]) || []).map(p => ({ ...p, preset: true }));
      const kc = !keyRemoteOff && getKeyClient();
      if (kc) {
        try {
          let rows = await withTimeout(call(kc.from('key_routes').select(FIELDS).order('updated_at', { ascending: false })));
          // la base répond : on y ajoute les trajets restés sur l'appareil
          if (keyLocal().all().length) {
            try { await syncKeyLocal(kc); rows = await withTimeout(call(kc.from('key_routes').select(FIELDS).order('updated_at', { ascending: false }))); }
            catch (e) { console.warn('Mise en ligne des trajets de l’appareil :', e.message); }
          }
          return { items: [...presets, ...byDate(keyLocal().all()), ...rows], where: 'key' };
        } catch (e) {
          if (keyMissing(e)) keyRemoteOff = true;
          return { items: [...presets, ...byDate(keyLocal().all())], where: 'key-device', warn: e.message };
        }
      }
      return { items: [...presets, ...byDate(keyLocal().all())], where: 'key-device' };
    }
    if (remote()) {
      try { return { items: await withTimeout(call(client.from('routes').select(FIELDS).order('updated_at', { ascending: false }))), where: 'account' }; }
      catch (e) { return { items: byDate(local.all()), where: 'device', warn: e.message }; }
    }
    return { items: byDate(local.all()), where: 'device' };
  }

  async function saveTo(c, table, row, id) {
    if (id && !isLocal(id) && !String(id).startsWith('preset-')) {
      const rows = await withTimeout(call(c.from(table).update(row).eq('id', id).select(FIELDS)));
      if (rows.length) return rows[0];
    }
    return (await withTimeout(call(c.from(table).insert(row).select(FIELDS))))[0];
  }
  function saveLocal(st, row, id) {
    const all = st.all(), now = row.updated_at;
    const i = id ? all.findIndex(x => x.id === id) : -1;
    const rec = { ...row, id: i >= 0 ? id : 'local-' + uid(), created_at: i >= 0 ? all[i].created_at : now };
    if (i >= 0) all[i] = rec; else all.push(rec);
    st.put(all);
    return rec;
  }

  /**
   * Crée ou met à jour (si `r.id` existe déjà dans la bibliothèque courante).
   * N'échoue jamais : si Supabase refuse ou ne répond pas, le trajet est
   * gardé sur l'appareil (et, pour une clé, mis en ligne plus tard).
   * Rend { rec, where, warn }.
   */
  async function save(r) {
    const now = new Date().toISOString();
    const row = { name: r.name, distance: r.distance, gain: r.gain ?? null, loop: !!r.loop, points: r.points, path: r.path, source: r.source || null, updated_at: now };
    if (key.hash) {
      const kc = !keyRemoteOff && getKeyClient();
      let warn;
      if (kc && !isLocal(r.id)) {
        try { return { rec: await saveTo(kc, 'key_routes', row, r.id), where: 'key' }; }
        catch (e) { warn = e.message; if (keyMissing(e)) keyRemoteOff = true; console.warn('Enregistrement en ligne :', e.message); }
      }
      return { rec: saveLocal(keyLocal(), row, r.id), where: 'key-device', warn };
    }
    if (remote()) {
      try { return { rec: await saveTo(client, 'routes', row, r.id), where: 'account' }; }
      catch (e) { console.warn('Enregistrement en ligne :', e.message); return { rec: saveLocal(local, row, r.id), where: 'device', warn: e.message }; }
    }
    return { rec: saveLocal(local, row, r.id), where: 'device' };
  }

  async function remove(id) {
    if (String(id).startsWith('preset-')) throw new Error('Ce parcours officiel ne peut pas être supprimé.');
    if (isLocal(id)) {
      if (key.hash) keyLocal().put(keyLocal().all().filter(x => x.id !== id));
      return local.put(local.all().filter(x => x.id !== id));
    }
    if (key.hash) {
      const kc = getKeyClient();
      if (kc) return withTimeout(call(kc.from('key_routes').delete().eq('id', id)));
      return;
    }
    if (remote()) return withTimeout(call(client.from('routes').delete().eq('id', id)));
  }

  /** Copie les trajets gardés sur l'appareil dans le compte connecté. */
  async function importLocal() {
    const all = local.all();
    if (!remote() || !all.length) return 0;
    const rows = all.map(({ id, created_at, ...r }) => r);
    await call(client.from('routes').insert(rows));
    local.put([]);
    return rows.length;
  }

  HR.store = {
    enabled, init, onAuth, auth, list, save, remove, importLocal, setKey,
    localCount: () => local.all().length,
    get user() { return user; },
    get keyHash() { return key.hash; },
    get hasRawKey() { return !!key.raw; },
  };
})();
