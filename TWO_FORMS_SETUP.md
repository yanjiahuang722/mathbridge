# MathBridge — two separate Formspree inboxes (connected in code)

Both forms have been created in the user's Formspree dashboard (per the screenshot, December 4, 2026). Website code now routes them separately:

| Formspree form name | Receives | Endpoint |
|---|---|---|
| MathBridge Website Feedback | Feedback on any page / bug reports | https://formspree.io/f/xoewaplq |
| MathBridge Lab Records | Learners' *voluntary* Probability Discovery Lab submissions | https://formspree.io/f/xzegpklo |

Their URLs are configured in `js/feedback-config.js` and are public form endpoints (NOT credentials). There is no need to create another Formspree account or paste API keys.

## How submitting works

**Website Feedback:** Each major page links to `feedback.html`. Fill the form and click **Send feedback**. Drafts stay in this browser until the user submits. Copy/Download do not submit. A native HTTPS POST opens Formspree's receipt / CAPTCHA screen if applicable.

**Lab Records:** The original **Save my reflection**, **Download learning record** and **Export CSV** remain local. After the learner uses the lab, **Review what will be sent** shows the exact record fields (session ID, optional activity code, concept scores, selections, and written observations/reflections). **Submit learning record** requires explicit learner consent and submits only to the separate Lab inbox via native POST. The process is not automatic. A double-submit check discourages duplicates.

Neither website nor Lab can reliably assert delivery until Formspree confirms receipt. Formspree dashboard > **Submissions** is authoritative.

## Verify both inboxes after GitHub Pages deployment

1. Open https://learnmathbridge.org/feedback.html. Submit a *test* note labeled `SITE TEST` with no sensitive data. Check it appears under **MathBridge Website Feedback** > **Submissions**.
2. Open https://learnmathbridge.org/probability-discovery.html. Do a test session, then select **Review what will be sent**, check the voluntary consent box, and click **Submit learning record**. Check that the new record appears under **MathBridge Lab Records** > **Submissions** (not Website Feedback).
3. Check each form's **Settings** for the correct recipient / email notification preferences. Formspree may require activation or confirmation for notification email; dashboard receipts are more reliable than assuming an email has arrived.
4. Check browser console, page links and mobile layout. Only then invite students to submit.

## Data and minors

MathBridge has no login requirement. Lab records use an anonymous random session ID and optional group activity code; however free-text answers may include identifying information if learners type it. Remind students not to include full names, email addresses, school IDs, or other people's private data. For minors, coordinate permission and school/guardian policy before collecting learning records; do not publish individual submissions. Only share anonymized, aggregated results when appropriate.

## GitHub Desktop deployment

Use the full package if replacing an older MathBridge site. Do not delete the original repository folder or `.git` directory. The PATCH package is safe for the immediately previous Formspree website version: copy the contents of its `mathbridge/` folder into the existing repository, replacing same-named files and merging folders without deleting unrelated files. **Fetch/Pull** (if needed), **Commit**, then **Push origin**. The custom-domain `CNAME` is preserved in FULL. Verify before publishing that no changes have been made locally since the source ZIP was supplied.
