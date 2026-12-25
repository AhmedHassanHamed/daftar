/* دفتر — طبقة البيانات. كل التخزين محلي على المتصفح (localStorage).
   الـ API كله async عشان يتقدر يتبدل بمخزن سحابي (Supabase) بعدين من غير ما نلمس الواجهة. */
(function (root) {
  'use strict';
  var D = root.Daftar = root.Daftar || {};
  var KEY = 'daftar.v1';
  var DAY = 86400000;
  var MODE = root.DAFTAR_MODE === 'demo' ? 'demo' : 'real';

  var db = null;

  function nowISO() { return new Date().toISOString(); }
  function uid(prefix) {
    var s = (root.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    return (prefix || 'id') + '_' + s;
  }
  function blank() { return { v: 1, merchants: [], devices: [], shipments: [], session: null }; }

  function load() {
    if (db) return db;
    if (MODE === 'demo') { db = demoDb(); return db; }
    try {
      var raw = root.localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : blank();
    } catch (e) { db = blank(); }
    if (!db.merchants) db = blank();
    return db;
  }
  var skipPush = false, pushTimer = null;
  function persist() {
    if (MODE === 'demo') {
      if (root.Daftar.onDemoWrite) { try { root.Daftar.onDemoWrite(); } catch (e) {} }
      return;
    }
    try { root.localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { throw new Error('المتصفح رفض يحفظ البيانات (مساحة ممتلئة أو وضع خاص).'); }
    if (!skipPush) schedulePush();
  }
  function schedulePush() {
    var C = root.Daftar && root.Daftar.cloud;
    if (!C || !C.on()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { C.push(snapshot()).catch(function () {}); }, 1200);
  }
  function snapshot() {
    var m = current();
    return {
      merchant: m ? { shop: m.shop, owner: m.owner, phone: m.phone } : null,
      devices: mine(), shipments: shipments(), at: nowISO()
    };
  }
  function applyCloud(doc) {
    var m = current();
    if (!m || !doc) return false;
    var d = load();
    skipPush = true;
    d.devices = d.devices.filter(function (x) { return x.merchantId !== m.id; });
    d.shipments = d.shipments.filter(function (x) { return x.merchantId !== m.id; });
    (doc.devices || []).forEach(function (x) { d.devices.push(Object.assign({}, x, { merchantId: m.id })); });
    (doc.shipments || []).forEach(function (x) { d.shipments.push(Object.assign({}, x, { merchantId: m.id })); });
    if (doc.merchant) {
      m.shop = doc.merchant.shop || m.shop;
      m.owner = doc.merchant.owner || m.owner;
      m.phone = doc.merchant.phone || m.phone;
    }
    persist();
    skipPush = false;
    return true;
  }

  /* ---------- تشفير كلمة السر ---------- */
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function hash(pin, salt) {
    var data = new TextEncoder().encode(salt + '|' + pin);
    if (root.crypto && crypto.subtle) {
      return crypto.subtle.digest('SHA-256', data).then(hex);
    }
    // fallback بسيط لو المتصفح مش بيسمح بـ crypto.subtle (http على IP محلي)
    var h = 5381, s = salt + '|' + pin;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; }
    return Promise.resolve('fb' + h.toString(16));
  }

  /* ---------- IMEI ---------- */
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }
  function luhnOk(n) {
    var sum = 0, alt = false;
    for (var i = n.length - 1; i >= 0; i--) {
      var d = +n[i];
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d; alt = !alt;
    }
    return sum % 10 === 0;
  }
  function checkImei(raw) {
    var n = digits(raw);
    if (!n) return { ok: false, reason: 'فاضي' };
    if (n.length !== 15) return { ok: false, reason: 'مش ١٥ رقم (' + n.length + ')' };
    if (!luhnOk(n)) return { ok: true, imei: n, warn: 'الرقم مش مطابق لخانة التحقق (Luhn)' };
    return { ok: true, imei: n };
  }
  function extractImeis(text) {
    var out = [], seen = {};
    var parts = String(text || '').split(/[^0-9]+/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.length === 15) { if (!seen[p]) { seen[p] = 1; out.push(p); } }
      else if (p.length > 15) {
        // رقم طويل ملزوق: نقص منه 15 رقم متتالية
        for (var j = 0; j + 15 <= p.length; j++) {
          var c = p.slice(j, j + 15);
          if (!seen[c]) { seen[c] = 1; out.push(c); }
          j += 14;
        }
      }
    }
    return out;
  }

  /* ---------- حساب المهلة ---------- */
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function daysLeft(dev) {
    var base = dev.activatedAt || dev.addedAt;
    if (!base) return null;
    var total = dev.deadlineDays || 90;
    return total - Math.round((startOfDay(new Date()) - startOfDay(base)) / DAY);
  }
  function deadlineDate(dev) {
    var base = dev.activatedAt || dev.addedAt;
    if (!base) return null;
    var d = new Date(base); d.setDate(d.getDate() + (dev.deadlineDays || 90)); return d;
  }
  function isRisk(dev) {
    if (dev.status === 'registered') return false;
    var left = daysLeft(dev);
    return left !== null && left <= 7;
  }

  /* ---------- الحسابات ---------- */
  function current() {
    var d = load();
    if (!d.session) return null;
    for (var i = 0; i < d.merchants.length; i++) if (d.merchants[i].id === d.session) return d.merchants[i];
    return null;
  }
  function signup(m) {
    var d = load();
    var salt = uid('s');
    return hash(m.pin, salt).then(function (h) {
      var merchant = {
        id: uid('m'), shop: m.shop.trim(), owner: (m.owner || '').trim(), phone: (m.phone || '').trim(),
        salt: salt, hash: h, createdAt: nowISO()
      };
      d.merchants.push(merchant);
      d.session = merchant.id;
      persist();
      return merchant;
    });
  }
  function login(id, pin) {
    var d = load();
    var m = null;
    for (var i = 0; i < d.merchants.length; i++) if (d.merchants[i].id === id) m = d.merchants[i];
    if (!m) return Promise.reject(new Error('الحساب مش موجود'));
    return hash(pin, m.salt).then(function (h) {
      if (h !== m.hash) throw new Error('الرقم السري غلط');
      d.session = m.id; persist(); return m;
    });
  }
  function logout() { var d = load(); d.session = null; persist(); }
  function merchants() { return load().merchants.slice(); }

  /* ---------- هوية الجهاز اللي بيسجل ---------- */
  function deviceLabel() {
    var ua = (root.navigator && navigator.userAgent) || '';
    var os = /Android/i.test(ua) ? 'أندرويد' : /iPhone|iPad|iPod/i.test(ua) ? 'آيفون' : /Windows/i.test(ua) ? 'ويندوز' : /Mac/i.test(ua) ? 'ماك' : 'جهاز';
    var br = /Edg\//i.test(ua) ? 'Edge' : /Chrome\//i.test(ua) ? 'كروم' : /Safari\//i.test(ua) ? 'سفاري' : /Firefox\//i.test(ua) ? 'فايرفوكس' : 'متصفح';
    return br + ' على ' + os;
  }
  function actor() {
    var m = current();
    var tag = root.localStorage.getItem('daftar.deviceTag');
    if (!tag) { tag = Math.random().toString(36).slice(2, 6).toUpperCase(); root.localStorage.setItem('daftar.deviceTag', tag); }
    return { name: (m && (m.owner || m.shop)) || 'التاجر', device: deviceLabel(), tag: tag };
  }
  function logEvent(dev, type, from, to, extra) {
    var a = actor();
    dev.events = dev.events || [];
    dev.events.push({
      at: nowISO(), type: type, from: from == null ? null : from, to: to == null ? null : to,
      by: a.name, device: a.device, tag: a.tag, note: (extra || '')
    });
  }

  /* ---------- الأجهزة ---------- */
  function mine() {
    var m = current(); if (!m) return [];
    return load().devices.filter(function (x) { return x.merchantId === m.id; });
  }
  function get(id) { return load().devices.filter(function (x) { return x.id === id; })[0] || null; }

  function addDevices(rows, opts) {
    opts = opts || {};
    var d = load(), m = current();
    if (!m) throw new Error('لازم تسجل دخول الأول');
    var existing = {};
    d.devices.forEach(function (x) { if (x.merchantId === m.id) existing[x.imei] = 1; });
    var res = { added: 0, dup: 0, bad: [], warnings: [] };
    rows.forEach(function (r) {
      var chk = checkImei(r.imei);
      if (!chk.ok) { res.bad.push({ imei: String(r.imei || ''), reason: chk.reason }); return; }
      if (existing[chk.imei]) { res.dup++; return; }
      existing[chk.imei] = 1;
      if (chk.warn) res.warnings.push(chk.imei);
      var nd = {
        id: uid('d'), merchantId: m.id, imei: chk.imei,
        model: (r.model || '').trim(), price: r.price ? Number(r.price) : null,
        shipmentId: r.shipmentId || null,
        addedAt: r.addedAt ? new Date(r.addedAt).toISOString() : nowISO(),
        activatedAt: r.activatedAt ? new Date(r.activatedAt).toISOString() : null,
        deadlineDays: Number(r.deadlineDays) || 90,
        status: r.status || 'unknown', fees: r.fees || null,
        registeredAt: null, registeredBy: '', note: '',
        source: opts.source || 'manual', createdAt: nowISO(), events: []
      };
      logEvent(nd, 'created', null, 'unknown', 'دخل السجل' + (r.model ? ' — ' + r.model : ''));
      d.devices.push(nd);
      res.added++;
    });
    persist();
    return res;
  }

  function update(id, patch) {
    var d = load(), dev = get(id);
    if (!dev) throw new Error('الجهاز مش موجود');
    var before = { status: dev.status, fees: dev.fees, deadlineDays: dev.deadlineDays, activatedAt: dev.activatedAt, note: dev.note };
    if (patch.status === 'registered' && dev.status !== 'registered' && !patch.registeredAt) {
      patch.registeredAt = nowISO();
    }
    if (patch.status && patch.status !== 'registered') patch.registeredAt = null;
    Object.keys(patch).forEach(function (k) { dev[k] = patch[k]; });
    if (patch.status && patch.status !== before.status) logEvent(dev, 'status', before.status, patch.status, '');
    if ('fees' in patch && patch.fees !== before.fees) logEvent(dev, 'fees', before.fees, patch.fees, '');
    if ('deadlineDays' in patch && patch.deadlineDays !== before.deadlineDays) logEvent(dev, 'deadline', before.deadlineDays, patch.deadlineDays, '');
    if ('activatedAt' in patch && patch.activatedAt !== before.activatedAt) logEvent(dev, 'activated', before.activatedAt, patch.activatedAt, '');
    if ('note' in patch && patch.note !== before.note) logEvent(dev, 'note', before.note, patch.note, '');
    dev.updatedAt = nowISO();
    persist();
    return dev;
  }
  function remove(id) {
    var d = load();
    d.devices = d.devices.filter(function (x) { return x.id !== id; });
    persist();
  }
  function removeMany(ids) {
    var d = load(), set = {};
    ids.forEach(function (i) { set[i] = 1; });
    d.devices = d.devices.filter(function (x) { return !set[x.id]; });
    persist();
  }
  function today() {
    var l = mine();
    var out = { risk: [], due: [], blocked: [], reg: 0 };
    l.forEach(function (d) {
      if (d.status === 'blocked') out.blocked.push(d);
      if (d.status === 'due') out.due.push(d);
      if (isRisk(d)) out.risk.push(d);
      if (d.status === 'registered') out.reg++;
    });
    out.risk.sort(function (a, b) { return (daysLeft(a) || 0) - (daysLeft(b) || 0); });
    return out;
  }
  function setExportStamp() { root.localStorage.setItem('daftar.lastExport', String(Date.now())); }
  function lastExport() { var v = root.localStorage.getItem('daftar.lastExport'); return v ? Number(v) : null; }
  function bulkStatus(ids, status) {
    ids.forEach(function (id) { try { update(id, { status: status }); } catch (e) {} });
  }

  /* ---------- الشحنات ---------- */
  function shipments() {
    var m = current(); if (!m) return [];
    return load().shipments.filter(function (s) { return s.merchantId === m.id; });
  }
  function shipment(id) { return load().shipments.filter(function (s) { return s.id === id; })[0] || null; }
  function createShipment(name, supplier) {
    var m = current();
    var s = { id: uid('s'), merchantId: m.id, name: (name || '').trim() || 'شحنة', supplier: (supplier || '').trim(), createdAt: nowISO() };
    load().shipments.push(s); persist(); return s;
  }
  function devicesOf(shipmentId) { return mine().filter(function (x) { return x.shipmentId === shipmentId; }); }

  /* ---------- إحصاء ---------- */
  function stats(list) {
    var l = list || mine();
    var s = { total: l.length, registered: 0, due: 0, blocked: 0, unknown: 0, risk: 0, fees: 0 };
    l.forEach(function (x) {
      s[x.status === 'registered' ? 'registered' : x.status === 'due' ? 'due' : x.status === 'blocked' ? 'blocked' : 'unknown']++;
      if (isRisk(x)) s.risk++;
      if (x.fees) s.fees += Number(x.fees) || 0;
    });
    return s;
  }

  /* ---------- نسخة احتياطية ---------- */
  function exportJSON() {
    if (MODE === 'demo') throw new Error('النسخة التجريبية مش بتحفظ ولا بتصدّر. سجّل حسابك عشان تشتغل بجد.');
    var m = current();
    var payload = { app: 'daftar', version: 1, exportedAt: nowISO(), merchant: m ? { shop: m.shop, owner: m.owner, phone: m.phone } : null, devices: mine(), shipments: shipments() };
    return JSON.stringify(payload, null, 2);
  }
  function importJSON(text) {
    var p = JSON.parse(text);
    if (!p || p.app !== 'daftar' || !Array.isArray(p.devices)) throw new Error('الملف مش ملف دفتر صالح');
    var m = current();
    var existing = {};
    load().devices.forEach(function (x) { if (x.merchantId === m.id) existing[x.imei] = 1; });
    var n = 0;
    p.devices.forEach(function (x) {
      if (!x.imei || existing[x.imei]) return;
      existing[x.imei] = 1;
      var c = Object.assign({}, x, { id: uid('d'), merchantId: m.id });
      load().devices.push(c); n++;
    });
    persist(); return n;
  }
  function wipe() { root.localStorage.removeItem(KEY); db = null; }

  /* ---------- بيانات النسخة التجريبية (ثابتة، في الذاكرة بس) ---------- */
  function demoDb() {
    var m = { id: 'm_demo', shop: 'موبايلات النور', owner: 'أحمد حسن', phone: '01147729020', salt: 'demo', hash: null, createdAt: '2026-11-02T09:00:00.000Z' };
    var d = blank();
    d.merchants.push(m); d.session = 'm_demo';
    var ship = { id: 's_demo', merchantId: 'm_demo', name: 'شحنة نوفمبر — ٤٨ جهاز', supplier: 'مورد العتبة', createdAt: '2026-11-18T10:00:00.000Z' };
    d.shipments.push(ship);
    var models = ['iPhone 15 128', 'Samsung A55 256', 'Redmi Note 13', 'iPhone 13 128', 'Oppo Reno 11', 'Infinix Note 40', 'Samsung S24 256', 'Realme 12 Pro'];
    var prices = [14500, 9800, 6200, 11200, 8400, 5400, 21000, 7600];
    var now = new Date();
    for (var i = 0; i < 48; i++) {
      var ago = 4 + ((i * 37) % 86);
      var base = new Date(now.getTime() - ago * DAY);
      var st = i < 26 ? 'registered' : (i % 3 === 0 ? 'due' : (i % 7 === 0 ? 'blocked' : 'unknown'));
      var dev = {
        id: 'd_demo_' + i, merchantId: 'm_demo', imei: demoImei(i + 11),
        model: models[i % models.length], price: prices[i % prices.length],
        shipmentId: ship.id, addedAt: base.toISOString(), activatedAt: base.toISOString(),
        deadlineDays: 90, status: st, fees: st === 'registered' ? null : [5350, 3610, 2290][i % 3],
        registeredAt: st === 'registered' ? new Date(base.getTime() + 4 * DAY).toISOString() : null,
        registeredBy: st === 'registered' ? 'أحمد حسن' : '', note: '', source: 'paste',
        createdAt: base.toISOString(), events: []
      };
      dev.events.push({ at: dev.addedAt, type: 'created', from: null, to: 'unknown', by: 'أحمد حسن', device: 'كروم على ويندوز', tag: 'DEMO', note: 'دخل السجل — ' + dev.model });
      if (st === 'registered') dev.events.push({ at: dev.registeredAt, type: 'status', from: 'unknown', to: 'registered', by: 'أحمد حسن', device: 'كروم على ويندوز', tag: 'DEMO', note: 'اتسجل على تليفوني' });
      d.devices.push(dev);
    }
    return d;
  }

  /* ---------- بيانات تجريبية ---------- */
  function seedDemo() {
    wipe();
    var m = { id: uid('m'), shop: 'موبايلات النور', owner: 'أحمد حسن', phone: '01147729020', salt: 'demo', hash: null, createdAt: nowISO() };
    return hash('1234', 'demo').then(function (h) {
      m.hash = h;
      var d = load();
      d.merchants.push(m); d.session = m.id;
      var ship = { id: uid('s'), merchantId: m.id, name: 'شحنة نوفمبر — ٤٨ جهاز', supplier: 'مورد العتبة', createdAt: nowISO() };
      d.shipments.push(ship);
      var models = ['iPhone 15 128', 'Samsung A55 256', 'Redmi Note 13', 'iPhone 13 128', 'Oppo Reno 11', 'Infinix Note 40', 'Samsung S24 256', 'Realme 12 Pro'];
      var statuses = ['registered', 'registered', 'due', 'unknown', 'blocked'];
      for (var i = 0; i < 48; i++) {
        var base = new Date(); base.setDate(base.getDate() - (3 + Math.floor(Math.random() * 88)));
        var st = i < 26 ? 'registered' : statuses[2 + (i % 3)];
        d.devices.push({
          id: uid('d'), merchantId: m.id,
          imei: demoImei(i), model: models[i % models.length],
          price: [14500, 9800, 6200, 11200, 8400, 5400, 21000, 7600][i % 8],
          shipmentId: ship.id, addedAt: base.toISOString(), activatedAt: base.toISOString(),
          deadlineDays: 90, status: st, fees: st === 'registered' ? null : [5350, 3610, 2290][i % 3],
          registeredAt: st === 'registered' ? new Date(base.getTime() + 5 * DAY).toISOString() : null,
          registeredBy: st === 'registered' ? 'التاجر' : '', note: '',
          source: 'paste', createdAt: base.toISOString(), events: []
        });
        var lastDev = d.devices[d.devices.length - 1];
        logEvent(lastDev, 'created', null, 'unknown', 'دخل السجل — ' + lastDev.model);
        if (st === 'registered') { lastDev.events[0].at = new Date(base.getTime() + 5 * DAY).toISOString(); logEvent(lastDev, 'status', 'unknown', 'registered', 'اتسجل على تليفوني'); lastDev.events[1].at = new Date(base.getTime() + 5 * DAY).toISOString(); }
      }
      persist();
      return m;
    });
  }
  function demoImei(i) {
    var base = '3567890' + String(1000000 + i * 7919).slice(0, 7);
    base = base.slice(0, 14);
    // خانة تحقق Luhn
    var sum = 0, alt = true;
    for (var k = base.length - 1; k >= 0; k--) {
      var dgt = +base[k];
      if (alt) { dgt *= 2; if (dgt > 9) dgt -= 9; }
      sum += dgt; alt = !alt;
    }
    var chk = (10 - (sum % 10)) % 10;
    return base + chk;
  }

  D.store = {
    ready: function () { load(); return Promise.resolve(true); },
    signup: signup, login: login, logout: logout, current: current, merchants: merchants,
    devices: function () { return mine().slice().sort(function (a, b) { return new Date(b.addedAt) - new Date(a.addedAt); }); },
    get: get, addDevices: addDevices, update: update, remove: remove, removeMany: removeMany,
    bulkStatus: bulkStatus, today: today, setExportStamp: setExportStamp, lastExport: lastExport,
    snapshot: snapshot, applyCloud: applyCloud, mode: MODE,
    shipments: shipments, shipment: shipment, createShipment: createShipment, devicesOf: devicesOf,
    stats: stats, exportJSON: exportJSON, importJSON: importJSON, wipe: wipe, seedDemo: seedDemo,
    checkImei: checkImei, actor: actor, maskImei: function (i) { return String(i).slice(0, 6) + '•••••' + String(i).slice(-4); }, extractImeis: extractImeis, daysLeft: daysLeft, deadlineDate: deadlineDate, isRisk: isRisk,
    LABELS: { registered: 'مسجل', due: 'رسوم مستحقة', blocked: 'موقوف', unknown: 'مش معروف' }
  };
})(window);
