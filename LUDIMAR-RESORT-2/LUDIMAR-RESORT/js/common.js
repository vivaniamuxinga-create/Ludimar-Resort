/* LUDIMAR RESORT — common.js: utilitários partilhados (JavaScript puro, offline). */
(function () {
  'use strict';
  var PREFIX = 'lr_';
  var LR = window.LR = {};

  /* Armazenamento no navegador (localStorage). Os dados ficam neste computador/navegador. */
  LR.db = {
    get: function (n) { try { return JSON.parse(localStorage.getItem(PREFIX + n)) || []; } catch (e) { return []; } },
    set: function (n, v) {
      try { localStorage.setItem(PREFIX + n, JSON.stringify(v)); return true; }
      catch (e) { return false; }
    }
  };
  LR.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  LR.today = function () { var d = new Date(); return d.toISOString().slice(0, 10); };
  LR.fmtDate = function (iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; };
  LR.fmtKz = function (n) { return (Number(n) || 0).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' Kz'; };
  LR.nights = function (a, b) { var d = (new Date(b) - new Date(a)) / 86400000; return isNaN(d) ? 0 : Math.round(d); };
  /* Intervalos [entrada, saída) sobrepõem-se? */
  LR.overlap = function (a1, a2, b1, b2) { return a1 < b2 && b1 < a2; };

  /* Criador de elementos (usa textContent: sem risco de injecção de HTML). */
  LR.h = function (tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null) continue;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  };

  LR.session = function () { try { return JSON.parse(sessionStorage.getItem(PREFIX + 'session')); } catch (e) { return null; } };
  LR.log = function (tipo, texto) {
    var s = LR.session(), l = LR.db.get('atividades');
    l.unshift({ id: LR.uid(), data: new Date().toISOString(), tipo: tipo, texto: texto, user: s ? s.nome : 'Visitante do site' });
    LR.db.set('atividades', l.slice(0, 1000));
  };
  LR.status = function (el, msg, ok) {
    if (!el) return;
    el.textContent = msg;
    el.className = 'form-status ' + (ok ? 'form-status--ok' : 'form-status--err');
  };
})();
