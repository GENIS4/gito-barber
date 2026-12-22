'use strict';
// Entén frases com «pel dia 25 a les 5:30 reserva'm 3/4 d'hora per a Marc, li cobro 4 euros».
// Català i castellà, sense cap servei extern.
(root => {
  const WORDS = { un: 1, una: 1, dos: 2, dues: 2, tres: 3, quatre: 4, cuatro: 4, cinc: 5, cinco: 5, sis: 6, seis: 6, set: 7, siete: 7, vuit: 8, ocho: 8, nou: 9, nueve: 9, deu: 10, diez: 10, onze: 11, once: 11, dotze: 12, doce: 12, quinze: 15, quince: 15, vint: 20, veinte: 20, 'vint-i-cinc': 25, veinticinco: 25, trenta: 30, treinta: 30, quaranta: 40, cuarenta: 40, 'quaranta-cinc': 45, 'cuarenta y cinco': 45, seixanta: 60, sesenta: 60, noranta: 90, noventa: 90 };
  const N = '(\\d{1,3}|' + Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|') + ')';
  const num = s => /^\d/.test(s) ? Number(s) : WORDS[s.toLowerCase()];
  const re = s => new RegExp('(?<![\\p{L}\\d])(?:' + s + ')(?![\\p{L}\\d])', 'iu');
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const mins = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  const MONTHS = ['gener|enero', 'febrer|febrero', 'març|marzo', 'abril', 'maig|mayo', 'juny|junio', 'juliol|julio', 'agost|agosto', 'setembre|septiembre', 'octubre', 'novembre|noviembre', 'desembre|diciembre'];
  const DAYS = ['diumenge|domingo', 'dilluns|lunes', 'dimarts|martes', 'dimecres|miércoles|miercoles', 'dijous|jueves', 'divendres|viernes', 'dissabte|sábado|sabado'];

  function parse(text, { clients = [], open = '10:00', close = '20:00', now = new Date() } = {}) {
    let t = ' ' + text.replace(/[’`´]/g, "'").replace(/\s+/g, ' ') + ' ';
    const v = {}, take = (r, f) => { const m = t.match(r); if (!m || f(m) === false) return false; t = t.replace(m[0], ' | '); return true; };
    const isNew = take(re("(?:un |una )?client[ae]? (?:nou|nova|nuevo|nueva)"), () => {});

    // Durada: primer, perquè «tres quarts d'hora» no es confongui amb «tres quarts de sis».
    take(re("(?:3\\/4|¾|tres quarts|tres cuartos)\\s*(?:d'\\s*|de )(?:una )?hora"), () => { v.dur = 45; }) ||
    take(re("(?:1\\/4|¼|un quart|un cuarto|quart|cuarto)\\s*(?:d'\\s*|de )hora"), () => { v.dur = 15; }) ||
    take(re("(?:una |1 )?hora (?:i|y) (?:mitja|media)"), () => { v.dur = 90; }) ||
    take(re("mitja hora|media hora|(?:1\\/2|½) hora"), () => { v.dur = 30; }) ||
    take(re(N + "\\s*(?:minuts?|minutos?|min)"), m => { v.dur = num(m[1]); }) ||
    take(re("(?:durant |durante )?(una|un|dues|dos|1|2)\\s*(?:hores|hora|horas)"), m => { v.dur = num(m[1]) * 60; });

    const amount = m => { v.price = num(m[1]) + (m[2] ? Number(m[2].padEnd(2, '0')) / 100 : 0); };
    const cobro = "(?:cobro|cobraré|cobrare|cobra)";
    take(new RegExp("(?<![\\p{L}\\d])(?:(?:i|y) )?(?:(?:li|le) )?(?:(?:" + cobro + "|per|por|a) )?" + N + "(?:[,.](\\d{1,2}))?\\s*(?:€|(?:euros?|eur)(?!\\p{L}))", 'iu'), amount) ||
      take(re("(?:(?:i|y) )?(?:(?:li|le) )?" + cobro + " " + N + "(?:[,.](\\d{1,2}))?"), amount);
    take(re("gratis|de franc"), () => { v.price = 0; });

    // Dia
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const plus = n => { v.date = iso(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n)); };
    const pre = "(?:pel |per al |per |para el |el |en )?";
    const dated = take(re(pre + "(?:dia|día) " + N + "(?: (?:de |d'|del )?(" + MONTHS.join('|') + "))?"), m => setDay(num(m[1]), m[2])) ||
      take(re(pre + N + " (?:de |d')(" + MONTHS.join('|') + ")"), m => setDay(num(m[1]), m[2])) ||
      take(re("(?:per |per a )?demà passat|dema passat|(?:para )?pasado mañana"), () => plus(2)) ||
      take(re("(?:per a |per )?(?:demà|dema)|(?:para )?(?<!(?:la|de) )mañana"), () => plus(1)) ||
      take(re("(?:per a |per )?avui|(?:para )?hoy"), () => plus(0));
    let wd = -1;
    take(re(pre + "(?:proper |próximo )?(" + DAYS.join('|') + ")((?: de la setmana)? que ve| de la semana que viene| que viene| vinent)?"), m => { wd = DAYS.findIndex(d => d.split('|').includes(m[1].toLowerCase())); if (!dated) { let n = (wd - base.getDay() + 7) % 7 || 7; if (/setmana|semana/i.test(m[2] || '')) { const toMon = (8 - base.getDay()) % 7 || 7; n = toMon + (wd + 6) % 7; } plus(n); } });
    function setDay(d, name) {
      if (!(d >= 1 && d <= 31)) return false;
      const mo = name ? MONTHS.findIndex(x => x.split('|').includes(name.toLowerCase())) : -1;
      for (let i = 0; i < 14; i++) {
        const x = new Date(base.getFullYear(), base.getMonth() + i, d);
        if (x.getDate() === d && x >= base && (mo < 0 || x.getMonth() === mo)) { v.date = iso(x); return true; }
      }
      return false;
    }

    // Hora. «Dos quarts de sis» són les 5:30.
    let part = '';
    const setTime = (h, m) => {
      if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) return false;
      if (/tarda|tarde|vespre|nit|noche/i.test(part) && h < 12) h += 12;
      else if (/migdia|mediod/i.test(part) && h < 5) h += 12;
      else if (!part && h < 12 && h * 60 + m < mins(open) && (h + 12) * 60 + m < mins(close)) h += 12;
      v.time = p2(h) + ':' + p2(m);
    };
    take(re("(?:de |del |al |a |por )(?:la |el )?(matí|mati|mañana|migdia|mediodía|mediodia|tarda|tarde|vespre|nit|noche)"), m => { part = m[1]; });
    take(re("(?:a |per a |cap a )?(un|1|dos|2|tres|3) quarts? (?:de |d')(?:les |la )?" + N), m => setTime(num(m[2]) - 1 || 12, num(m[1]) * 15)) ||
    take(re("(?:a |per a |cap a )?(?:les|la|las) " + N + "(?:(?:\\s?[:.h]\\s?| )(\\d{2})(?!\\d)|\\s(?:i|y)\\s(mitja|media|un quart|quart|cuarto|" + N.slice(1, -1) + ")|\\s(menys|menos) (?:un )?(?:quart|cuarto))?(?:\\s?h)?"), m => {
      let h = num(m[1]), x = m[2] ? Number(m[2]) : m[3] ? (/mitja|media/i.test(m[3]) ? 30 : /quart|cuarto/i.test(m[3]) ? 15 : num(m[3])) : 0;
      if (m[4]) { h -= 1; x = 45; }
      return setTime(h, x);
    }) || take(/(?<!\d)(\d{1,2})[:.h](\d{2})(?!\d)/i, m => setTime(Number(m[1]), Number(m[2])));

    const serv = [['Tall i barba', 'tall i barba|corte y barba'], ['Degradat', 'degradat|degradado'], ['Tint', 'tint|tinte'], ['Barba', 'barba'], ['Tall', "tall(?: de cabells?)?|corte(?: de pelo)?"]].find(([, r]) => take(re("(?:i |y )?(?:un |una |de |el |la |per |para )?(?:" + r + ")"), () => {}));
    if (serv) v.serv = serv[0];

    // Client: primer els que ja existeixen, després el que ve darrere de «per a».
    const rest = ' ' + norm(t).replace(/[^\p{L}\d' ]/gu, ' ').replace(/\s+/g, ' ') + ' ';
    const has = n => n && new RegExp("(?<![\\p{L}\\d])" + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\d])', 'u').test(rest);
    const full = clients.filter(c => has(norm(c.name))).sort((a, b) => b.name.length - a.name.length);
    const said = t.match(/(?<!\p{L})(?:a nom de|a nombre de|per al|per a l'|per a la|per a en|per a na|per a|per la|per en|pel|per|para el|para la|para|amb|con|ve|viene|client|cliente|es diu|se llama)\s+(?:(?:en|na|la|el|un|una|client|clienta|cliente|que es diu|es diu|se llama)\s+)*(?:l')?([\p{L}][\p{L}'·-]*(?:\s+[\p{L}][\p{L}'·-]*){0,3})/iu);
    let name = said ? said[1].replace(/\s+(?:i|y|que|li|le|a|al|el|la|per|amb|reserva.*|apunta.*|posa.*)(?:\s.*)?$/iu, '').trim() : '';
    if (/^(?:aquest|este|reserva|apunta|posa|hora|cita)/i.test(name)) name = '';
    if (full.length && !isNew) { v.name = full[0].name; if (full.filter(c => norm(c.name) === norm(full[0].name)).length === 1) v.cid = full[0].id; }
    else {
      const first = isNew || /\s/.test(name) ? [] : clients.filter(c => has(norm(c.name).split(' ')[0]) && (!name || norm(c.name).split(' ')[0] === norm(name)));
      if (first.length === 1) { v.name = first[0].name; v.cid = first[0].id; }
      else if (name || first.length) v.name = (name || first[0].name.split(' ')[0]).replace(/(^|\s)\p{Ll}/gu, c => c.toUpperCase());
    }
    const miss = [['name', 'el client'], ['date', 'el dia'], ['time', "l'hora"]].filter(([k]) => !v[k]).map(x => x[1]);
    return { v, miss };
  }
  root.voice = { parse };
  if (typeof module !== 'undefined') module.exports = { parse };
})(typeof window !== 'undefined' ? window : globalThis);
