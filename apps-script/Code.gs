// 2027 planner – the page loads the planner from GitHub (no extra permission), with Google Calendar events.
// Paste this whole file into Code.gs once. Later planner changes come from GitHub by themselves.
// Deploy > Manage deployments > edit > New version. Who has access: Anyone.
var SRC = 'https://raw.githubusercontent.com/woody0214-source/planner-2027/main/planner.html';
var EXTRA_CALENDARS = []; // e.g. ['someone@example.com']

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
  return { at: new Date().toISOString(), events: out };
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
