// 2027 planner (v3, with Apple Watch workouts) – the page loads the planner from GitHub (no extra permission), with Google Calendar events.
// Paste this whole file into Code.gs once. Later planner changes come from GitHub by themselves.
// Deploy > Manage deployments > edit > New version. Who has access: Anyone.
var SRC = 'https://raw.githubusercontent.com/woody0214-source/planner-2027/main/planner.html';
var EXTRA_CALENDARS = []; // e.g. ['someone@example.com']
var HEALTH_KEY = 'CHANGE-ME'; // the iPhone Shortcut sends this so only you can add workouts

function getEvents() {
  var tz = Session.getScriptTimeZone();
  var from = new Date(); from.setDate(from.getDate() - 14);
  var to = new Date(); to.setDate(to.getDate() + 120);
  var out = [];
  var cals = CalendarApp.getAllCalendars().filter(function (c) { return !c.isHidden(); });
  EXTRA_CALENDARS.forEach(function (id) {
    var c = CalendarApp.getCalendarById(id);
    if (c && !cals.some(function (x) { return x.getId() === c.getId(); })) cals.push(c);
  });
  cals.forEach(function (cal) {
    cal.getEvents(from, to).forEach(function (ev) {
      var all = ev.isAllDayEvent();
      var f = all ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm:ssXXX";
      var s = all ? ev.getAllDayStartDate() : ev.getStartTime();
      var en = all ? ev.getAllDayEndDate() : ev.getEndTime();
      out.push({ t: ev.getTitle(), s: Utilities.formatDate(s, tz, f), e: Utilities.formatDate(en, tz, f), a: all ? 1 : 0 });
    });
  });
  return { at: new Date().toISOString(), events: out, health: getHealth() };
}

// ---- Apple Watch / Health workouts sent by the iPhone Shortcut ----
function getHealth() {
  var all = PropertiesService.getScriptProperties().getProperties(), out = [];
  Object.keys(all).sort().forEach(function (k) {
    if (k.indexOf('h-') !== 0) return;
    try { out = out.concat(JSON.parse(all[k])); } catch (e) {}
  });
  return out;
}
function num_(v) { var m = String(v || '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : 0; }
function mins_(v) {
  var s = String(v || '').trim();
  var c = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (c) return c[3] !== undefined ? Number(c[1]) * 60 + Number(c[2]) + Number(c[3]) / 60 : Number(c[1]) + Number(c[2]) / 60;
  var h = s.match(/(\d+(?:\.\d+)?)\s*(h|hr|hour|시간)/i), m = s.match(/(\d+(?:\.\d+)?)\s*(m(?!s)|min|분)/i), sec = s.match(/(\d+(?:\.\d+)?)\s*(s|sec|초)\b/i);
  if (h || m || sec) return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0) + (sec ? Number(sec[1]) / 60 : 0);
  var n = num_(s); return n > 600 ? n / 60 : n; // plain number: seconds if large, else minutes
}
function doPost(e) {
  var p = (e && e.parameter) || {};
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) {}
  var key = p.key || body.key, data = p.data || body.data || '';
  if (key !== HEALTH_KEY) return ContentService.createTextOutput('wrong key');
  var props = PropertiesService.getScriptProperties(), months = {}, added = 0, tz = Session.getScriptTimeZone();
  function month(m) { if (!months[m]) { try { months[m] = JSON.parse(props.getProperty('h-' + m) || '[]'); } catch (x) { months[m] = []; } } return months[m]; }
  String(data).split(/\r?\n/).forEach(function (line) {
    var f = line.split('|').map(function (x) { return x.trim(); });
    if (f.length < 3 || !f[0]) return;
    var at = f[1];
    if (!/^\d{4}-\d{2}-\d{2}/.test(at)) { var dt = new Date(at); if (isNaN(dt)) return; at = Utilities.formatDate(dt, tz, 'yyyy-MM-dd HH:mm'); }
    at = at.slice(0, 16);
    var L = month(at.slice(0, 7));
    if (L.some(function (w) { return w.at === at; })) return;
    var min = Math.round(mins_(f[2]));
    if (!min) return;
    L.push({ at: at, d: at.slice(0, 10), t: f[0].slice(0, 40), min: min, kcal: Math.round(num_(f[3])) || 0 });
    added++;
  });
  Object.keys(months).forEach(function (m) {
    months[m].sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    props.setProperty('h-' + m, JSON.stringify(months[m]));
  });
  return ContentService.createTextOutput('🐬 ' + added + ' workout(s) saved');
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.json || p.callback) {
    var body = JSON.stringify(getEvents());
    if (p.callback && /^[A-Za-z_$][\w$]*$/.test(p.callback))
      return ContentService.createTextOutput(p.callback + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  }
  var boot = JSON.stringify(getEvents()).replace(/</g, '\\u003c');
  var shell = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#8fd3d4;font:15px system-ui;color:#063a41">'
    + '<p id="w" style="padding:24px">🫧 Loading…</p><script>var BOOT=' + boot + ';'
    + 'fetch(' + JSON.stringify(SRC) + '+"?t="+Date.now()).then(function(r){if(!r.ok)throw new Error(r.status);return r.text()})'
    + '.then(function(h){h=h.replace("<?!= boot ?>",function(){return JSON.stringify(BOOT).replace(/</g,"\\u003c")});document.open();document.write(h);document.close()})'
    + '.catch(function(e){document.getElementById("w").textContent="Could not load the planner ("+e.message+"). Try again in a minute."})'
    + '<\/script></body></html>';
  return HtmlService.createHtmlOutput(shell)
    .setTitle('2027')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
