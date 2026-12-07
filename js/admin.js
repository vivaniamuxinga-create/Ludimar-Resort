/* LUDIMAR RESORT — admin.js: área administrativa (JavaScript puro, sem bibliotecas, offline).
   Os dados ficam no localStorage do navegador. A autenticação é feita no próprio navegador:
   serve para organizar perfis e permissões, mas NÃO é segurança real (ver README). */
(function () {
  'use strict';
  var LR = window.LR, h = LR.h, db = LR.db;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var page = document.body.getAttribute('data-page');
  var PAGES_GERENTE = ['alojamentos', 'funcionarios', 'relatorios'];

  /* ---------- Palavra-passe (SHA-256 quando disponível) ---------- */
  function hash(txt) {
    var salt = 'ludimar:' + txt;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    }
    var n = 5381; for (var i = 0; i < salt.length; i++) n = ((n << 5) + n + salt.charCodeAt(i)) | 0;
    return Promise.resolve('d' + (n >>> 0).toString(16));
  }

  /* ---------- Página de entrada ---------- */
  if (page === 'login') {
    var users = db.get('funcionarios'), fl = $('#form-login'), fs = $('#form-setup');
    var stL = $('.form-status', fl), stS = $('.form-status', fs);
    if (!users.length) { fl.hidden = true; $('#login-intro').textContent = 'Primeiro acesso: crie a conta do gerente.'; }
    else { fs.hidden = true; }
    fs.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!fs.checkValidity()) { fs.reportValidity(); return; }
      if (fs.elements.pw.value.length < 6) { LR.status(stS, 'A palavra-passe precisa de pelo menos 6 caracteres.', false); return; }
      hash(fs.elements.pw.value).then(function (hp) {
        db.set('funcionarios', [{ id: LR.uid(), nome: fs.elements.nome.value.trim(), utilizador: fs.elements.utilizador.value.trim().toLowerCase(), hash: hp, perfil: 'Gerente', estado: 'Ativo' }]);
        LR.status(stS, 'Conta de gerente criada. Recarregue a página para entrar.', true);
        setTimeout(function () { location.reload(); }, 900);
      });
    });
    fl.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!fl.checkValidity()) { fl.reportValidity(); return; }
      var u = fl.elements.utilizador.value.trim().toLowerCase();
      hash(fl.elements.pw.value).then(function (hp) {
        var f = users.filter(function (x) { return x.utilizador === u && x.hash === hp; })[0];
        if (!f) { LR.status(stL, 'Utilizador ou palavra-passe incorretos.', false); return; }
        if (f.estado !== 'Ativo') { LR.status(stL, 'Esta conta está inativa. Fale com o gerente.', false); return; }
        sessionStorage.setItem('lr_session', JSON.stringify({ id: f.id, nome: f.nome, utilizador: f.utilizador, perfil: f.perfil }));
        LR.log('acesso', 'Início de sessão');
        location.href = 'dashboard.html';
      });
    });
    return;
  }

  /* ---------- Guarda de acesso ---------- */
  var S = LR.session();
  if (!S) { location.replace('index.html'); return; }
  var isG = S.perfil === 'Gerente';
  if (!isG && PAGES_GERENTE.indexOf(page) > -1) { location.replace('dashboard.html?acesso=negado'); return; }
  var side = $('.adm__side');
  if (side) {
    if (!isG) Array.prototype.forEach.call(side.querySelectorAll('a[data-gerente]'), function (a) { a.hidden = true; });
    var who = h('p', { class: 'adm__who' }, h('strong', { text: S.nome }), h('br'), S.perfil + ' · ');
    var out = h('button', { type: 'button', class: 'linkbtn', text: 'Terminar sessão' });
    out.addEventListener('click', function () { LR.log('acesso', 'Fim de sessão'); sessionStorage.removeItem('lr_session'); location.href = 'index.html'; });
    who.appendChild(out); side.insertBefore(who, side.querySelector('.back'));
  }
  if (/acesso=negado/.test(location.search)) { var m = $('#msg-acesso'); if (m) m.hidden = false; }

  /* ---------- Utilitários de tabela ---------- */
  function tag(txt) {
    var c = { Confirmada: 'ok', Pago: 'ok', Autorizado: 'ok', Ativo: 'ok', 'Disponível': 'ok', Livre: 'ok', Pendente: 'warn', Ocupado: 'warn', Cancelada: 'no', Falhado: 'no', Recusado: 'no', Inativo: 'no', 'Indisponível': 'no' }[txt];
    return h('span', { class: 'tag' + (c ? ' tag--' + c : ''), text: txt });
  }
  function renderTable(el, cols, rows, emptyMsg) {
    el.textContent = '';
    var tr = h('tr'); cols.forEach(function (c) { tr.appendChild(h('th', { scope: 'col', text: c.label })); });
    el.appendChild(h('thead', null, tr));
    var tb = h('tbody');
    if (!rows.length) tb.appendChild(h('tr', null, h('td', { class: 'empty', colspan: cols.length, text: emptyMsg || 'Ainda sem registos.' })));
    rows.forEach(function (r) {
      var row = h('tr');
      cols.forEach(function (c) {
        var v = c.render ? c.render(r) : r[c.key];
        row.appendChild(h('td', null, v == null || v === '' ? '—' : (v instanceof Node ? v : String(v))));
      });
      tb.appendChild(row);
    });
    el.appendChild(tb);
  }
  function btn(txt, fn, cls) { return h('button', { type: 'button', class: 'btn btn--small ' + (cls || 'btn--line'), text: txt, onclick: fn }); }
  function actions() { var d = h('div', { class: 'row-actions' }); Array.prototype.slice.call(arguments).forEach(function (b) { if (b) d.appendChild(b); }); return d; }

  /* ---------- Dados derivados ---------- */
  function resLabel(r) { return r.hospede + ' — ' + (r.alojamento || 'sem alojamento') + ' — ' + LR.fmtDate(r.entrada); }
  function resById(id) { return db.get('reservas').filter(function (r) { return r.id === id; })[0]; }
  function receitas(filterFn) {
    var pagos = db.get('pagamentos').filter(function (p) { return p.estado === 'Pago' && (!filterFn || filterFn(p)); });
    var reemb = db.get('reembolsos').filter(function (r) { return r.estado === 'Autorizado' && r.tipo === 'Reembolso' && (!filterFn || filterFn({ reserva: r.reserva, data: r.data })); });
    var s = pagos.reduce(function (a, p) { return a + (Number(p.valor) || 0); }, 0);
    return s - reemb.reduce(function (a, r) { return a + (Number(r.valor) || 0); }, 0);
  }
  function selectReservas(sel, keep) {
    var rs = db.get('reservas'); sel.textContent = '';
    if (!rs.length) { sel.appendChild(h('option', { value: '', text: 'Sem reservas registadas' })); return; }
    rs.forEach(function (r) { sel.appendChild(h('option', { value: r.id, text: resLabel(r) })); });
    if (keep) sel.value = keep;
  }
  function fillForm(form, rec) { Object.keys(rec).forEach(function (k) { if (form.elements[k] && form.elements[k].type !== 'file' && form.elements[k].type !== 'password') form.elements[k].value = rec[k]; }); form.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function collect(form) { var o = {}; Array.prototype.forEach.call(form.elements, function (e) { if (e.name && e.type !== 'file' && e.type !== 'password' && e.type !== 'submit' && e.type !== 'button') o[e.name] = e.value.trim(); }); return o; }
  function resetForm(form) { form.reset(); form.elements.id.value = ''; var c = $('[data-cancel]', form); if (c) c.hidden = true; }
  function wireCancel(form) { var c = $('[data-cancel]', form); if (c) c.addEventListener('click', function () { resetForm(form); LR.status($('.form-status', form), '', true); }); }
  function save(entity, rec) {
    var all = db.get(entity), i = -1; all.forEach(function (x, k) { if (x.id === rec.id) i = k; });
    if (i > -1) all[i] = Object.assign(all[i], rec); else { rec.id = LR.uid(); rec.criado = new Date().toISOString(); all.push(rec); }
    return db.set(entity, all) ? rec : null;
  }
  function remove(entity, id) { db.set(entity, db.get(entity).filter(function (x) { return x.id !== id; })); }

  /* ============ DASHBOARD ============ */
  if (page === 'dashboard') {
    var rs = db.get('reservas'), als = db.get('alojamentos'), hoje = LR.today();
    var conf = rs.filter(function (r) { return r.estado === 'Confirmada'; });
    var occ = conf.filter(function (r) { return r.entrada <= hoje && hoje < r.saida; }).length;
    var set = function (id, v) { var e = $('#' + id); if (e) e.textContent = v; };
    set('k-total', rs.length); set('k-conf', conf.length);
    set('k-pend', rs.filter(function (r) { return r.estado === 'Pendente'; }).length);
    set('k-canc', rs.filter(function (r) { return r.estado === 'Cancelada'; }).length);
    set('k-rec', isG ? LR.fmtKz(receitas()) : 'Só gerente');
    set('k-occ', als.length ? Math.round(occ / als.length * 100) + ' %' : '—');
    var por = {};
    rs.forEach(function (r) { var o = r.origem || 'Sem origem'; por[o] = por[o] || { n: 0, ids: {} }; por[o].n++; por[o].ids[r.id] = 1; });
    var rows = Object.keys(por).map(function (o) {
      return { canal: o, n: por[o].n, rec: receitas(function (p) { return por[o].ids[p.reserva]; }), peso: Math.round(por[o].n / rs.length * 100) + ' %' };
    });
    renderTable($('#tb-canais'), [{ label: 'Canal', key: 'canal' }, { label: 'Reservas', key: 'n' }, { label: 'Receitas', render: function (r) { return isG ? LR.fmtKz(r.rec) : 'Só gerente'; } }, { label: 'Peso no total', key: 'peso' }], rows, 'Ainda sem reservas. Registe reservas para ver o desempenho por canal.');
  }

  /* ============ RESERVAS ============ */
  if (page === 'reservas') {
    var f = $('#form-reservas'), st = $('.form-status', f), tb = $('#tb-reservas');
    function popAloj() {
      var s = f.elements.alojamento, als = db.get('alojamentos'); s.textContent = '';
      if (!als.length) { s.appendChild(h('option', { value: '', text: 'Registe primeiro um alojamento' })); return; }
      als.forEach(function (a) { s.appendChild(h('option', { value: a.nome, text: a.nome })); });
      var s2 = $('#fd-aloj'); if (s2) { s2.textContent = ''; als.forEach(function (a) { s2.appendChild(h('option', { value: a.nome, text: a.nome })); }); }
    }
    function drawRes() {
      var q = ($('#q1').value || '').toLowerCase(), fe = $('#f1').value, fo = $('#f2').value;
      var rows = db.get('reservas').filter(function (r) {
        return (!q || (r.hospede || '').toLowerCase().indexOf(q) > -1) && (fe === 'Todos' || r.estado === fe) && (fo === 'Todas' || r.origem === fo);
      }).sort(function (a, b) { return (b.entrada || '').localeCompare(a.entrada || ''); });
      renderTable(tb, [
        { label: 'Hóspede', render: function (r) { return r.hospede + (r.ref ? ' (' + r.ref + ')' : ''); } },
        { label: 'Alojamento', key: 'alojamento' },
        { label: 'Entrada', render: function (r) { return LR.fmtDate(r.entrada); } },
        { label: 'Saída', render: function (r) { return LR.fmtDate(r.saida); } },
        { label: 'Origem', key: 'origem' },
        { label: 'Estado', render: function (r) { return tag(r.estado); } },
        { label: 'Acções', render: function (r) {
          return actions(
            btn('Editar', function () { fillForm(f, r); $('[data-cancel]', f).hidden = false; }),
            r.estado === 'Pendente' ? btn('Confirmar', function () { setEstado(r, 'Confirmada'); }, 'btn--dark') : null,
            r.estado !== 'Cancelada' ? btn('Cancelar', function () { if (confirm('Cancelar esta reserva?')) { setEstado(r, 'Cancelada'); } }) : null,
            isG ? btn('Eliminar', function () { if (confirm('Eliminar definitivamente esta reserva?')) { remove('reservas', r.id); LR.log('reserva', 'Reserva eliminada: ' + resLabel(r)); drawAll(); } }) : null);
        } }], rows, 'Ainda sem reservas.');
    }
    function setEstado(r, e) { save('reservas', { id: r.id, estado: e }); LR.log('reserva', 'Reserva ' + e.toLowerCase() + ': ' + resLabel(r)); drawAll(); }
    function drawHist() {
      var l = db.get('atividades').filter(function (a) { return a.tipo === 'reserva'; }).slice(0, 50);
      renderTable($('#tb-hist'), [{ label: 'Data', render: function (a) { return new Date(a.data).toLocaleString('pt-PT'); } }, { label: 'Alteração', key: 'texto' }, { label: 'Responsável', key: 'user' }], l, 'Ainda sem histórico.');
    }
    function drawAll() { drawRes(); drawHist(); }
    popAloj(); wireCancel(f); drawAll();
    ['q1', 'f1', 'f2'].forEach(function (id) { $('#' + id).addEventListener('input', drawRes); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      var r = collect(f);
      if (!r.alojamento) { LR.status(st, 'Registe primeiro um alojamento (página Alojamentos).', false); return; }
      if (r.saida <= r.entrada) { LR.status(st, 'A saída tem de ser posterior à entrada.', false); return; }
      if (r.estado !== 'Cancelada') {
        var clash = db.get('reservas').filter(function (x) { return x.id !== r.id && x.alojamento === r.alojamento && x.estado !== 'Cancelada' && LR.overlap(r.entrada, r.saida, x.entrada, x.saida); })[0];
        if (clash) { LR.status(st, 'Indisponível: ' + r.alojamento + ' já está reservado de ' + LR.fmtDate(clash.entrada) + ' a ' + LR.fmtDate(clash.saida) + '.', false); return; }
      }
      var novo = !r.id; if (novo) delete r.id;
      if (!save('reservas', r)) { LR.status(st, 'Não foi possível guardar (armazenamento do navegador cheio?).', false); return; }
      LR.log('reserva', (novo ? 'Reserva criada: ' : 'Reserva editada: ') + r.hospede + ' — ' + r.alojamento); resetForm(f); LR.status(st, 'Reserva guardada.', true); drawAll();
    });
    /* Disponibilidade */
    $('#form-disp').addEventListener('submit', function (e) {
      e.preventDefault(); var d = e.target, a = d.elements.de.value, b = d.elements.ate.value, o = $('#res-disp');
      if (!a || !b || b <= a) { o.textContent = 'Indique um intervalo válido (saída posterior à entrada).'; return; }
      var als = db.get('alojamentos'), rs2 = db.get('reservas'); o.textContent = '';
      if (!als.length) { o.textContent = 'Ainda não há alojamentos registados.'; return; }
      var rows = als.map(function (al) {
        var oc = rs2.filter(function (x) { return x.alojamento === al.nome && x.estado !== 'Cancelada' && LR.overlap(a, b, x.entrada, x.saida); });
        return { nome: al.nome, estado: al.estado === 'Indisponível' ? 'Indisponível' : (oc.length ? 'Ocupado' : 'Livre') };
      });
      var t = h('table'); renderTable(t, [{ label: 'Alojamento', key: 'nome' }, { label: 'No período', render: function (r) { return tag(r.estado); } }], rows); o.appendChild(t);
    });
  }

  /* ============ ALOJAMENTOS (gerente) ============ */
  if (page === 'alojamentos') {
    var fa = $('#form-alojamentos'), sa = $('.form-status', fa), foto = '';
    function drawAl() {
      var hoje2 = LR.today(), rs3 = db.get('reservas');
      renderTable($('#tb-alojamentos'), [
        { label: 'Foto', render: function (a) { return a.foto ? h('img', { src: a.foto, alt: 'Fotografia de ' + a.nome, width: 64, height: 48, class: 'thumb' }) : '—'; } },
        { label: 'Nome', key: 'nome' }, { label: 'Características', key: 'caracteristicas' },
        { label: 'Preço / noite', render: function (a) { return LR.fmtKz(a.preco); } },
        { label: 'Estado', render: function (a) { return tag(a.estado); } },
        { label: 'Hoje', render: function (a) { var oc = rs3.some(function (x) { return x.alojamento === a.nome && x.estado === 'Confirmada' && x.entrada <= hoje2 && hoje2 < x.saida; }); return tag(a.estado === 'Indisponível' ? 'Indisponível' : (oc ? 'Ocupado' : 'Livre')); } },
        { label: 'Acções', render: function (a) { return actions(btn('Editar', function () { fillForm(fa, a); foto = a.foto || ''; $('[data-cancel]', fa).hidden = false; }),
          btn('Eliminar', function () { if (confirm('Eliminar este alojamento?')) { remove('alojamentos', a.id); LR.log('alojamento', 'Alojamento eliminado: ' + a.nome); drawAl(); } })); } }
      ], db.get('alojamentos'), 'Ainda sem alojamentos. Registe o primeiro no formulário acima.');
    }
    drawAl(); wireCancel(fa);
    fa.elements.fotoficheiro.addEventListener('change', function (e) {
      var file = e.target.files[0]; if (!file) return;
      var img = new Image(), rd = new FileReader();
      rd.onload = function () { img.onload = function () {
        var k = Math.min(1, 480 / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); foto = c.toDataURL('image/jpeg', 0.72); LR.status(sa, 'Fotografia pronta a guardar.', true);
      }; img.src = rd.result; };
      rd.readAsDataURL(file);
    });
    fa.addEventListener('submit', function (e) {
      e.preventDefault(); if (!fa.checkValidity()) { fa.reportValidity(); return; }
      var r = collect(fa), novo = !r.id; if (novo) delete r.id; r.preco = Number(r.preco); if (foto) r.foto = foto;
      if (db.get('alojamentos').some(function (x) { return x.id !== r.id && x.nome.toLowerCase() === r.nome.toLowerCase(); })) { LR.status(sa, 'Já existe um alojamento com esse nome.', false); return; }
      if (!save('alojamentos', r)) { LR.status(sa, 'Armazenamento cheio: use uma fotografia mais pequena.', false); return; }
      LR.log('alojamento', (novo ? 'Alojamento criado: ' : 'Alojamento editado: ') + r.nome); foto = ''; resetForm(fa); LR.status(sa, 'Alojamento guardado.', true); drawAl();
    });
  }

  /* ============ PAGAMENTOS ============ */
  if (page === 'pagamentos') {
    var fp = $('#form-pagamentos'), sp = $('.form-status', fp);
    function drawPg() {
      var ps = db.get('pagamentos').slice().sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
      renderTable($('#tb-pagamentos'), [
        { label: 'Data', render: function (p) { return LR.fmtDate(p.data); } },
        { label: 'Reserva', render: function (p) { var r = resById(p.reserva); return r ? resLabel(r) : 'Reserva removida'; } },
        { label: 'Método', key: 'metodo' }, { label: 'Valor', render: function (p) { return LR.fmtKz(p.valor); } },
        { label: 'Estado', render: function (p) { return tag(p.estado); } },
        { label: 'Acções', render: function (p) { return actions(btn('Editar', function () { fillForm(fp, p); $('[data-cancel]', fp).hidden = false; }),
          isG ? btn('Eliminar', function () { if (confirm('Eliminar este registo de pagamento?')) { remove('pagamentos', p.id); LR.log('pagamento', 'Pagamento eliminado'); drawPg(); } }) : null); } }
      ], ps, 'Ainda sem pagamentos registados.');
      var tot = db.get('pagamentos').filter(function (p) { return p.estado === 'Pago'; }).reduce(function (a, p) { return a + Number(p.valor || 0); }, 0);
      $('#tot-pago').textContent = isG ? LR.fmtKz(tot) : 'Só gerente';
    }
    selectReservas(fp.elements.reserva); drawPg(); wireCancel(fp); fp.elements.data.value = LR.today();
    fp.addEventListener('submit', function (e) {
      e.preventDefault(); if (!fp.checkValidity()) { fp.reportValidity(); return; }
      var r = collect(fp); if (!r.reserva) { LR.status(sp, 'Registe primeiro uma reserva.', false); return; }
      var novo = !r.id; if (novo) delete r.id; r.valor = Number(r.valor);
      save('pagamentos', r); LR.log('pagamento', (novo ? 'Pagamento registado: ' : 'Pagamento editado: ') + r.metodo + ' ' + LR.fmtKz(r.valor) + ' (' + r.estado + ')');
      resetForm(fp); fp.elements.data.value = LR.today(); LR.status(sp, 'Pagamento guardado.', true); drawPg();
    });
  }

  /* ============ FUNCIONÁRIOS (gerente) ============ */
  if (page === 'funcionarios') {
    var ff = $('#form-funcionarios'), sf = $('.form-status', ff);
    function drawFn() {
      renderTable($('#tb-funcionarios'), [{ label: 'Nome', key: 'nome' }, { label: 'Utilizador', key: 'utilizador' }, { label: 'Perfil', key: 'perfil' },
        { label: 'Estado', render: function (u) { return tag(u.estado); } },
        { label: 'Acções', render: function (u) { var eu = u.id === S.id; return actions(btn('Editar', function () { fillForm(ff, u); ff.elements.pw.required = false; $('[data-cancel]', ff).hidden = false; }),
          eu ? null : btn('Eliminar', function () { if (confirm('Eliminar esta conta?')) { remove('funcionarios', u.id); LR.log('funcionario', 'Conta eliminada: ' + u.nome); drawFn(); } })); } }],
        db.get('funcionarios'), 'Sem contas.');
      renderTable($('#tb-atividades'), [{ label: 'Data', render: function (a) { return new Date(a.data).toLocaleString('pt-PT'); } }, { label: 'Funcionário', key: 'user' }, { label: 'Actividade', key: 'texto' }], db.get('atividades').slice(0, 100), 'Ainda sem actividade.');
    }
    drawFn(); wireCancel(ff);
    ff.addEventListener('submit', function (e) {
      e.preventDefault(); if (!ff.checkValidity()) { ff.reportValidity(); return; }
      var r = collect(ff), pw = ff.elements.pw.value, novo = !r.id; if (novo) delete r.id; r.utilizador = r.utilizador.toLowerCase();
      var us = db.get('funcionarios');
      if (us.some(function (x) { return x.id !== r.id && x.utilizador === r.utilizador; })) { LR.status(sf, 'Esse utilizador já existe.', false); return; }
      if (novo && pw.length < 6) { LR.status(sf, 'A palavra-passe precisa de pelo menos 6 caracteres.', false); return; }
      if (r.id === S.id && (r.perfil !== 'Gerente' || r.estado !== 'Ativo')) { LR.status(sf, 'Não pode retirar o seu próprio acesso de gerente.', false); return; }
      (pw ? hash(pw) : Promise.resolve(null)).then(function (hp) {
        if (hp) r.hash = hp; save('funcionarios', r); LR.log('funcionario', (novo ? 'Conta criada: ' : 'Conta editada: ') + r.nome + ' (' + r.perfil + ')');
        resetForm(ff); ff.elements.pw.required = true; LR.status(sf, 'Conta guardada.', true); drawFn();
      });
    });
  }

  /* ============ CANCELAMENTOS E REEMBOLSOS ============ */
  if (page === 'reembolsos') {
    var fr = $('#form-reembolsos'), sr = $('.form-status', fr);
    function decide(p, est) {
      if (!isG) { alert('Só o gerente pode autorizar ou recusar reembolsos.'); return; }
      save('reembolsos', { id: p.id, estado: est, decididoPor: S.nome, decididoEm: new Date().toISOString() });
      LR.log('reembolso', 'Pedido ' + est.toLowerCase() + ': ' + p.tipo + ' ' + LR.fmtKz(p.valor)); drawRb();
    }
    function drawRb() {
      var f1 = $('#t1').value, f2 = $('#t2').value;
      var ps = db.get('reembolsos').filter(function (p) { return (f1 === 'Todos' || p.tipo === f1) && (f2 === 'Todos' || p.estado === f2); }).sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
      renderTable($('#tb-reembolsos'), [
        { label: 'Reserva', render: function (p) { var r = resById(p.reserva); return r ? resLabel(r) : 'Reserva removida'; } },
        { label: 'Tipo', key: 'tipo' }, { label: 'Motivo', key: 'motivo' }, { label: 'Valor', render: function (p) { return p.tipo === 'Reembolso' ? LR.fmtKz(p.valor) : '—'; } },
        { label: 'Pedido em', render: function (p) { return LR.fmtDate(p.data); } },
        { label: 'Estado', render: function (p) { return tag(p.estado); } }, { label: 'Decidido por', key: 'decididoPor' },
        { label: 'Acções', render: function (p) { return p.estado === 'Pendente' && p.tipo === 'Reembolso' ? (isG ? actions(btn('Autorizar', function () { decide(p, 'Autorizado'); }, 'btn--dark'), btn('Recusar', function () { decide(p, 'Recusado'); })) : 'Aguarda o gerente') : '—'; } }
      ], ps, 'Ainda sem pedidos.');
      var l = db.get('atividades').filter(function (a) { return a.tipo === 'reembolso'; }).slice(0, 50);
      renderTable($('#tb-hist'), [{ label: 'Data', render: function (a) { return new Date(a.data).toLocaleString('pt-PT'); } }, { label: 'Operação', key: 'texto' }, { label: 'Responsável', key: 'user' }], l, 'Ainda sem operações.');
    }
    selectReservas(fr.elements.reserva); drawRb(); fr.elements.data.value = LR.today();
    ['t1', 't2'].forEach(function (id) { $('#' + id).addEventListener('input', drawRb); });
    fr.addEventListener('submit', function (e) {
      e.preventDefault(); if (!fr.checkValidity()) { fr.reportValidity(); return; }
      var r = collect(fr); delete r.id; if (!r.reserva) { LR.status(sr, 'Registe primeiro uma reserva.', false); return; }
      r.valor = Number(r.valor || 0); r.estado = r.tipo === 'Cancelamento' ? 'Registado' : 'Pendente';
      if (r.tipo === 'Reembolso' && !(r.valor > 0)) { LR.status(sr, 'Indique o valor do reembolso.', false); return; }
      save('reembolsos', r);
      if (r.tipo === 'Cancelamento') { save('reservas', { id: r.reserva, estado: 'Cancelada' }); }
      LR.log('reembolso', 'Pedido de ' + r.tipo.toLowerCase() + ' registado' + (r.tipo === 'Reembolso' ? ' (' + LR.fmtKz(r.valor) + ')' : ''));
      fr.reset(); fr.elements.data.value = LR.today(); LR.status(sr, r.tipo === 'Reembolso' ? 'Pedido registado. Aguarda autorização do gerente.' : 'Cancelamento registado e reserva cancelada.', true); drawRb();
    });
  }

  /* ============ RELATÓRIOS (gerente) ============ */
  if (page === 'relatorios') {
    var cur = { head: [], rows: [], nome: 'relatorio' };
    var fr2 = $('#form-rel');
    function yr(d) { return String(d || '').slice(0, 4); }
    function build() {
      var tipo = fr2.elements.tipo.value, ano = fr2.elements.ano.value || String(new Date().getFullYear());
      var rs = db.get('reservas').filter(function (r) { return yr(r.entrada) === ano; }), ps = db.get('pagamentos').filter(function (p) { return yr(p.data) === ano; });
      var H, R;
      if (tipo === 'Reservas') { H = ['Hóspede', 'Alojamento', 'Entrada', 'Saída', 'Noites', 'Origem', 'Estado']; R = rs.map(function (r) { return [r.hospede, r.alojamento, LR.fmtDate(r.entrada), LR.fmtDate(r.saida), LR.nights(r.entrada, r.saida), r.origem, r.estado]; }); }
      if (tipo === 'Finanças') {
        H = ['Data', 'Reserva', 'Método', 'Valor (Kz)', 'Estado'];
        R = ps.map(function (p) { var r = resById(p.reserva); return [LR.fmtDate(p.data), r ? resLabel(r) : 'Reserva removida', p.metodo, Number(p.valor), p.estado]; });
        R.push(['', 'Receita líquida (pago − reembolsos autorizados)', '', receitas(function (p) { return yr(p.data) === ano; }), '']);
      }
      if (tipo === 'Anual') {
        H = ['Mês', 'Reservas', 'Confirmadas', 'Canceladas', 'Receitas (Kz)']; R = [];
        for (var m = 1; m <= 12; m++) {
          var key = ano + '-' + ('0' + m).slice(-2), rm = rs.filter(function (r) { return String(r.entrada).slice(0, 7) === key; });
          R.push([key, rm.length, rm.filter(function (r) { return r.estado === 'Confirmada'; }).length, rm.filter(function (r) { return r.estado === 'Cancelada'; }).length,
            ps.filter(function (p) { return p.estado === 'Pago' && String(p.data).slice(0, 7) === key; }).reduce(function (a, p) { return a + Number(p.valor || 0); }, 0)]);
        }
      }
      if (tipo === 'Estatísticas') {
        H = ['Grupo', 'Item', 'Reservas']; R = [];
        [['Origem', 'origem'], ['Alojamento', 'alojamento'], ['Estado', 'estado']].forEach(function (g) {
          var c = {}; rs.forEach(function (r) { var k = r[g[1]] || 'Sem dados'; c[k] = (c[k] || 0) + 1; });
          Object.keys(c).forEach(function (k) { R.push([g[0], k, c[k]]); });
        });
      }
      if (tipo === 'Indicadores de desempenho') {
        var conf = rs.filter(function (r) { return r.estado === 'Confirmada'; }), canc = rs.filter(function (r) { return r.estado === 'Cancelada'; });
        var noites = conf.reduce(function (a, r) { return a + LR.nights(r.entrada, r.saida); }, 0), rec = receitas(function (p) { return yr(p.data) === ano; });
        var pct = function (a, b) { return b ? (a / b * 100).toFixed(1) + ' %' : '—'; };
        H = ['Indicador', 'Valor']; R = [['Reservas no ano', rs.length], ['Taxa de confirmação', pct(conf.length, rs.length)], ['Taxa de cancelamento', pct(canc.length, rs.length)],
          ['Noites confirmadas', noites], ['Receita líquida (Kz)', rec], ['Receita média por reserva confirmada (Kz)', conf.length ? Math.round(rec / conf.length) : '—']];
      }
      cur = { head: H, rows: R, nome: ('ludimar-' + tipo + '-' + ano).toLowerCase().replace(/[^a-z0-9]+/g, '-') };
      renderTable($('#tb-rel'), H.map(function (x, i) { return { label: x, render: function (r) { return r[i]; } }; }), R, 'Sem dados para este relatório e ano.');
    }
    function csv(head, rows, nome) {
      var esc = function (v) { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var txt = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(esc).join(';'); }).join('\r\n');
      var a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: nome + '.csv' });
      document.body.appendChild(a); a.click(); a.remove();
    }
    fr2.elements.ano.value = new Date().getFullYear();
    fr2.addEventListener('submit', function (e) { e.preventDefault(); build(); });
    $('#exp-csv').addEventListener('click', function () { if (!cur.head.length) build(); csv(cur.head, cur.rows, cur.nome); LR.log('relatorio', 'Exportação: ' + cur.nome); });
    $('#exp-print').addEventListener('click', function () { window.print(); });
    $('#exp-news').addEventListener('click', function () { var n = db.get('newsletter'); csv(['Nome', 'E-mail', 'Data'], n.map(function (x) { return [x.nome, x.email, LR.fmtDate(x.data)]; }), 'ludimar-newsletter'); });
    $('#exp-msg').addEventListener('click', function () { var n = db.get('mensagens'); csv(['Data', 'Nome', 'E-mail', 'Mensagem'], n.map(function (x) { return [LR.fmtDate(x.data), x.nome, x.email, x.mensagem]; }), 'ludimar-mensagens'); });
    $('#cont-news').textContent = db.get('newsletter').length; $('#cont-msg').textContent = db.get('mensagens').length;
    build();
  }
})();
