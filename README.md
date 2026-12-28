# 2027 planner

Aqua Splash planner shown in Notion through a Google Apps Script web app.

- `planner.html` – the planner page. The Apps Script fills `<?!= boot ?>` with calendar events.
- `apps-script/Code.gs` – paste once into Apps Script. It loads `planner.html` from this repository, so planner changes here show up without pasting again.

No calendar data or to-dos are stored in this repository.
