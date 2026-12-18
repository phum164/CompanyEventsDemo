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
3. Open **Questionnaire** to add registration questions. Create required or optional questions and answer periods. In a draft or published event, choose **Copy from Past Event**, filter by year, and select individual questions or **Select all** from a completed event such as Company Sports Day. Identical questions already present are disabled. Copies keep choices and required settings, with fresh IDs and no responses, locks or answer dates.
4. Open **Live Check-in**. Draft starts with no rounds and no employees. Use **Add round** to create Morning workshop (08:30–09:00) and Afternoon workshop (13:00–13:30).
5. Open **Participants / Invite employees**, choose **Project / Team** or **Employee**, select an entire team or individual members, inspect the selected list, and add the employees. Select **Publish / Send invitations** when the draft is ready.
6. Switch to **Employee**, select Employee 001 and open **My Invitations**. Accept the invitation and complete required questions. Repeat with the other employee, or demonstrate declining with a reason.
7. Switch back to **Admin**, open the event and its **Live Check-in** tab. Select a round, click **Open round**, and check in employees. Employees with guests have a quantity dialog on their first arrival. Repeat in another round without counting the same guests twice.
8. Open **Gallery**. Choose local photos, videos or files, or use **Add YouTube URL**. Open a photo and tag an employee. Use Previous/Next to browse. Pending media can be approved in the admin viewer.
9. Switch to Employee and **My Photos** to see tagged photos. Admin **Statistics** shows RSVP counts, distinct attendees, round counts and survey responses.
10. Edit a published event and choose **Complete event** to close all rounds and make it a past event. Reset using **Reset demo data** in the side navigation.

## Event settings and guests
- Admin (Employee 005) uses Manage Events only. Switch to Employee to access personal views.
- Open **⚙ Settings** during creation or editing, or from **Information**. Public events appear to all employees. Private events appear only to invitees and admins. Both require an invitation to register. Drafts are hidden from employees.
- Choose **Allow guests** to enable **Guests** after acceptance. Set **Maximum guests per employee** to a positive whole number (default 2, excluding the employee). The limit cannot be lower than the largest existing guest registration. Guests remain editable at the limit. Employees may attend alone. Add each guest with full name, age in whole years, gender and optional notes, then answer required questions on their behalf. The registered count comes from saved guest rows. Disabling guests preserves existing rows and closes registration.
- Try **Company New Year Party** with Employee 001. The fresh sample also has two guests for Employee 002. Admins can inspect names in **Participants / View guests**. Statistics separates employee invitations and guest registrations, including the number of employees bringing guests. Event attendance shows combined totals. Round check-ins count employees only because guest attendance is recorded once per event. Only Accepted employees and their guests count.
- Choose **Admin only** or **Admin + attendees** independently for uploads and photo tagging. Attendees are employees who accepted. Employee uploads default to **Publish immediately**. Admins can select **Require admin approval** per event. This applies to files and YouTube links. Admin uploads publish immediately. Changing policy leaves existing pending items pending.
- Events saved before these options default to public, immediate publication of employee uploads, and tagging by attendees. Legacy guest questions are retired on load. Existing names and stored answers are preserved.

## Live Check-in
- Choose a round from the dropdown to see employee progress. Search by employee name or ID and filter All / Waiting / Arrived. The roster shows 20 employees per page. Search across all pages in the current filter. Press Enter for a single match in an open round. Confirm guest counts when prompted. Successful searches clear after check-in. Esc clears search.
- **Add round** requires a unique name, a date within the event, and an end time later than its start. New rounds start closed. **Edit round** preserves the ID, check-ins and open/closed status. Rounds appear in date/time order. Times are scheduling information. Open and close rounds manually after publication.
- Employees without guests check in with one click. On first arrival, enter a whole guest count from zero to the registered number using the minus/plus input or **All**. The quantity belongs to the employee's event registration, so later rounds do not add it again. Use **Edit count** while a round is open to correct the whole-event count.
- Undo affects the selected round only. Undoing the employee's last active check-in clears their actual guest count while preserving registered names. Guest names are not checked in individually.
- Live Check-in and Statistics show the same event-wide totals and attendance rates. Earlier check-ins with no actual guest quantity remain unknown, shown as **Not recorded** and a dash in aggregate totals until staff enter the count.
- This remains a standalone HTML simulation of the Fiori layout, without a SAPUI5 runtime or a SAP backend.

## Albums
- In **Gallery / Select media**, download one visible upload directly or multiple uploads as an offline ZIP. Download works without albums. YouTube links and sample previews have no original files and are excluded. Moving still requires ownership or admin access.
- In **Manage Events / Gallery**, select **New album**. Open an album to create a subfolder. Use the path above the gallery to go back. All media includes every album, and parent albums include items in their subfolders.
- Upload into the current album or choose another destination. Use **Select media** to pick individual items or **Select all** in the current view. Choose **Move to…** and select an album, subfolder or **Unfiled**. Admins can move all media and employees can move their own uploads. **Edit details / Album** still moves a single file. Only admins can create, rename or remove albums. Removing an album moves its contents to its parent and preserves media. Try **Company Sports Day / Competitions / Team games** in the fresh sample.

