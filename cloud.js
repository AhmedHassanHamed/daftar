/* دفتر — المزامنة السحابية على Supabase (اختيارية).
   الـ anon key بس هو اللي بيتحط هنا. مفتاح الخدمة (service_role) عمره ما يدخل المتصفح ولا الريبو.
   الأمان كله على RLS: كل حساب بيشوف صفه هو بس. */
(function (root) {
  'use strict';
  var D = root.Daftar = root.Daftar || {};
  var CFG = 'daftar.cloud', SES = 'daftar.cloud.session', PULL = 'daftar.cloud.lastPull';

  function cfg() { try { return JSON.parse(root.localStorage.getItem(CFG) || 'null'); } catch (e) { return null; } }
  function setCfg(url, key) {
    url = String(url || '').trim().replace(/\/+$/, '');
    key = String(key || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error('الرابط لازم يكون https://xxxx.supabase.co');
    if (key.length < 40) throw new Error('المفتاح مش شكله صح (anon key)');
    root.localStorage.setItem(CFG, JSON.stringify({ url: url, key: key }));
  }
  function clearCfg() { root.localStorage.removeItem(CFG); root.localStorage.removeItem(SES); }
  function session() { try { return JSON.parse(root.localStorage.getItem(SES) || 'null'); } catch (e) { return null; } }
  function setSession(s) { if (s) root.localStorage.setItem(SES, JSON.stringify(s)); else root.localStorage.removeItem(SES); }
  function on() { return !!(cfg() && session()); }
  function ready() { return !!cfg(); }

  function req(path, opts) {
    var c = cfg();
    if (!c) return Promise.reject(new Error('المزامنة مش متظبطة'));
    var s = session();
    opts = opts || {};
    var headers = {
      'apikey': c.key,
      'Content-Type': 'application/json'
    };
    if (s && s.access_token) headers['Authorization'] = 'Bearer ' + s.access_token;
    else headers['Authorization'] = 'Bearer ' + c.key;
    Object.keys(opts.headers || {}).forEach(function (k) { headers[k] = opts.headers[k]; });
    return fetch(c.url + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = t; }
        if (!r.ok) {
          var msg = (data && (data.msg || data.message || data.error_description || data.hint)) || ('خطأ ' + r.status);
          throw new Error(msg);
        }
        return data;
      });
    });
  }

  function signup(email, pass) {
    return req('/auth/v1/signup', { method: 'POST', body: { email: email, password: pass } }).then(function (d) {
      if (d && d.access_token) { setSession({ access_token: d.access_token, refresh_token: d.refresh_token, user_id: d.user.id, email: email }); return d; }
      if (d && d.user) throw new Error('اتعمل حساب، بس محتاج تأكيد الإيميل. فعّل «Confirm email = Off» في إعدادات Supabase، أو اضغط اللينك اللي في الإيميل وبعدين سجّل دخول.');
      throw new Error('مش قادر أعمل الحساب');
    });
  }
  function login(email, pass) {
    return req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: pass } }).then(function (d) {
      setSession({ access_token: d.access_token, refresh_token: d.refresh_token, user_id: d.user.id, email: email });
      return d;
    });
  }
  function logout() { setSession(null); }

  function pull() {
    var s = session();
    if (!s) return Promise.resolve(null);
    return req('/rest/v1/daftar_stores?id=eq.' + s.user_id + '&select=data,updated_at').then(function (rows) {
      if (!rows || !rows.length) return null;
      root.localStorage.setItem(PULL, String(Date.now()));
      return rows[0];
    });
  }
  function push(doc) {
    var s = session();
    if (!s) return Promise.resolve(false);
    return req('/rest/v1/daftar_stores', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: [{ id: s.user_id, data: doc, updated_at: new Date().toISOString() }]
    }).then(function () { return true; });
  }
  function share(token, payload) {
    var s = session();
    if (!s) return Promise.resolve(false);
    return req('/rest/v1/daftar_shares', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: [{ token: token, payload: payload, owner_id: s.user_id }]
    }).then(function () { return true; });
  }
  function getShare(token) {
    return req('/rest/v1/rpc/daftar_get_share', { method: 'POST', body: { t: token } }).then(function (d) { return d; });
  }
  function test() {
    return req('/rest/v1/daftar_stores?select=id&limit=1').then(function () { return true; });
  }

  D.cloud = {
    cfg: cfg, setCfg: setCfg, clearCfg: clearCfg, session: session, ready: ready, on: on,
    signup: signup, login: login, logout: logout, pull: pull, push: push, share: share, getShare: getShare, test: test
  };
})(window);
