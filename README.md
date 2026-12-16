# Company Events — Web Demo

Standalone prototype based on the user's Figma section **แกะจากเว็บจริง · Company Events (UI5 1.65.10 · sap_fiori_3)**.

## Quick start

Open `CompanyEventsDemo.html` in Chrome or Edge. It includes the CSS, JavaScript and initial JSON and can run without a server. No framework, npm install, or SAP connection is needed.

For editing the separated source code, use `index.html`, `style.css`, `app.js` and `mock-data.json`. Open a terminal in this folder and run:

```powershell
python -m http.server 8000
```

Open http://localhost:8000/index.html. Serving over HTTP allows JavaScript to fetch the JSON. The standalone file is a bundled copy of these same sources.

## Demo flow

1. Select **Admin** in the top bar, then **Manage Events**. Open **Customer Service Workshop** (Draft), or click **Create Event** to start a new one.
2. Open **Information** to edit the description, add agenda items or attachments.
3. Open **Questionnaire** to add registration questions. Create required or optional questions and answer periods.
4. Open **Live Check-in**. Draft starts with no rounds and no employees. Use **Add round** to create Morning workshop (08:30–09:00) and Afternoon workshop (13:00–13:30).
5. Open **Participants / Invite employees**, choose **Project / Team** or **Employee**, select an entire team or individual members, inspect the selected list, and add the employees. Select **Publish / Send invitations** when the draft is ready.
6. Switch to **Employee**, select Employee 001 and open **My Invitations**. Accept the invitation and complete required questions. Repeat with the other employee, or demonstrate declining with a reason.
7. Switch back to **Admin**, open the event and its **Live Check-in** tab. Select a round, click **Open / Close**, and check in employees. Repeat in the other round. Undo is available when a round is open.
8. Open **Gallery**. Choose local photos, videos or files, or use **Add YouTube URL**. Open a photo and tag an employee. Use Previous/Next to browse. Pending media can be approved in the admin viewer.
9. Switch to Employee and **My Photos** to see tagged photos. Admin **Statistics** shows RSVP counts, distinct attendees, round counts and survey responses.
10. Edit a published event and choose **Complete event** to close all rounds and make it a past event. Reset using **Reset demo data** in the side navigation.

## Invitations
- Invite by **Project / Team** or by **Employee**. Expand a group to choose specific members, or use its checkbox to select all available members. A partially selected group displays an indeterminate checkbox.
- Search a project, team, employee name, ID or department. The same selection is kept across modes and overlapping teams; the footer counts unique employees.
- **View selected** shows the selected employees and allows removal before submitting. Existing participants remain visible as Already added (draft) or Already invited (published), without allowing duplicate invitations.
- Adding invitees to a draft does not publish it. Published events simulate sending invitations immediately. No real invitations are sent.
- The sample directory contains ERP Rollout, Employee Portal and Basis Team with overlapping membership. The demo adds this directory to existing local data automatically.

## Questionnaire answers
- Text: multiline textarea; Radio button: choose one; Checkbox: select one or more; Rating: select 1 to 5; Date: native date picker; Number: numeric input; Telephone: phone input (stored as text to keep leading zeros); Yes or no: radio buttons.
- Required fields are validated separately and display an inline error. Optional questions can be skipped or cleared. Accepted employees can reopen Questionnaire / Answer questions during the configured answer period.
- The published Company New Year Party contains sample questions for every supported answer type. Existing browser data is retained after updating the files. Reset demo data only if you want to load the new example questions (this clears local changes).
- Answers are stored by question ID: strings for text, radio, date, telephone and yes/no; arrays for checkbox; numbers for number and rating. Unanswered optional questions are omitted.

## JSON structure

| Key | Purpose |
| --- | --- |
| `employees` | Employee ID, display name, department and primary project ID |
| `teams` | Project or team ID, name, type and member employee IDs |
| `events` | Event information and lifecycle status |
| `events[].agenda` | Date, time and agenda activity |
| `events[].attachments` | Local demo file metadata and contents |
| `events[].questions` | Prompt, type, required flag, choices and answer window |
| `events[].participants` | Employee ID, RSVP, decline reason and question responses |
| `events[].rounds` | Check-in round, date/time, manually-opened state and employee-to-timestamp map |
| `events[].media` | Photo, local video, file or YouTube ID, publisher, tags and publication state |

## Demo rules and limitations

- Event and participant IDs are fictional. Figma mock text is used as seed data.
- Employees can check in once per round. Only accepted employees appear in the counter. A person checked in during multiple rounds counts once in Actual attendance. Undo removes the arrival in the selected round only.
- Check-in is manually opened and closed for demonstration, independent of the current wall-clock time. Question answer periods use the browser clock. The initial Draft contains no check-in rounds, no participants and no media.
- Role switching is simulated, with no authentication or server-side authorization. Sending invitations and reminders only changes local state or shows a toast. This is not SAPUI5 runtime or an OData backend.
- The sample Sports Day photos are colored placeholders from the mockup. The seeded YouTube tile is a placeholder with no playable URL. A real YouTube URL can be added to test playback, subject to YouTube network/embedding restrictions.
- Local uploads read file contents in the browser (2 MB per file) and use browser localStorage for changes. If the browser quota is exceeded, changes remain available for that session only. No external upload occurs.
- Reset restores seed JSON for the current browser and origin. To change initial data, edit `mock-data.json`; regenerate the standalone HTML if you use the standalone edition.

## Files

- `index.html` — page shell and dialog
- `style.css` — responsive layout and UI styles
- `app.js` — view rendering, state, validation and event handlers
- `mock-data.json` — initial demo data
- `CompanyEventsDemo.html` — standalone bundle
