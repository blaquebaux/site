# Google Workspace intake and consultation booking

This implementation record defines the approved setup without creating or publishing a Google Form, Sheet, Drive folder, or Calendar appointment schedule. Add only real, authorized endpoints to `assets/engage-config.js` after the account owner reviews them.

## Intake form

Create the form in the authorized BLAQUE BAUX Google Workspace account. Use the title `BLAQUE BAUX Institutional Engagement Inquiry` and route ownership and notifications to `ceo@blaquebaux.com`.

Required fields:

- Full name
- Organization
- Business email
- Engagement interest
- Business objective

Optional fields:

- Role or title
- Anticipated timeline
- Country or regulatory jurisdiction

Use the warning: `Do not include credentials, confidential research, material nonpublic information, proprietary strategy details, or sensitive personal data.` Do not request file uploads during initial qualification. Do not collect public sample deliverables or provider details.

## Restricted inquiry register

If responses are linked to Google Sheets, restrict the Sheet to approved internal personnel. Recommended columns are response timestamp, full name, organization, business email, role or title, engagement interest, timeline, jurisdiction, business objective, conflict review status, data rights status, qualification status, owner, next action, and consultation date.

Do not copy confidential materials into the register. Store any later client documents in a separate restricted Drive folder created after conflict clearance and data rights review.

## Appointment schedule

Create a 30-minute Google Calendar appointment schedule owned by `ceo@blaquebaux.com` only after the account owner selects working hours, buffer time, booking horizon, cancellation terms, and conferencing policy. Use Google Meet only if approved by the account owner. The booking description should repeat the prohibition on submitting confidential or proprietary information before a formal engagement and secure channel exist.

## Website activation

After reviewing the published Google URLs, add the exact HTTPS Form URL to `googleFormUrl` and the exact HTTPS Calendar appointment schedule URL to `appointmentScheduleUrl` in `assets/engage-config.js`. The Engage page validates the host and shows only configured links. If both values remain `null`, the page keeps the email-based intake and states that no public booking endpoint is active.

## Acceptance checks

- Confirm the Form and Calendar objects are owned by the correct Workspace account.
- Confirm response access and notifications reach only authorized personnel.
- Submit a nonconfidential test inquiry and verify the Sheet record and notification.
- Book and cancel a test appointment and verify timezone, buffer, Meet behavior, and notifications.
- Confirm the public page exposes no internal Sheet, Drive folder, provider, pricing, or sample-deliverable details.
- Preserve the data rights gate and conflict review before accepting work or receiving client files.
