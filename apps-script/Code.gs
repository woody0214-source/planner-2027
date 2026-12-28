// 2027 planner – loads the planner page from GitHub, fills in Google Calendar events.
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

function plannerHtml() {
  var cache = CacheService.getScriptCache();
  var html = cache.get('planner');
  if (html) return html;
  var res = UrlFetchApp.fetch(SRC + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Could not load the planner from GitHub (' + res.getResponseCode() + ')');
  html = res.getContentText();
  try { cache.put('planner', html, 300); } catch (e) {}
  return html;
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
  return HtmlService.createHtmlOutput(plannerHtml().replace('<?!= boot ?>', function () { return boot; }))
    .setTitle('2027')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
