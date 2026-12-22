const test = require('node:test'), assert = require('node:assert');
const { parse } = require('../voice.js');
const clients = [{ id: 'm', name: 'Marc Vila' }, { id: 'l', name: 'Laia Puig' }, { id: 'p1', name: 'Pol Serra' }, { id: 'p2', name: 'Pol Mas' }];
const now = new Date(2026, 11, 22, 12); // dimarts
const cases = [
  ["pel dia 25 a les 5:30 reserva'm 3/4 d'hora per a Marc Vila, li cobro 4 euros", { cid: 'm', date: '2026-12-25', time: '17:30', dur: 45, price: 4 }],
  ["Pel dia 25 a les 5 i mitja reserva'm tres quarts d'hora per al Marc li cobro quatre euros", { cid: 'm', date: '2026-12-25', time: '17:30', dur: 45, price: 4 }],
  ["demà a dos quarts de sis per a la Laia mitja hora", { cid: 'l', date: '2026-12-23', time: '17:30', dur: 30 }],
  ["dijous a tres quarts d'onze ve en Marc", { cid: 'm', date: '2026-12-24', time: '10:45' }],
  ["apunta un client nou que es diu Joan Pérez per dimarts que ve a les 11 del matí", { name: 'Joan Pérez', cid: undefined, date: '2026-12-29', time: '11:00' }],
  ["reserva per a Pol avui a les 6 de la tarda", { name: 'Pol', cid: undefined, date: '2026-12-22', time: '18:00' }],
  ["mañana a las cinco y media para Marc 4,50 euros", { cid: 'm', date: '2026-12-23', time: '17:30', price: 4.5 }],
  ["el dia 3 de gener a les 12 degradat per a Nil Roca una hora, 6 €", { name: 'Nil Roca', date: '2027-01-03', time: '12:00', dur: 60, price: 6, serv: 'Degradat' }],
  ["dia 10 a les 17 30 per la Laia Puig 45 minuts gratis", { cid: 'l', date: '2027-01-10', time: '17:30', dur: 45, price: 0 }],
  ["per a Marc a la una menys quart", { cid: 'm', time: '12:45', date: undefined }],
  ["a les 4 i quart de la tarda tall i barba per a Biel Costa demà passat", { name: 'Biel Costa', time: '16:15', serv: 'Tall i barba', date: '2026-12-24' }],
  ["el divendres 25 a les 10 ve la Laia", { cid: 'l', time: '10:00', date: '2026-12-25' }],
  ["hola què tal", { name: undefined, date: undefined, time: undefined }],
];
for (const [s, want] of cases) test(s, () => { const { v } = parse(s, { clients, now }); for (const k in want) assert.equal(v[k], want[k], k + ' ' + JSON.stringify(v)); });
