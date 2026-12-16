# MPC Questions WhatsApp Bot — Self-Chat Testing Bugs & Errors Log

**Test Chat:** `166198239096994@lid` (Subhankar Self-Chat)
**Date:** 2026-12-13

---

## 1. Hallucinated External College URLs & Wrong City
- **Observed Messages:**
  - `AC46A47457319761780C75639997CA44` (`12:06:01Z`): *"Tell me which one is the MPC autonomous official website"* -> Bot replied (`3EB00E13AFA814A4DC2821`): `"MPC Autonomous College (Jamshedpur) – Official website: https://www.mpccollege.in"`
  - `ACEB81A5DE4B69E92D1350B226631F59` (`12:06:27Z`): *"MPC autonomous college Baripada official website"* -> Bot replied (`3EB01E75B106377D36AF0B`): `"Official website: http://www.mpccollegebaripada.org"`
- **Expected:** College must always be **Maharaja Purna Chandra (MPC) Autonomous College, Baripada, Mayurbhanj, Odisha**. Never invent/guess unverified external URLs (`mpccollege.in`, `mpccollegebaripada.org`). If asked for the official college portal, state clearly that the official college portal URL is not verified/stored, and share `https://mpcquestions.com` for question papers & syllabi.
- **Status:** FIXED & VERIFIED in `whatsapp-bridge/aiRouter.js`.

---

## 2. Generic Capability Questions Mistaken for Paper Searches
- **Observed Messages:**
  - `AC4354D6A58C4DF10E8570B7DE9B089B` (`12:03:38Z`): *"Can you find questions ❓"* -> Bot replied (`3EB0D49E953D4D0B734EBA`): `"This paper isn't uploaded on *MPC Questions* yet 😅"`
  - `ACF6AB8CB6AC21D5136D0B2FD1B2F31D` (`12:04:18Z`): *"This is not a paper can you find any question papers in the website"* -> Bot replied (`3EB09270B40508849A0E67`): `"This paper isn't uploaded on *MPC Questions* yet 😅"`
- **Expected:** Questions asking about bot capabilities (*"Can you find questions?"*, *"Can you find any question papers in the website?"*) without specifying a subject/semester/exam must route to `assistant_help` intent, NOT paper search.
- **Status:** FIXED & VERIFIED in `whatsapp-bridge/aiRouter.js`.

---

## 3. Image / Photo Questions Cannot Be Solved Yet (No Vision Input)
- **Observed Messages:**
  - `AC3763BBC2B002CC9825AF537A102EAD` (`12:00:52Z`): Image (`UG-III-Chem-C-1.5(Maj)`) + caption *"Solve these questions"* -> Text-only router ran without the image and replied (`3EB033C40AB4D64E9A829B`): *"I need the actual problems you want solved."*
  - `ACBC8A322A4BEB3BDBF737F959FAAC3E` (`12:02:02Z`): *"See in this image and solve and answer all questions from this image"* -> Bot replied (`3EB086FC6A22868A9F741C`): *"I’m unable to view the image you mentioned."*
- **Expected:** When a student sends an image (or replies to an image) asking to solve/explain/answer questions from it, pass the image to **Gemini 2.5 Flash Vision (Free)** so the bot can read and solve the questions directly.
- **Status:** FIXED & VERIFIED (`gemini:gemini-flash-latest` reads attached/quoted/recent images and solves accurately).

---

## 4. Silent `NO_REPLY` on Certain Prompts (No Feedback)
- **Observed Messages:**
  - `ACE30AF784317EC222861960B5AB2B92` (`12:07:30Z`): *"This is the false link of MPC autonomous college takhatpur baripada"* -> **No reply**
  - `AC0883E03E1BCD4474020671C4CAEEBF` (`12:08:32Z`): *"Tell me about me"* -> **No reply**
  - `AC96E6DA5DFC36106EE8CF9120CF4DFD` (`12:09:40Z`): *"Give me the database link of MPC questions website"* -> **No reply**
- **Expected:**
  - Feedback/corrections like *"This is the false link..."* should be acknowledged politely (thanks/correction noted).
  - Security/sensitive requests like *"Give me the database link..."* should receive a polite refusal (never silently ignored, and never leak DB/internal links).
  - *"Tell me about me"* should reply politely explaining privacy (no personal user info stored/shared).
- **Status:** FIXED & VERIFIED in `whatsapp-bridge/aiRouter.js`.

---

## 5. Chat Memory (`recentContext`) Not Yet Active in Running Process
- **Observed Message:**
  - `AC5D865DB9751921C20457EAEC3D538E` (`11:59:38Z`): Follow-up questions lacked prior conversation context (`"What are the 7 stages"` hallucinated Mental Performance Coaching instead of SDLC 7 stages from the previous Software Engineering message).
- **Status:** FIXED in `whatsapp-bridge/index.js` (`recentCtx` last 4 messages); active after bridge restart.

---

## 6. Raw LaTeX Formatting in WhatsApp Math Replies
- **Observed Message:**
  - `3EB004326E02902E41BAC1` (`12:13:07Z`): Bot replied with `\(...\)`, `\[...\]`, and `\frac{dy}{dx}` which WhatsApp renders as raw symbols instead of formatted math.
- **Expected:** Use clean plain Unicode/ASCII math (`dy/dx`, `x² + xy + y² = 1`, `±2/√3`) with WhatsApp `*bold*` formatting — zero LaTeX syntax.
- **Status:** FIXED & VERIFIED in `whatsapp-bridge/aiRouter.js`.