## Event and photo filters
- In **Events**, **My Invitations** and **Manage Events**, choose a start year and combine it with search, All / Upcoming / Past and **Tagged people**. A matching event has a visible photo tagged with at least one selected employee. Try **2026** and **Employee 002** to find Company Sports Day in the sample data.
- The event's **Gallery** opens with the selected people. Changing the Gallery filter leaves the event list filters intact when you go back. In **My Photos**, the year narrows the event dropdown and the people filter applies within Tagged photos or My uploads.
- **Tagged people** and **Tag people** use the same Project / Team and Employee picker as invitations. Use **View selected** to review the list. **Apply** filters the current view and **Clear** removes the people filter. Only **Save** in Tag people changes photo tags, including when you deselect everyone.

- **Tag people** only lists employees whose RSVP is **Accepted** for that event, even when selecting an entire team. Check-in is optional. Saving a photo's tags also removes any old tags for employees who have not accepted.

## Media ownership
- Being tagged gives no deletion rights. Only the uploader or an admin can delete a photo from **Gallery** or **My Photos**. Removing a tag leaves the photo in the gallery. In the sample data, Employee 002 uploaded **Team photo** and is also tagged in it.
- Every Gallery card displays the uploader (employee name or Admin), media type and approval status where applicable. The uploader is resolved from the existing `owner` ID in the mock data, so existing browser data does not need to be reset.
- Owners and admins can open **Manage / Edit details** to edit the title, description, album or YouTube URL. Changing the title, description or URL as an employee sends the item back for review if approval is required. The original file bytes are retained.
- Other employees can view published content and download local files in galleries they can access. Photo tagging follows the event settings. Only admins can approve pending uploads.
- **My Photos / My uploads** lists all of the current user's media across events (including pending uploads). The Tagged photos tab retains the original photo tagging view.
- Ownership and approvals are simulated in browser JavaScript, not enforced by a server. Public hosting must only contain fictional data.

## Invitations
- **Invite all** selects everyone who is not already a participant, including employees outside the current search or team. Use **Clear selection** to start over, or review and remove individual names before confirming with **Add employees** or **Send invitations**.
- Invite by **Project / Team** or by **Employee**. Expand a group to choose specific members, or use its checkbox to select all available members. A partially selected group displays an indeterminate checkbox.
- Search a project, team, employee name or ID. The same selection is kept across modes and overlapping teams; the footer counts unique employees.
- **View selected** shows the selected employees and allows removal before submitting. Existing participants remain visible as Already added (draft) or Already invited (published), without allowing duplicate invitations.
- Draft invitees show **Not sent** and do not count as invited until you confirm **Publish / Send invitations**. Publishing changes their RSVP to **Pending** and removes the publish button. For a published event, use **Participants / Invite employees** to send invitations to new employees only. All invitations are simulated.
- The sample directory contains ERP Rollout, Employee Portal and Basis Team with overlapping membership. The demo adds this directory to existing local data automatically.

## Questionnaire answers
- Text: multiline textarea; Radio button: choose one; Checkbox: select one or more; Rating: select 1 to 5; Date: native date picker; Number: numeric input; Telephone: phone input (stored as text to keep leading zeros); Yes or no: radio buttons.
- Required fields are validated separately and display an inline error. Optional questions can be skipped or cleared. Accepted employees can reopen Questionnaire / Answer questions during the configured answer period.
- The published Company New Year Party contains sample questions for every supported answer type. Existing browser data is retained after updating the files. Reset demo data only if you want to load the new example questions (this clears local changes).
- Answers are stored by question ID: strings for text, radio, date, telephone and yes/no; arrays for checkbox; numbers for number and rating. Unanswered optional questions are omitted.

## JSON structure

| Key | Purpose |
| --- | --- |
| `employees` | Employee ID, display name and primary project ID |
| `teams` | Project or team ID, name, type and member employee IDs |
| `events` | Event information and lifecycle status |
| `events[].agenda` | Date, time and agenda activity |
| `events[].attachments` | Local demo file metadata and contents |
| `events[].questions` | Prompt, type, required flag, choices and answer window |
| `events[].participants` | Employee ID, RSVP, decline reason, question responses and optional guestActualQty |
| `events[].guests` | Separate guest rows keyed by event, employee ID and guest number, with full name, age, gender, notes and separate questionnaire answers |
| `events[].albums` | Album ID, name and parent album ID within this event |
| `events[].access`, `uploads`, `approval`, `tagging` | Visibility and media policies for the event |
| `events[].rounds` | Check-in round, date/time, manually-opened state and employee-to-timestamp map |
| `events[].media` | Photo, local video, file or YouTube ID, album ID, publisher, tags and publication state |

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

## Excel export
Admins can download an offline .xlsx from Participants, Questionnaire, Live Check-in or Statistics. Each export covers the whole event regardless of search or page. Registered, Guests and Answers cover accepted employees and their guests. Invitations includes all RSVP statuses. Questions lists the definitions. Rounds and Check-ins include all rounds in browser local time. Summary counts guests once per event. Guest attendance is recorded as a quantity per employee, not per guest. The workbook contains personal data and survey answers.
