// Daily Heist: the shared scores (Supabase).
// When a player finishes a heist, we send their score (no name, nothing they typed) so we can work out
// the Criminal Average and how many players they beat. Nobody can read anyone else's score: the database
// only answers "how many played, what's the average, and what % did this score beat?".
//
// The URL and the publishable key below are meant to be public: they only allow what the database's
// rules allow (add today's score, ask for the day's totals). The secret key never goes in this repo.

(function () {
  'use strict';

  var SB_URL = 'https://rzxgfzrgmjpahzsguhvr.supabase.co';
  var SB_KEY = 'sb_publishable_kYUFCZDvDZVNxMvZP-3AMg_rXSC7vcI';
  var DEVICE_KEY = 'dh-device';   // a random id for this device, so each device counts once a day
  var SENT_KEY = 'dh-sent';       // the last day this device's score was sent
  var MIN_PLAYERS = 5;            // below this, the average isn't shown ("Not enough criminals yet")

  function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  // A random id, made once and kept on this device. It says nothing about who the player is.
  function deviceId() {
    var id = load(DEVICE_KEY);
    if (typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)) return id;
    if (window.crypto && crypto.randomUUID) id = crypto.randomUUID();
    else id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
    save(DEVICE_KEY, id);
    return id;
  }

  // "18/12/2026" → "2026-12-18", the way the database writes dates
  function isoDay(ukDay) { return ukDay.split('/').reverse().join('-'); }

  function call(path, body, prefer) {
    var headers = { 'apikey': SB_KEY, 'Content-Type': 'application/json' };
    if (prefer) headers.Prefer = prefer;
    return fetch(SB_URL + path, { method: 'POST', headers: headers, body: JSON.stringify(body) });
  }

  // Send today's score once. A "duplicate" answer (409) means it was already sent, which is fine.
  function submit(ukDay, r) {
    if (load(SENT_KEY) === ukDay) return Promise.resolve();
    return call('/rest/v1/results', {
      day: isoDay(ukDay), device: deviceId(), haul: r.haul, pot: r.pot,
      tiers: r.tiers, fastest: r.fastest
    }, 'return=minimal').then(function (res) {
      if (res.ok || res.status === 409) save(SENT_KEY, ukDay);
    });
  }

  // The day's totals: { players, average, beaten, enough }. beaten = % of players with a lower score.
  function stats(ukDay, haul, pot) {
    var pct = Math.round(haul * 1000 / pot) / 10;   // same rounding as the database (1 decimal place)
    return call('/rest/v1/rpc/day_stats', { p_day: isoDay(ukDay), p_pct: pct }).then(function (res) {
      if (!res.ok) throw new Error('stats ' + res.status);
      return res.json();
    }).then(function (s) {
      return { players: +s.players || 0, average: +s.average || 0, beaten: +s.beaten || 0,
               enough: (+s.players || 0) >= MIN_PLAYERS };
    });
  }

  // Send (if not sent yet), then ask for the totals. Never throws: if the network is down, it gives null
  // and the report simply doesn't show the average.
  function sendAndFetch(ukDay, r) {
    return submit(ukDay, r).catch(function () {}).then(function () {
      return stats(ukDay, r.haul, r.pot);
    }).catch(function () { return null; });
  }

  window.DHScores = { sendAndFetch: sendAndFetch, MIN_PLAYERS: MIN_PLAYERS };
})();
