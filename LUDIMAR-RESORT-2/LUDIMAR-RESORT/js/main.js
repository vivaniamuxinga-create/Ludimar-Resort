/* LUDIMAR RESORT — main.js: comportamento do site público. */
(function () {
  'use strict';
  var LR = window.LR, $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Menu móvel */
  var btn = $('#nav-btn'), nav = $('#nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  }

  /* Ano no rodapé */
  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });

  /* Lista de alojamentos registados na área administrativa (se existirem) */
  var sel = $('#alojamento');
  if (sel) {
    var als = LR.db.get('alojamentos').filter(function (a) { return a.estado !== 'Indisponível'; });
    if (als.length) {
      sel.textContent = '';
      als.forEach(function (a) { sel.appendChild(LR.h('option', { text: a.nome })); });
      sel.appendChild(LR.h('option', { text: 'Apenas evento ou refeição' }));
    }
  }

  /* Datas e número de noites */
  var ent = $('#entrada'), sai = $('#saida'), out = $('#noites');
  if (ent && sai) {
    ent.min = LR.today();
    var upd = function () {
      if (ent.value) sai.min = ent.value;
      var n = LR.nights(ent.value, sai.value);
      if (out) out.textContent = n > 0 ? n + (n === 1 ? ' noite' : ' noites') : '';
    };
    ent.addEventListener('change', upd); sai.addEventListener('change', upd);
  }

  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
  var val = function (f, n) { var e = f.elements[n]; return e ? e.value.trim() : ''; };

  /* Formulários */
  $$('form[data-form]').forEach(function (form) {
    var st = $('.form-status', form), kind = form.getAttribute('data-form');
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); LR.status(st, 'Verifique os campos assinalados.', false); return; }

      if (kind === 'reserva') {
        var e = val(form, 'entrada'), s = val(form, 'saida');
        if (s <= e) { LR.status(st, 'A data de saída tem de ser posterior à data de entrada.', false); return; }
        var rs = LR.db.get('reservas'), ref = 'LR-' + LR.uid().slice(-5).toUpperCase();
        rs.push({ id: LR.uid(), ref: ref, hospede: val(form, 'nome'), contacto: val(form, 'telefone') + ' ' + val(form, 'email'),
          hospedes: val(form, 'hospedes'), alojamento: val(form, 'alojamento'), entrada: e, saida: s, extras: val(form, 'extras'),
          mensagem: val(form, 'mensagem'), origem: 'Site', estado: 'Pendente', criada: new Date().toISOString() });
        if (!LR.db.set('reservas', rs)) { LR.status(st, 'Não foi possível guardar o pedido neste navegador.', false); return; }
        LR.log('reserva', 'Pedido de reserva pelo site: ' + val(form, 'nome') + ' (' + ref + ')');
        form.reset(); if (out) out.textContent = '';
        LR.status(st, 'Pedido registado com a referência ' + ref + '. Fica guardado neste navegador, no estado Pendente. A confirmação depende da equipa do resort.', true);
      }
      if (kind === 'contacto') {
        var ms = LR.db.get('mensagens');
        ms.push({ id: LR.uid(), data: new Date().toISOString(), nome: val(form, 'c-nome'), email: val(form, 'c-email'), mensagem: val(form, 'c-msg') });
        LR.db.set('mensagens', ms); form.reset();
        LR.status(st, 'Mensagem registada neste navegador. Para resposta rápida, use também o telefone ou as redes sociais.', true);
      }
      if (kind === 'newsletter') {
        var em = val(form, 'n-email').toLowerCase(), ns = LR.db.get('newsletter');
        if (!emailOk(em)) { LR.status(st, 'Indique um e-mail válido.', false); return; }
        if (ns.some(function (x) { return x.email === em; })) { LR.status(st, 'Este e-mail já está subscrito.', false); return; }
        ns.push({ id: LR.uid(), data: new Date().toISOString(), nome: val(form, 'n-nome'), email: em });
        LR.db.set('newsletter', ns); form.reset();
        LR.status(st, 'Subscrição registada. Obrigado!', true);
      }
    });
  });

  /* FAQ: pesquisa e expandir/recolher */
  var q = $('#faq-busca');
  if (q) {
    var items = $$('details');
    q.addEventListener('input', function () {
      var t = q.value.trim().toLowerCase(), n = 0;
      items.forEach(function (d) { var m = !t || d.textContent.toLowerCase().indexOf(t) > -1; d.hidden = !m; if (m) n++; });
      $$('.faq-group').forEach(function (g) { g.hidden = !$$('details:not([hidden])', g).length; });
      var r = $('#faq-res'); if (r) r.textContent = t ? n + (n === 1 ? ' resposta encontrada' : ' respostas encontradas') : '';
    });
    $$('[data-faq]').forEach(function (b) { b.addEventListener('click', function () { items.forEach(function (d) { if (!d.hidden) d.open = b.getAttribute('data-faq') === 'abrir'; }); }); });
  }

  /* Galeria: ampliar fotografia */
  var figs = $$('.gallery figure');
  if (figs.length && typeof HTMLDialogElement === 'function') {
    var dlg = LR.h('dialog', { class: 'lightbox', 'aria-label': 'Fotografia ampliada' });
    var big = LR.h('img', { alt: '' }), cap = LR.h('p', { class: 'lightbox__cap' });
    var close = LR.h('button', { type: 'button', class: 'btn btn--amber', text: 'Fechar' });
    close.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.appendChild(big); dlg.appendChild(cap); dlg.appendChild(close); document.body.appendChild(dlg);
    figs.forEach(function (f) {
      var im = $('img', f); if (!im) return;
      f.tabIndex = 0; f.setAttribute('role', 'button'); f.setAttribute('aria-label', 'Ampliar: ' + im.alt);
      var open = function () { big.src = im.src; big.alt = im.alt; cap.textContent = im.alt; dlg.showModal(); };
      f.addEventListener('click', open);
      f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }
})();
