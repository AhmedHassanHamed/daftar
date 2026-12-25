/* دفتر — واجهة التطبيق */
(function () {
  'use strict';
  var D = window.Daftar, S = D.store;
  var app = document.getElementById('app');
  var DAY = 86400000;
  var MODE = (window.DAFTAR_MODE === 'demo') ? 'demo' : 'real';
  var REAL_URL = 'app.html';
  var DISCLAIMER = 'الرسوم والأسعار اللي بتظهر هنا إرشادية. التسجيل على تطبيق «تليفوني» مسؤولية التاجر، ودفتر مش تابع للجهاز القومي لتنظيم الاتصالات.';

  /* ---------------- أدوات ---------------- */
  var IC = {
    dash: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    list: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.6 3H9.4l-.3 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L5 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.3 2.6h5.2l.3-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.06-.33.1-.66.1-1z"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24"><path d="M12 3l9 16H3l9-16z"/><path d="M12 9v5M12 17h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>',
    qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3M14 20h7"/></svg>',
    print: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 17h12v4H6z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 21h16"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(d) {
    if (!d) return '—';
    var x = new Date(d); if (isNaN(x)) return '—';
    return ('0' + x.getDate()).slice(-2) + '/' + ('0' + (x.getMonth() + 1)).slice(-2) + '/' + x.getFullYear();
  }
  function fmtMoney(n) { return n || n === 0 ? Number(n).toLocaleString('en-US') + ' ج' : '—'; }
  function toast(msg, isErr) {
    if (MODE === 'demo' && msg && msg.indexOf('نسخة تجريبية') === -1) msg = msg + ' — نسخة تجريبية، مش محفوظ';
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast' + (isErr ? ' err' : ''); t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function on(sel, ev, fn, root) { var e = qs(sel, root); if (e) e.addEventListener(ev, fn); }
  function daysBadge(dev) {
    if (dev.status === 'registered' || dev.status === 'blocked') return '';
    var left = S.daysLeft(dev);
    if (left === null) return '<span class="days">—</span>';
    if (left < 0) return '<span class="days bad">فات ' + Math.abs(left) + ' يوم</span>';
    if (left === 0) return '<span class="days bad">آخر يوم النهاردة</span>';
    return '<span class="days ' + (left <= 7 ? 'warn' : '') + '">فاضل ' + left + ' يوم</span>';
  }
  function badge(st) {
    var cls = { registered: 'b-reg', due: 'b-due', blocked: 'b-blk', unknown: 'b-unk' }[st] || 'b-unk';
    return '<span class="badge ' + cls + '"><span class="dot"></span>' + S.LABELS[st] + '</span>';
  }
  function qrSvg(text, cell) {
    try {
      var q = qrcode(0, 'M'); q.addData(text); q.make();
      return q.createSvgTag({ cellSize: cell || 3, margin: 1, scalable: true });
    } catch (e) { return '<div class="note warn">تعذر توليد الـ QR (الرابط طويل).</div>'; }
  }
  function b64url(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }
  function checksum(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  }
  function baseUrl() { return location.origin + location.pathname; }
  function verifyPayload(dev, merchant) {
    var body = {
      v: 1, s: merchant.shop, o: merchant.owner || '',
      i: dev.imei, m: dev.model || '', st: dev.status,
      a: dev.addedAt ? fmtDate(dev.addedAt) : '', r: dev.registeredAt ? fmtDate(dev.registeredAt) : '',
      d: dev.deadlineDays || 90, left: S.daysLeft(dev),
      t: fmtDate(new Date()) + ' ' + ('0' + new Date().getHours()).slice(-2) + ':' + ('0' + new Date().getMinutes()).slice(-2)
    };
    var json = JSON.stringify(body);
    return b64url(json) + '.' + checksum(json);
  }
  function verifyLink(dev, merchant) { return baseUrl() + '#/v/' + verifyPayload(dev, merchant); }

  /* ---------------- الهيكل ---------------- */
  function shell(active, content) {
    var m = S.current();
    var nav = [
      ['#/', 'dash', 'النهاردة'],
      ['#/devices', 'list', 'الأجهزة'],
      ['#/add', 'plus', 'إضافة'],
      ['#/settings', 'gear', 'الإعدادات']
    ];
    var top = nav.map(function (n) {
      return '<a href="' + n[0] + '" class="' + (active === n[1] ? 'on' : '') + '">' + n[2] + '</a>';
    }).join('');
    var bottom = nav.map(function (n) {
      return '<a href="' + n[0] + '" class="' + (active === n[1] ? 'on' : '') + '">' + IC[n[1]] + '<span>' + n[2] + '</span></a>';
    }).join('');
    app.innerHTML =
      '<header class="topbar"><div class="topbar-in">' +
        '<a href="#/" class="brand"><span class="mark">' + IC.box + '</span><span>دفتر<small>سجل تسجيل الأجهزة</small></span></a>' +
        '<nav class="topnav">' + top + '</nav>' +
        '<div class="shop">' + esc(m ? m.shop : '') + '</div>' +
      '</div></header>' +
      (MODE === 'demo' ? '<div class="demobar"><b>نسخة تجريبية</b><span>دي نسخة للعرض ببيانات جاهزة — أي حاجة تضيفها مش بتتحفظ.</span><a href="' + REAL_URL + '">افتح نسختك</a></div>' : '') +
      '<main class="wrap">' + content + '</main>' +
      '<nav class="tabbar">' + bottom + '</nav>';
  }

  /* ---------------- الدخول ---------------- */
  function viewLogin() {
    var ms = S.merchants();
    app.innerHTML =
      '<div class="auth"><div class="auth-card">' +
        '<div class="brand"><span class="mark">' + IC.box + '</span><span>دفتر<small>سجل تسجيل الأجهزة</small></span></div>' +
        '<p class="auth-sub">دفتر واحد لكل جهاز في محلك: مسجل ولا لأ، فاضل كام يوم من مهلة التسجيل، والرسوم — قبل ما الجهاز يتقفل.</p>' +
        (ms.length ? (
          '<div class="field"><span>ادخل على حسابك</span>' +
          '<select id="who">' + ms.map(function (m) { return '<option value="' + m.id + '">' + esc(m.shop) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><span>الرقم السري</span><input id="pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="٤ أرقام على الأقل"></div>' +
          '<button class="btn block" id="doLogin">دخول</button>' +
          '<div class="divider"></div>'
        ) : '') +
        '<div id="signupBox"' + (ms.length ? ' class="hidden"' : '') + '>' +
          '<div class="field"><span>اسم المحل</span><input id="shop" placeholder="موبايلات النور"></div>' +
          '<div class="grid2">' +
            '<div class="field"><span>اسمك</span><input id="owner" placeholder="التاجر"></div>' +
            '<div class="field"><span>الموبايل</span><input id="phone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
          '</div>' +
          '<div class="field"><span>رقم سري للحساب</span><input id="newpin" type="password" inputmode="numeric" placeholder="٤ أرقام على الأقل"><span class="hint">الحساب والبيانات على الجهاز ده. اعمل نسخة احتياطية من الإعدادات.</span></div>' +
          '<div class="field"><span>كود التفعيل</span><input id="code" placeholder="DFTR-XXXX-XXXX" dir="ltr" style="text-transform:uppercase"><span class="hint">الكود بيجيلك بعد الاشتراك. من غيره الحساب بيتعمل بس السجل مقفول.</span></div>' +
          '<button class="btn block" id="doSignup">إنشاء الحساب</button>' +
        '</div>' +
        (ms.length ? '<button class="btn ghost block" id="showSignup" style="margin-top:8px">حساب محل تاني</button>' : '') +
        '<div class="divider"></div>' +
        '<button class="btn soft block" id="demo">شوف نسخة تجريبية ببيانات جاهزة</button>' +
        '<p class="center muted" style="font-size:12px;margin-top:14px">' + esc(DISCLAIMER) + '</p>' +
      '</div></div>';

    on('#doLogin', 'click', function () {
      var id = qs('#who').value, pin = qs('#pin').value;
      S.login(id, pin).then(function () { location.hash = '#/'; }).catch(function (e) { toast(e.message, true); });
    });
    on('#doSignup', 'click', function () {
      var shop = qs('#shop').value.trim(), pin = qs('#newpin').value;
      if (!shop) return toast('اكتب اسم المحل', true);
      if (pin.length < 4) return toast('الرقم السري ٤ أرقام على الأقل', true);
      var code = (qs('#code').value || '').trim().toUpperCase();
      checkCode(code).then(function (ok) {
        if (!ok) { toast('كود التفعيل مش صحيح. كلّم أحمد عشان تاخد كود.', true); return; }
        S.signup({ shop: shop, owner: qs('#owner').value, phone: qs('#phone').value, pin: pin })
          .then(function () { toast('تم إنشاء الحساب'); location.hash = '#/start'; });
      });
    });
    on('#showSignup', 'click', function () { qs('#signupBox').classList.remove('hidden'); });
    on('#demo', 'click', function () {
      S.seedDemo().then(function () { toast('نسخة تجريبية جاهزة — الرقم السري 1234'); location.hash = '#/'; });
    });
  }

  /* ---------------- لوحة التحكم ---------------- */
  function viewDashboard() {
    var m = S.current(), all = S.devices(), st = S.stats(all), t = S.today();
    var recent = all.slice(0, 4);
    var week = Date.now() - 7 * DAY;
    var addedWeek = all.filter(function (d) { return new Date(d.addedAt).getTime() >= week; }).length;
    var regWeek = all.filter(function (d) { return d.registeredAt && new Date(d.registeredAt).getTime() >= week; }).length;
    var lastExp = S.lastExport();
    var needBackup = MODE !== 'demo' && all.length >= 5 && (!lastExp || Date.now() - lastExp > 7 * DAY);
    var todo = t.risk.slice(0, 5);

    shell('dash',
      '<div class="hero">' +
        '<h1>' + esc(m.shop) + '</h1>' +
        '<p>' + (st.total === 0 ? 'ابدأ بلصق أرقام شحنتك — دقيقة واحدة.' :
          (t.risk.length ? 'محتاج تصرف على <b>' + t.risk.length + '</b> جهاز قبل ما يتقفل.' : 'مفيش جهاز في خطر الإيقاف النهاردة.')) + '</p>' +
        '<div class="btn-row"><a class="btn" href="#/add">' + IC.plus + ' إضافة أجهزة</a>' +
          '<a class="btn ghost" href="#/devices">' + IC.list + ' السجل (' + st.total + ')</a></div>' +
      '</div>' +

      '<div class="card quick" style="margin-top:12px">' +
        '<div class="quickrow">' +
          '<input id="quickImei" inputmode="numeric" autocomplete="off" placeholder="الصق IMEI جهاز واحد هنا">' +
          '<button class="btn" id="quickAdd">أضف</button>' +
        '</div>' +
        '<div class="quickhint">أو <a href="#/add">الصق شحنة كاملة (٥٠–٢٠٠ رقم مرة واحدة)</a></div>' +
      '</div>' +

      (needBackup ? '<div class="card" style="margin-top:12px"><div class="note warn" style="display:flex;gap:10px;align-items:center">' +
        '<span style="flex:1">البيانات على الجهاز ده بس. نزّل نسخة احتياطية عشان متخسرهاش.</span>' +
        '<button class="btn sm ghost" id="backupNow">نزّل نسخة</button></div></div>' : '') +

      '<div class="section-title"><h2>مطلوب منك النهاردة</h2><a class="more" href="#/devices?f=risk">كلها</a></div>' +
      '<div class="card">' + (todo.length ? '<div class="list">' + todo.map(deviceRow).join('') + '</div>'
        : '<div class="empty">' + IC.check + '<b>مفيش حاجة مستعجلة</b>' +
          (st.total ? 'كل الأجهزة مسجلة أو لسه في المهلة.' : 'ضيف أجهزتك وهتلاقي هنا اللي محتاج تصرف.') + '</div>') + '</div>' +

      '<div class="tiles">' +
        '<a class="tile amber" href="#/devices?f=due"><span class="n num">' + st.due + '</span><span class="l">رسوم مستحقة</span></a>' +
        '<a class="tile red" href="#/devices?f=blocked"><span class="n num">' + st.blocked + '</span><span class="l">موقوف</span></a>' +
        '<a class="tile green" href="#/devices?f=registered"><span class="n num">' + st.registered + '</span><span class="l">مسجل</span></a>' +
      '</div>' +

      '<div class="section-title"><h2>آخر إضافات</h2><a class="more" href="#/devices">كل الأجهزة</a></div>' +
      '<div class="card">' + (recent.length ? '<div class="list">' + recent.map(deviceRow).join('') + '</div>'
        : '<div class="empty">' + IC.box + '<b>السجل فاضي</b>ابدأ بلصق قائمة أرقام شحنة.</div>') + '</div>' +

      '<div class="section-title"><h2>تقرير الأسبوع</h2></div>' +
      '<div class="card">' +
        '<div class="kpis" style="grid-template-columns:1fr 1fr">' +
          '<div class="kpi"><div class="k">دخل السجل</div><div class="v num">' + addedWeek + '</div><div class="s">آخر ٧ أيام</div></div>' +
          '<div class="kpi ok"><div class="k">اتسجل</div><div class="v num">' + regWeek + '</div><div class="s">آخر ٧ أيام</div></div>' +
        '</div>' +
        '<div class="btn-row" style="margin-top:12px"><a class="btn ghost sm" href="#/print/week">' + IC.print + ' طباعة التقرير</a></div>' +
      '</div>' +
      '<p class="muted center" style="font-size:11.5px;margin-top:18px">' + esc(DISCLAIMER) + '</p>'
    );

    on('#quickAdd', 'click', quickAdd);
    on('#quickImei', 'keydown', function (e) { if (e.key === 'Enter') quickAdd(); });
    on('#backupNow', 'click', function () { downloadBackup(); });
  }

  function quickAdd() {
    var inp = qs('#quickImei');
    var val = (inp.value || '').trim();
    if (!val) return toast('اكتب أو الصق رقم IMEI', true);
    var found = S.extractImeis(val);
    if (!found.length) return toast('مالقيتش رقم ١٥ رقم صحيح', true);
    var ships = S.shipments();
    var r = S.addDevices(found.map(function (i) { return { imei: i, shipmentId: ships.length ? ships[0].id : null }; }), { source: 'quick' });
    if (!r.added) { toast(r.dup ? 'الجهاز ده موجود في السجل خلاص' : 'الرقم مش صالح', true); return; }
    var dev = S.devices().filter(function (d) { return d.imei === found[0]; })[0];
    inp.value = '';
    toast('اتضاف — حدد حالته دلوقتي');
    if (dev) location.hash = '#/device/' + dev.id;
  }

  function downloadBackup() {
    var json;
    try { json = S.exportJSON(); } catch (e) { toast(e.message, true); return; }
    var blob = new Blob([json], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'daftar-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    S.setExportStamp();
    toast('النسخة اتنزلت');
  }

  function deviceRow(d) {
    return '<a class="row" href="#/device/' + d.id + '">' +
      '<div class="main"><div class="t">' + esc(d.imei) + '</div>' +
      '<div class="s"><span class="c-model">' + esc(d.model || 'بدون موديل') + '</span><span>·</span><span>' + fmtDate(d.addedAt) + '</span></div></div>' +
      '<div class="end">' + badge(d.status) + daysBadge(d) + '</div>' +
    '</a>';
  }

  /* ---------------- أول تشغيل ---------------- */
  function viewStart() {
    shell('plus',
      '<div class="section-title" style="margin-top:4px"><h2>خطوتين وتبدأ</h2></div>' +
      '<div class="card">' +
        '<div class="step"><span class="dot">١</span><div><b>الصق أرقام شحنتك</b><div class="muted">سطر لكل رقم، أو الصق القائمة كلها زي ما هي من المورد.</div></div></div>' +
        '<textarea id="bulk" placeholder="356789012345678&#10;356789012345679&#10;356789012345680"></textarea>' +
        '<div id="cnt" class="muted" style="font-size:13px;margin-top:6px"></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="step"><span class="dot">٢</span><div><b>سمّي الشحنة</b><div class="muted">تقدر تسيبها فاضية، بنسميها بتاريخ النهاردة.</div></div></div>' +
        '<input id="sname" placeholder="شحنة ديسمبر" style="width:100%">' +
      '</div>' +
      '<button class="btn block" id="go" style="margin-top:12px">أضف الأجهزة للسجل</button>' +
      '<p class="muted center" style="font-size:12px;margin-top:10px">بعد كده تعلّم كل جهاز: مسجل / رسوم مستحقة / موقوف — وتطبع شيت وملصقات.</p>' +
      '<p class="muted center" style="font-size:11.5px;margin-top:14px">' + esc(DISCLAIMER) + '</p>'
    );
    var refresh = function () {
      var n = S.extractImeis(qs('#bulk').value).length;
      qs('#cnt').textContent = n ? n + ' رقم جاهز' : '';
    };
    on('#bulk', 'input', refresh);
    on('#go', 'click', function () {
      var imeis = S.extractImeis(qs('#bulk').value);
      if (!imeis.length) return toast('مالقيتش أرقام ١٥ رقم', true);
      var name = qs('#sname').value.trim() || 'شحنة ' + fmtDate(new Date());
      var ship = S.createShipment(name, '');
      var r = S.addDevices(imeis.map(function (i) { return { imei: i, shipmentId: ship.id }; }), { source: 'wizard' });
      toast('اتضاف ' + r.added + ' جهاز');
      location.hash = '#/devices';
    });
  }

  /* ---------------- قائمة الأجهزة ---------------- */
  var filt = { f: 'all', q: '' };
  var picked = {};
  function viewDevices() {
    var all = S.devices();
    var counts = S.stats(all);
    var list = all.filter(function (d) {
      if (filt.f === 'risk') return S.isRisk(d);
      if (filt.f !== 'all' && d.status !== filt.f) return false;
      return true;
    }).filter(function (d) {
      if (!filt.q) return true;
      var q = filt.q.toLowerCase();
      return d.imei.indexOf(q) > -1 || d.imei.slice(-6).indexOf(q) > -1 || (d.model || '').toLowerCase().indexOf(q) > -1;
    });
    var chips = [
      ['all', 'الكل (' + counts.total + ')'],
      ['risk', 'خطر (' + counts.risk + ')'],
      ['due', 'رسوم (' + counts.due + ')'],
      ['blocked', 'موقوف (' + counts.blocked + ')'],
      ['registered', 'مسجل (' + counts.registered + ')'],
      ['unknown', 'مش معروف (' + counts.unknown + ')']
    ].map(function (c) {
      return '<button class="chip ' + (filt.f === c[0] ? 'on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>';
    }).join('');

    shell('list',
      '<div class="section-title" style="margin-top:4px"><h2>السجل</h2><a class="more" href="#/add">+ إضافة</a></div>' +
      '<div class="searchbox">' + IC.search + '<input id="q" type="text" inputmode="numeric" placeholder="IMEI أو آخر ٦ أرقام أو الموديل" value="' + esc(filt.q) + '"></div>' +
      '<div class="filters">' + chips + '</div>' +
      (list.length ? (
        '<div class="card" style="padding:10px 12px">' +
          '<div class="thead"><span></span><span>الجهاز</span><span>الحالة</span><span>المهلة</span><span>الإضافة</span></div>' +
          '<div class="rows">' + list.map(function (d) {
            return '<div class="row' + (picked[d.id] ? ' sel' : '') + '" data-id="' + d.id + '">' +
              '<input type="checkbox" class="pick" data-id="' + d.id + '"' + (picked[d.id] ? ' checked' : '') + ' aria-label="اختيار">' +
              '<a class="t" href="#/device/' + d.id + '">' + esc(d.imei) + '</a>' +
              '<a class="c-model desktop-only" href="#/device/' + d.id + '">' + esc(d.model || '—') + '</a>' +
              '<div class="mobile-only" style="display:flex;gap:6px;flex-wrap:wrap">' + badge(d.status) + daysBadge(d) + '</div>' +
              '<div class="desktop-only">' + badge(d.status) + '</div>' +
              '<div class="desktop-only">' + daysBadge(d) + '</div>' +
              '<div class="desktop-only muted" style="font-size:13px">' + fmtDate(d.addedAt) + '</div>' +
            '</div>';
          }).join('') + '</div>' +
        '</div>'
      ) : '<div class="card"><div class="empty">' + IC.search + '<b>مفيش نتايج</b>جرّب فلتر تاني أو أضف أجهزة.</div></div>') +
      '<p class="muted center" style="font-size:11.5px;margin-top:16px">' + esc(DISCLAIMER) + '</p>'
    );

    on('#q', 'input', function (e) {
      filt.q = e.target.value;
      var pos = e.target.selectionStart;
      viewDevices();
      var el = qs('#q'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    qsa('.chip').forEach(function (b) {
      b.addEventListener('click', function () { filt.f = b.dataset.f; viewDevices(); });
    });
    qsa('.pick').forEach(function (cb) {
      cb.addEventListener('change', function () {
        if (cb.checked) picked[cb.dataset.id] = 1; else delete picked[cb.dataset.id];
        renderBulkBar();
        var row = cb.closest('.row'); if (row) row.classList.toggle('sel', cb.checked);
      });
    });
    renderBulkBar();
  }

  function pickedIds() { return Object.keys(picked); }
  function renderBulkBar() {
    var old = qs('#bulkbar'); if (old) old.remove();
    var ids = pickedIds();
    if (!ids.length) return;
    var bar = document.createElement('div');
    bar.id = 'bulkbar'; bar.className = 'bulkbar';
    bar.innerHTML = '<span class="cnt">' + ids.length + ' محدد</span>' +
      '<button class="btn sm teal" data-act="registered">علّم كمسجل</button>' +
      '<button class="btn sm ghost" data-act="due">رسوم مستحقة</button>' +
      '<button class="btn sm ghost danger" data-act="del">حذف</button>' +
      '<button class="btn sm ghost" data-act="none">إلغاء</button>';
    document.body.appendChild(bar);
    qsa('button', bar).forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.dataset.act;
        if (act === 'none') { picked = {}; viewDevices(); return; }
        if (act === 'del') {
          if (!confirm('تحذف ' + ids.length + ' جهاز من السجل؟')) return;
          S.removeMany(ids); picked = {}; toast('اتحذفوا'); viewDevices(); return;
        }
        S.bulkStatus(ids, act); picked = {}; toast('اتحدث ' + ids.length + ' جهاز'); viewDevices();
      });
    });
  }

  /* ---------------- إضافة أجهزة ---------------- */
  function viewAdd() {
    var ships = S.shipments();
    shell('plus',
      '<div class="section-title" style="margin-top:4px"><h2>إضافة أجهزة</h2></div>' +
      '<div class="card">' +
        '<div class="field"><span>الشحنة</span>' +
          '<select id="ship">' + ships.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('') +
          '<option value="__new">+ شحنة جديدة</option></select>' +
        '</div>' +
        '<div id="newShip" class="hidden"><div class="grid2">' +
          '<div class="field"><span>اسم الشحنة</span><input id="shipName" placeholder="شحنة ديسمبر"></div>' +
          '<div class="field"><span>المورد</span><input id="supplier" placeholder="مورد العتبة"></div>' +
        '</div></div>' +
        '<div class="field"><span>أرقام IMEI — واحد في كل سطر، أو الصق قائمة الشحنة كلها</span>' +
          '<textarea id="imeis" placeholder="356789012345678&#10;356789012345679&#10;356789012345680"></textarea>' +
          '<span class="hint">بياخد الأرقام من أي نص: سطور، فواصل، أو ملزوقة. المكرر بيترفض تلقائيًا.</span>' +
        '</div>' +
        '<div class="grid2">' +
          '<div class="field"><span>الموديل (اختياري)</span><input id="model" placeholder="iPhone 15 128"></div>' +
          '<div class="field"><span>سعر الشراء (اختياري)</span><input id="price" type="number" inputmode="numeric" placeholder="14500"></div>' +
        '</div>' +
        '<div class="grid2">' +
          '<div class="field"><span>مهلة التسجيل</span><select id="deadline"><option value="90">٩٠ يوم (القاعدة العامة)</option><option value="120">١٢٠ يوم (مصري مقيم بالخارج)</option></select></div>' +
          '<div class="field"><span>تاريخ أول تشغيل (اختياري)</span><input id="activated" type="date"></div>' +
        '</div>' +
        '<div class="btn-row">' +
          '<button class="btn" id="save">' + IC.plus + ' أضف للسجل</button>' +
          '<button class="btn ghost" id="scan">' + IC.cam + ' سكان بالكاميرا</button>' +
        '</div>' +
        '<div id="preview" style="margin-top:12px"></div>' +
      '</div>' +
      '<div class="card"><div class="note">المهلة بتبدأ من <b>أول تشغيل الجهاز على شبكة مصرية</b>، مش من يوم الشراء. لو مش عارف التاريخ، سيب الخانة فاضية ودفتر هيحسب من يوم الإضافة (أسوأ حالة).</div></div>' +
      '<div id="scanBox" class="hidden"><div class="card"><div class="card-h"><h3>سكان باركود الجهاز</h3><button class="btn ghost sm" id="closeScan" style="margin-inline-start:auto">إغلاق</button></div>' +
        '<video id="video" playsinline style="width:100%;border-radius:12px;background:#000" muted></video>' +
        '<p class="muted" id="scanMsg" style="margin-top:8px;font-size:13px">وجّه الكاميرا على باركود العلبة.</p></div></div>'
    );

    var total = 0;
    function refresh() {
      var txt = qs('#imeis').value;
      var found = S.extractImeis(txt);
      var bad = S.extractImeis(txt).filter(function (x) { return !S.checkImei(x).ok; });
      var prev = qs('#preview');
      if (!found.length) { prev.innerHTML = ''; return; }
      prev.innerHTML = '<div class="note"><b>' + found.length + '</b> رقم جاهز للإضافة' +
        (bad.length ? ' — <b>' + bad.length + '</b> رقم مش صالح هيتخطى' : '') +
        ' — المكرر هيتخطى تلقائيًا.</div>';
    }
    on('#imeis', 'input', refresh);
    on('#ship', 'change', function () { qs('#newShip').classList.toggle('hidden', qs('#ship').value !== '__new'); });
    on('#save', 'click', function () {
      var imeis = S.extractImeis(qs('#imeis').value);
      if (!imeis.length) return toast('مالقيتش أرقام ١٥ رقم في النص', true);
      var shipId = qs('#ship').value;
      if (shipId === '__new') {
        var nm = qs('#shipName').value.trim() || 'شحنة ' + fmtDate(new Date());
        shipId = S.createShipment(nm, qs('#supplier').value).id;
      }
      var rows = imeis.map(function (i) {
        return { imei: i, model: qs('#model').value, price: qs('#price').value, shipmentId: shipId, deadlineDays: qs('#deadline').value, activatedAt: qs('#activated').value || null };
      });
      var r = S.addDevices(rows, { source: 'paste' });
      toast('اتضاف ' + r.added + ' جهاز' + (r.dup ? ' — ' + r.dup + ' مكرر اتخطى' : '') + (r.bad.length ? ' — ' + r.bad.length + ' رقم غير صالح' : ''));
      qs('#imeis').value = ''; refresh();
      if (r.added) setTimeout(function () { location.hash = '#/devices'; }, 600);
    });

    var stream = null;
    on('#scan', 'click', function () {
      var box = qs('#scanBox'); box.classList.remove('hidden');
      if (!('BarcodeDetector' in window)) {
        qs('#scanMsg').innerHTML = 'المتصفح ده مش بيدعم قراءة الباركود من الكاميرا. اكتب الرقم يدوي في الخانة — أو استخدم كروم على أندرويد.';
        return;
      }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
        stream = s; var v = qs('#video'); v.srcObject = s; v.play();
        var det = new window.BarcodeDetector({ formats: ['code_128', 'code_39', 'ean_13', 'qr_code', 'itf'] });
        var last = '';
        var loop = setInterval(function () {
          if (!stream) return clearInterval(loop);
          det.detect(v).then(function (codes) {
            codes.forEach(function (c) {
              var got = S.extractImeis(c.rawValue);
              if (got.length && got[0] !== last) {
                last = got[0];
                var t = qs('#imeis'); t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + got[0];
                refresh(); qs('#scanMsg').textContent = 'اتقرأ: ' + got[0];
              }
            });
          }).catch(function () {});
        }, 400);
        qs('#scanMsg').textContent = 'وجّه الكاميرا على باركود العلبة.';
      }).catch(function () {
        qs('#scanMsg').textContent = 'مش قادر أفتح الكاميرا (محتاج إذن أو https). اكتب الرقم يدوي.';
      });
    });
    on('#closeScan', 'click', function () {
      qs('#scanBox').classList.add('hidden');
      if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    });
  }

  /* ---------------- صفحة الجهاز ---------------- */
  function viewDevice(id) {
    var d = S.get(id), m = S.current();
    if (!d) { location.hash = '#/devices'; return; }
    var link = verifyLink(d, m);
    var dl = S.deadlineDate(d), left = S.daysLeft(d);
    shell('list',
      '<div class="section-title" style="margin-top:4px"><a class="more" href="#/devices">رجوع للأجهزة</a></div>' +
      '<div class="card">' +
        '<div class="card-h"><h2 class="mono" style="font-size:17px">' + esc(d.imei) + '</h2></div>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px">' + badge(d.status) + daysBadge(d) +
          (S.isRisk(d) ? '<span class="badge b-risk">خطر</span>' : '') + '</div>' +
        '<dl class="kv">' +
          '<dt>الموديل</dt><dd>' + esc(d.model || '—') + '</dd>' +
          '<dt>الشحنة</dt><dd>' + esc((S.shipment(d.shipmentId) || {}).name || '—') + '</dd>' +
          '<dt>سعر الشراء</dt><dd>' + fmtMoney(d.price) + '</dd>' +
          '<dt>دخل السجل</dt><dd>' + fmtDate(d.addedAt) + '</dd>' +
          '<dt>أول تشغيل</dt><dd>' + (d.activatedAt ? fmtDate(d.activatedAt) : 'مش محدد (بنحسب من الإضافة)') + '</dd>' +
          '<dt>آخر موعد</dt><dd>' + fmtDate(dl) + (left !== null && d.status !== 'registered' ? ' <span class="muted">(' + (left >= 0 ? 'فاضل ' + left + ' يوم' : 'فات ' + Math.abs(left) + ' يوم') + ')</span>' : '') + '</dd>' +
          '<dt>الرسوم</dt><dd>' + fmtMoney(d.fees) + (d.fees ? '<span class="indic">إرشادي</span>' : '') + '</dd>' +
          '<dt>اتسجل في</dt><dd>' + (d.registeredAt ? fmtDate(d.registeredAt) : '—') + '</dd>' +
          '<dt>سجّله</dt><dd>' + esc(d.registeredBy || '—') + '</dd>' +
        '</dl>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>تحديث الحالة</h3></div>' +
        '<div class="statuspick">' +
          ['registered', 'due', 'blocked', 'unknown'].map(function (s) {
            return '<button data-st="' + s + '" class="' + (d.status === s ? 'on' : '') + '">' + S.LABELS[s] + '</button>';
          }).join('') +
        '</div>' +
        '<details class="adv"><summary>تفاصيل إضافية (الرسوم والمهلة)</summary>' +
        '<div class="grid2" style="margin-top:12px">' +
          '<div class="field"><span>الرسوم المستحقة (ج) <span class="indic">إرشادي</span></span><input id="fees" type="number" inputmode="numeric" value="' + (d.fees || '') + '" placeholder="5350"></div>' +
          '<div class="field"><span>مهلة التسجيل</span><select id="dd"><option value="90"' + ((d.deadlineDays || 90) == 90 ? ' selected' : '') + '>٩٠ يوم</option><option value="120"' + (d.deadlineDays == 120 ? ' selected' : '') + '>١٢٠ يوم</option></select></div>' +
        '</div>' +
        '<div class="field"><span>تاريخ أول تشغيل</span><input id="act" type="date" value="' + (d.activatedAt ? d.activatedAt.slice(0, 10) : '') + '"></div>' +
        '<div class="field"><span>ملاحظة</span><input id="note" type="text" value="' + esc(d.note || '') + '" placeholder="مثال: العميل هييجي يسجل الأسبوع الجاي"></div>' +
        '</details>' +
        '<div class="btn-row"><button class="btn" id="saveDev">حفظ</button><button class="btn ghost danger" id="del">حذف من السجل</button></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>سجل التعديلات</h3><span class="muted" style="font-size:12px;margin-inline-start:auto">' + (d.events || []).length + ' حركة</span></div>' +
        ((d.events || []).length ? '<ul class="tl">' + (d.events || []).slice().reverse().map(function (e) {
          var t = { created: 'دخل السجل', status: 'تغيير حالة', fees: 'تعديل الرسوم', deadline: 'تعديل المهلة', activated: 'تاريخ أول تشغيل', note: 'ملاحظة' }[e.type] || e.type;
          var det = '';
          if (e.type === 'status') det = S.LABELS[e.from] + ' ← ' + S.LABELS[e.to];
          else if (e.type === 'fees') det = (e.from ? fmtMoney(e.from) : 'فاضي') + ' ← ' + (e.to ? fmtMoney(e.to) : 'فاضي');
          else if (e.type === 'deadline') det = (e.from || 90) + ' يوم ← ' + (e.to || 90) + ' يوم';
          else if (e.type === 'activated') det = (e.from ? fmtDate(e.from) : 'مش محدد') + ' ← ' + (e.to ? fmtDate(e.to) : 'مش محدد');
          else if (e.type === 'note') det = esc(e.to || '');
          else det = esc(e.note || '');
          return '<li class="e-' + e.type + '"><div class="w">' + t + (det ? ' — ' + det : '') + '</div>' +
            '<div class="m">' + fmtDate(e.at) + ' · ' + esc(e.by) + ' · ' + esc(e.device) + ' · #' + esc(e.tag) + '</div></li>';
        }).join('') + '</ul>' : '<div class="muted" style="font-size:13px">مفيش حركات مسجلة.</div>') +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>صفحة إثبات بـ QR</h3></div>' +
        '<div class="qrbox">' + qrSvg(link, 4) + '</div>' +
        '<div class="qrlink">' + esc(link) + '</div>' +
        '<div class="btn-row" style="margin-top:12px">' +
          '<a class="btn ghost sm" href="' + esc(link) + '" target="_blank" rel="noopener">افتح الصفحة</a>' +
          '<button class="btn ghost sm" id="copy">انسخ الرابط</button>' +
          '<a class="btn ghost sm" href="#/print/label/' + d.id + '">اطبع ملصق</a>' +
        '</div>' +
        '<div class="note" style="margin-top:12px">الملصق بيحمل حالة الجهاز <b>وقت الطباعة</b>. لو الحالة اتغيرت، اطبع ملصق جديد.</div>' +
      '</div>' +
      '<p class="muted center" style="font-size:11.5px;margin-top:16px">' + esc(DISCLAIMER) + '</p>'
    );

    qsa('.statuspick button').forEach(function (b) {
      b.addEventListener('click', function () {
        qsa('.statuspick button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        S.update(id, { status: b.dataset.st, registeredBy: S.current().owner || S.current().shop });
        toast('اتحدثت الحالة: ' + S.LABELS[b.dataset.st]);
        viewDevice(id);
      });
    });
    on('#saveDev', 'click', function () {
      S.update(id, {
        fees: qs('#fees').value ? Number(qs('#fees').value) : null,
        deadlineDays: Number(qs('#dd').value),
        activatedAt: qs('#act').value ? new Date(qs('#act').value).toISOString() : null,
        note: qs('#note').value
      });
      toast('اتحفظ'); viewDevice(id);
    });
    on('#del', 'click', function () {
      if (!confirm('تحذف الجهاز من السجل؟')) return;
      S.remove(id); toast('اتحذف'); location.hash = '#/devices';
    });
    on('#copy', 'click', function () {
      navigator.clipboard.writeText(link).then(function () { toast('اتنسخ'); }).catch(function () { toast('انسخه يدوي من فوق', true); });
    });
  }

  /* ---------------- الشحنات ---------------- */
  function viewShipments() {
    var ships = S.shipments().map(function (s) {
      var devs = S.devicesOf(s.id), st = S.stats(devs);
      return { s: s, st: st, devs: devs };
    }).sort(function (a, b) { return new Date(b.s.createdAt) - new Date(a.s.createdAt); });
    shell('list',
      '<div class="section-title" style="margin-top:4px"><h2>الشحنات</h2><a class="more" href="#/add">+ شحنة</a></div>' +
      (ships.length ? ships.map(function (x) {
        return '<div class="card">' +
          '<div class="card-h"><h3>' + esc(x.s.name) + '</h3><span class="muted" style="font-size:12.5px">' + fmtDate(x.s.createdAt) + '</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
            '<span class="badge b-unk"><span class="dot"></span>' + x.st.total + ' جهاز</span>' +
            '<span class="badge b-reg"><span class="dot"></span>' + x.st.registered + ' مسجل</span>' +
            (x.st.risk ? '<span class="badge b-risk">' + x.st.risk + ' في الخطر</span>' : '') +
          '</div>' +
          '<div class="btn-row">' +
            '<a class="btn ghost sm" href="#/print/shipment/' + x.s.id + '">' + IC.print + ' شيت الشحنة PDF</a>' +
            '<a class="btn ghost sm" href="#/print/labels/' + x.s.id + '">' + IC.qr + ' ملصقات QR</a>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="card"><div class="empty">' + IC.box + '<b>مفيش شحنات لسه</b>ابدأ بإضافة أرقام شحنة.</div></div>')
    );
  }

  /* ---------------- الصفحة العامة (إثبات) ---------------- */
  function viewVerify(payload) {
    var ok = true, data = null;
    try {
      var parts = payload.split('.');
      var json = unb64url(parts[0]);
      data = JSON.parse(json);
      ok = checksum(json) === parts[1];
    } catch (e) { ok = false; }
    if (!data) {
      app.innerHTML = '<div class="verify"><div class="verify-card"><div class="verify-body"><div class="note danger">الرابط مش صالح.</div></div></div></div>';
      return;
    }
    var stMap = { registered: ['ok', 'مسجل'], due: ['due', 'رسوم مستحقة'], blocked: ['blk', 'موقوف على الشبكة'], unknown: ['unk', 'مش معروف'] };
    var st = stMap[data.st] || stMap.unknown;
    app.innerHTML =
      '<div class="verify">' +
        '<div class="verify-card">' +
          '<div class="verify-head"><div class="brand"><span class="mark" style="width:26px;height:26px;border-radius:7px;background:#fff;display:grid;place-items:center">' + IC.box + '</span><span>دفتر<small style="font-size:10.5px">إثبات حالة جهاز</small></span></div></div>' +
          '<div class="verify-body">' +
            '<div class="vstatus ' + st[0] + '">' + st[1] + '</div>' +
            '<dl class="kv">' +
              '<dt>المحل</dt><dd>' + esc(data.s) + '</dd>' +
              '<dt>IMEI</dt><dd class="mono">' + esc(S.maskImei(data.i)) + '</dd>' +
              '<dt>الموديل</dt><dd>' + esc(data.m || '—') + '</dd>' +
              '<dt>دخل السجل</dt><dd>' + esc(data.a || '—') + '</dd>' +
              '<dt>اتسجل</dt><dd>' + esc(data.r || '—') + '</dd>' +
              (data.st !== 'registered' && data.left !== null && data.left !== undefined
                ? '<dt>المهلة</dt><dd>' + (data.left >= 0 ? 'فاضل ' + data.left + ' يوم' : 'فات ' + Math.abs(data.left) + ' يوم') + '</dd>' : '') +
            '</dl>' +
            '<div class="divider"></div>' +
            (ok ? '<div class="note">الحالة دي متسجلة في دفتر المحل بتاريخ <b>' + esc(data.t) + '</b>، والرابط متطابق.</div>'
                : '<div class="note danger">الرابط ده اتعدل بعد ما اتولد — الحالة مش موثوقة.</div>') +
            '<div class="stamp"><div class="ic">' + IC.check + '</div><div class="tx"><b>صادر من سجل ' + esc(data.s) + '</b>' +
              'آخر تحديث: ' + esc(data.t) + ' · مرجع: ' + esc(checksum(JSON.stringify(data)).slice(0, 6).toUpperCase()) + '</div></div>' +
            '<p class="muted" style="font-size:11.5px;margin-top:12px">ده إثبات من التاجر لحالة الجهاز في سجله، مش شهادة من الجهاز القومي لتنظيم الاتصالات. الحالة الرسمية من تطبيق «تليفوني».</p>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- الطباعة ---------------- */
  function printBar(title, extra) {
    return '<div class="noprint" style="display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap">' +
      '<button class="btn" onclick="window.print()">' + IC.print + ' طباعة / حفظ PDF</button>' +
      '<a class="btn ghost" href="' + (extra || '#/') + '">رجوع</a>' +
      '<span class="muted" style="font-size:12.5px">' + esc(title) + '</span></div>';
  }
  function sheetHead(m, title, sub) {
    return '<div class="sheet-head"><div><h1>' + esc(title) + '</h1><div style="font-size:13px;color:#445">' + esc(sub) + '</div></div>' +
      '<div class="meta"><b>' + esc(m.shop) + '</b><br>' + (m.owner ? esc(m.owner) + '<br>' : '') + (m.phone ? esc(m.phone) + '<br>' : '') + fmtDate(new Date()) + '</div></div>';
  }
  function paginate(items, per) {
    var pages = []; for (var i = 0; i < items.length; i += per) pages.push(items.slice(i, i + per)); return pages.length ? pages : [[]];
  }
  function pageFoot(pageNo, total) {
    return '<div class="page-foot"><span>' + esc(DISCLAIMER) + '</span><span>صفحة ' + pageNo + ' من ' + total + '</span></div>';
  }
  function viewPrintShipment(id) {
    var m = S.current(), s = S.shipment(id);
    if (!s) { location.hash = '#/'; return; }
    var devs = S.devicesOf(id), st = S.stats(devs);
    var pages = paginate(devs, 22);
    app.innerHTML = '<main class="wrap">' + printBar('شيت الشحنة', '#/devices') +
      pages.map(function (rows, pi) {
        var start = pi * 22;
        return '<div class="print-page">' +
          sheetHead(m, 'شيت شحنة: ' + s.name, 'عدد الأجهزة: ' + st.total + ' — مسجل: ' + st.registered + ' — رسوم مستحقة: ' + st.due + ' — موقوف: ' + st.blocked + ' — خطر: ' + st.risk + ' — تاريخ الإصدار: ' + fmtDate(new Date())) +
          '<div class="sheet-scroll"><table class="sheet-tbl"><thead><tr><th>#</th><th>IMEI</th><th>الموديل</th><th>الحالة</th><th>دخل السجل</th><th>آخر موعد</th><th>الرسوم (إرشادي)</th></tr></thead><tbody>' +
          rows.map(function (d, i) {
            return '<tr><td>' + (start + i + 1) + '</td><td class="mono">' + esc(d.imei) + '</td><td>' + esc(d.model || '—') + '</td><td>' + S.LABELS[d.status] + '</td><td>' + fmtDate(d.addedAt) + '</td><td>' + fmtDate(S.deadlineDate(d)) + '</td><td>' + (d.fees ? fmtMoney(d.fees) : '—') + '</td></tr>';
          }).join('') +
          '</tbody></table></div>' + pageFoot(pi + 1, pages.length) + '</div>';
      }).join('');
  }
  function labelHtml(d, m) {
    var link = verifyLink(d, m);
    return '<div class="label"><div class="qr">' + qrSvg(link, 2) + '</div>' +
      '<div class="t"><b>' + esc(m.shop) + '</b><span>' + esc(d.model || 'موبايل') + '</span><span class="im">' + esc(d.imei) + '</span>' +
      '<span>' + S.LABELS[d.status] + (S.daysLeft(d) !== null && d.status !== 'registered' ? ' · ' + (S.daysLeft(d) >= 0 ? S.daysLeft(d) + ' يوم' : 'فات') : '') + '</span></div></div>';
  }
  function viewPrintLabels(id) {
    var m = S.current(), s = S.shipment(id);
    if (!s) { location.hash = '#/'; return; }
    var devs = S.devicesOf(id);
    var pages = paginate(devs, 18);
    app.innerHTML = '<main class="wrap">' + printBar('ملصقات QR — ' + s.name, '#/devices') +
      pages.map(function (rows, pi) {
        return '<div class="print-page">' + sheetHead(m, 'ملصقات: ' + s.name, devs.length + ' ملصق — تاريخ الإصدار ' + fmtDate(new Date())) +
          '<div class="labels">' + rows.map(function (d) { return labelHtml(d, m); }).join('') + '</div>' +
          pageFoot(pi + 1, pages.length) + '</div>';
      }).join('');
  }
  function viewPrintLabel(devId) {
    var m = S.current(), d = S.get(devId);
    if (!d) { location.hash = '#/'; return; }
    app.innerHTML = '<main class="wrap">' + printBar('ملصق جهاز', '#/device/' + devId) +
      '<div class="print-page" style="max-width:260px">' + '<div class="labels" style="grid-template-columns:1fr">' + labelHtml(d, m) + '</div>' +
      '<div class="foot-note">' + esc(DISCLAIMER) + '</div></div></main>';
  }
  function viewPrintWeek() {
    var m = S.current(), all = S.devices(), st = S.stats(all);
    var week = Date.now() - 7 * DAY;
    var added = all.filter(function (d) { return new Date(d.addedAt).getTime() >= week; });
    var reg = all.filter(function (d) { return d.registeredAt && new Date(d.registeredAt).getTime() >= week; });
    var risk = all.filter(S.isRisk).sort(function (a, b) { return (S.daysLeft(a) || 0) - (S.daysLeft(b) || 0); });
    app.innerHTML = '<main class="wrap">' + printBar('تقرير الأسبوع', '#/') +
      '<div class="print-page">' +
        sheetHead(m, 'تقرير الأسبوع', 'من ' + fmtDate(new Date(week)) + ' إلى ' + fmtDate(new Date())) +
        '<table class="sheet-tbl"><tbody>' +
          '<tr><th>إجمالي الأجهزة في السجل</th><td>' + st.total + '</td></tr>' +
          '<tr><th>دخل السجل هذا الأسبوع</th><td>' + added.length + '</td></tr>' +
          '<tr><th>اتسجل هذا الأسبوع</th><td>' + reg.length + '</td></tr>' +
          '<tr><th>رسوم مستحقة (كل السجل)</th><td>' + st.due + '</td></tr>' +
          '<tr><th>موقوف</th><td>' + st.blocked + '</td></tr>' +
          '<tr><th>في خطر الإيقاف خلال ٧ أيام</th><td>' + st.risk + '</td></tr>' +
        '</tbody></table>' +
        '<h3 style="margin:16px 0 8px;font-size:14px">الأجهزة في خطر الإيقاف (' + risk.length + ')</h3>' +
        (risk.length ? '<table class="sheet-tbl"><thead><tr><th>IMEI</th><th>الموديل</th><th>الحالة</th><th>آخر موعد</th></tr></thead><tbody>' +
          risk.map(function (d) { return '<tr><td class="mono">' + esc(d.imei) + '</td><td>' + esc(d.model || '—') + '</td><td>' + S.LABELS[d.status] + '</td><td>' + fmtDate(S.deadlineDate(d)) + '</td></tr>'; }).join('') +
          '</tbody></table>' : '<p class="muted">مفيش أجهزة في الخطر.</p>') +
        '<div class="foot-note">' + esc(DISCLAIMER) + '</div>' +
      '</div></main>';
  }

  /* ---------------- الإعدادات ---------------- */
  function viewSettings() {
    var m = S.current(), all = S.devices();
    if (MODE === 'demo') {
      shell('gear',
        '<div class="section-title" style="margin-top:4px"><h2>نسخة تجريبية</h2></div>' +
        '<div class="card"><p style="font-size:14px">النسخة دي للعرض بس: بتبدأ ببيانات محل جاهز عشان تشوف الشكل، وأي إضافة أو تعديل <b>مش بيتحفظ</b> وبيتمسح أول ما تقفل الصفحة.</p>' +
        '<p class="muted" style="font-size:13px">عشان تشتغل بجد على أجهزتك — سجل حسابك وابدأ من نسختك.</p>' +
        '<a class="btn block" href="' + REAL_URL + '">افتح نسختي وابدأ</a></div>' +
        '<div class="card"><div class="card-h"><h3>عن دفتر</h3></div>' +
        '<p style="font-size:13.5px">دفتر بيسجل كل جهاز عند التاجر: مسجل ولا لأ، فاضل كام يوم من مهلة التسجيل، الرسوم، ومين سجّل وامتى — مع شيت شحنة وملصقات QR وصفحة إثبات لكل جهاز.</p>' +
        '<div class="note warn">' + esc(DISCLAIMER) + '</div></div>' +
        '<p class="muted center" style="font-size:11.5px">' + esc(DISCLAIMER) + '</p>'
      );
      return;
    }
    shell('gear',
      '<div class="section-title" style="margin-top:4px"><h2>الإعدادات</h2></div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>' + esc(m.shop) + '</h3></div>' +
        '<dl class="kv"><dt>التاجر</dt><dd>' + esc(m.owner || '—') + '</dd><dt>الموبايل</dt><dd class="mono">' + esc(m.phone || '—') + '</dd>' +
        '<dt>عدد الأجهزة</dt><dd>' + all.length + '</dd><dt>الحساب اتعمل</dt><dd>' + fmtDate(m.createdAt) + '</dd></dl>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>نسخة احتياطية</h3></div>' +
        '<p class="muted" style="font-size:13px">البيانات محفوظة على المتصفح ده. نزّل نسخة كل فترة، أو انقلها لجهاز تاني.</p>' +
        '<div class="btn-row">' +
          '<button class="btn ghost" id="exp">' + IC.down + ' نزّل نسخة (JSON)</button>' +
          '<button class="btn ghost" id="impBtn">استيراد نسخة</button>' +
          '<input type="file" id="imp" accept="application/json" class="hidden">' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>المزامنة على الموبايل واللابتوب</h3></div>' +
        cloudBlock() +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h3>عن دفتر</h3></div>' +
        '<p style="font-size:13.5px">دفتر بيسجل كل جهاز عند التاجر: مسجل ولا لأ، فاضل كام يوم من مهلة التسجيل، الرسوم، ومين سجّل وامتى — وبيطلع شيت شحنة وملصقات QR وصفحة إثبات لكل جهاز.</p>' +
        '<div class="note warn">' + esc(DISCLAIMER) + '</div>' +
        '<div class="note danger" style="margin-top:8px"><b>دفتر مش بيسجل مكانك على «تليفوني»، ومش بيفك حظر، ومش بيعدل أي بيانات حكومية.</b> هو سجل التاجر: بيحصي ويفكّرك ويطلع لك ورقة. التسجيل والسداد بيتموا منك على تطبيق «تليفوني».</div>' +
        '<p class="muted" style="font-size:12.5px;margin-top:10px">الاستعلام الرسمي والسداد على تطبيق وموقع «تليفوني» بتاع الجهاز القومي لتنظيم الاتصالات: telephony.gov.eg</p>' +
      '</div>' +
      '<div class="card">' +
        '<div class="btn-row"><button class="btn ghost" id="out">خروج</button><button class="btn ghost danger" id="wipe">مسح كل البيانات من الجهاز</button></div>' +
      '</div>'
    );
    on('#exp', 'click', function () {
      var blob = new Blob([S.exportJSON()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'daftar-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      toast('النسخة اتنزلت');
    });
    on('#impBtn', 'click', function () { qs('#imp').click(); });
    on('#imp', 'change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { var n = S.importJSON(r.result); toast('اتضاف ' + n + ' جهاز من النسخة'); }
        catch (err) { toast(err.message, true); }
      };
      r.readAsText(f);
    });
    bindCloud();
    on('#out', 'click', function () { S.logout(); location.hash = '#/login'; });
    on('#wipe', 'click', function () {
      if (!confirm('هتمسح كل حسابات وأجهزة دفتر من المتصفح ده. متأكد؟')) return;
      S.wipe(); location.hash = '#/login';
    });
  }

  /* ---------------- كود التفعيل ---------------- */
  var codesCache = null;
  function sha256(txt) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve(null);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function checkCode(code) {
    if (!code) return Promise.resolve(false);
    var load = codesCache ? Promise.resolve(codesCache) : fetch('codes.json').then(function (r) { return r.json(); }).then(function (j) { codesCache = j; return j; });
    return load.then(function (j) {
      return sha256(code).then(function (h) {
        if (!h) return false;
        return (j.codes || []).indexOf(h) > -1;
      });
    }).catch(function () { return false; });
  }

  /* ---------------- المزامنة ---------------- */
  function cloudBlock() {
    var C = D.cloud;
    if (!C) return '<div class="note warn">ملف المزامنة مش محمّل.</div>';
    if (!C.ready()) {
      return '<p style="font-size:13.5px">عشان تفتح نفس الدفتر من الموبايل واللابتوب: اعمل مشروع مجاني على supabase.com، شغّل ملف <code>supabase.sql</code> في SQL Editor، وبعدين الصق هنا رابط المشروع والمفتاح العام (anon).</p>' +
        '<div class="field"><span>Project URL</span><input id="sbUrl" placeholder="https://xxxx.supabase.co" dir="ltr"></div>' +
        '<div class="field"><span>anon public key</span><input id="sbKey" placeholder="eyJhbGciOi..." dir="ltr"><span class="hint">المفتاح ده عام ومصمم للمتصفح. مفتاح service_role عمره ما يتحط هنا.</span></div>' +
        '<button class="btn" id="sbSave">تشغيل المزامنة</button>';
    }
    var s = C.session();
    if (!s) {
      return '<div class="note">المشروع متظبط. سجّل دخول بحسابك عشان تتزامن.</div>' +
        '<div class="field" style="margin-top:10px"><span>الإيميل</span><input id="sbEmail" type="email" dir="ltr" placeholder="you@mail.com"></div>' +
        '<div class="field"><span>كلمة السر</span><input id="sbPass" type="password" dir="ltr" placeholder="٦ حروف على الأقل"></div>' +
        '<div class="btn-row"><button class="btn" id="sbLogin">دخول</button><button class="btn ghost" id="sbSignup">إنشاء حساب</button>' +
        '<button class="btn ghost danger" id="sbOff">إيقاف</button></div>';
    }
    var pull = Number(localStorage.getItem('daftar.cloud.lastPull') || 0);
    return '<div class="note"><b>متصل</b> — ' + esc(s.email) + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin-top:8px">آخر مزامنة: ' + (pull ? fmtDate(new Date(pull)) + ' ' + new Date(pull).toTimeString().slice(0, 5) : 'لسه') + '</p>' +
      '<div class="btn-row"><button class="btn ghost sm" id="sbNow">مزامنة دلوقتي</button><button class="btn ghost sm" id="sbOut">خروج</button></div>';
  }
  function bindCloud() {
    var C = D.cloud; if (!C) return;
    on('#sbSave', 'click', function () {
      try { C.setCfg(qs('#sbUrl').value, qs('#sbKey').value); } catch (e) { return toast(e.message, true); }
      C.test().then(function () { toast('المزامنة اتظبطت'); viewSettings(); })
        .catch(function (e) { C.clearCfg(); toast('مش قادر أوصل للمشروع: ' + e.message, true); });
    });
    var creds = function () { return { e: qs('#sbEmail').value.trim(), p: qs('#sbPass').value }; };
    on('#sbLogin', 'click', function () {
      var c = creds();
      C.login(c.e, c.p).then(function () { toast('اتصلت'); return C.pull(); })
        .then(function (row) { if (row && row.data) S.applyCloud(row.data); viewSettings(); })
        .catch(function (e) { toast(e.message, true); });
    });
    on('#sbSignup', 'click', function () {
      var c = creds();
      C.signup(c.e, c.p).then(function () { toast('اتعمل الحساب'); return C.push(S.snapshot()); })
        .then(function () { viewSettings(); })
        .catch(function (e) { toast(e.message, true); });
    });
    on('#sbOff', 'click', function () { C.clearCfg(); viewSettings(); });
    on('#sbOut', 'click', function () { C.logout(); viewSettings(); });
    on('#sbNow', 'click', function () {
      C.pull().then(function (row) {
        if (row && row.data) { S.applyCloud(row.data); toast('اتزامنت من السحابة'); }
        else return C.push(S.snapshot()).then(function () { toast('اترفعت للسحابة'); });
        viewSettings();
      }).catch(function (e) { toast(e.message, true); });
    });
  }

  function bootSync() {
    var C = D.cloud;
    if (!C || !C.on()) return Promise.resolve();
    return C.pull().then(function (row) {
      if (row && row.data) S.applyCloud(row.data);
      else return C.push(S.snapshot());
    }).catch(function () {});
  }

  /* ---------------- الراوتر ---------------- */
  function route() {
    var h = location.hash.replace(/^#/, '') || '/';
    var m = S.current();
    if (h.indexOf('/v/') === 0) return viewVerify(h.slice(3));
    if (!m && MODE === 'demo') return viewDashboard();
    if (!m) return viewLogin();
    var q = '';
    var qi = h.indexOf('?');
    if (qi > -1) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    if (q) {
      var params = new URLSearchParams(q);
      if (params.get('f')) filt.f = params.get('f');
    }
    var parts = h.split('/').filter(Boolean);
    switch (parts[0]) {
      case undefined: return viewDashboard();
      case 'login': return viewLogin();
      case 'devices': return viewDevices();
      case 'start': return viewStart();
      case 'add': return viewAdd();
      case 'shipments': return viewShipments();
      case 'settings': return viewSettings();
      case 'device': return viewDevice(parts[1]);
      case 'print':
        if (parts[1] === 'shipment') return viewPrintShipment(parts[2]);
        if (parts[1] === 'labels') return viewPrintLabels(parts[2]);
        if (parts[1] === 'label') return viewPrintLabel(parts[2]);
        if (parts[1] === 'week') return viewPrintWeek();
        return viewDashboard();
      default: return viewDashboard();
    }
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  D.onDemoWrite = function () { toast('دي نسخة تجريبية — مفيش حاجة بتتحفظ. سجّل حسابك عشان تشتغل بجد.', true); };
  window.addEventListener('hashchange', route);
  S.ready().then(function () { return bootSync(); }).then(function () {
    if (location.hash === '#/login' && S.current()) location.hash = '#/';
    route();
  });
})();
