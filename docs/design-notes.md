# MPC Questions — Design Notes & Token Architecture

## 1. Brand Tokens & Color Palette
Sampled directly from `mpcquestions.com` reference captures and live production CSS:

- **Brand Navy**: `#0B2D5B` (Primary background for dark search panel, stats band, active badges, and final action scene)
- **Brand Navy Dark**: `#081E3D` (Deep shadow tint, gradient anchor)
- **Brand Blue**: `#2563EB` (Primary CTA buttons, active semester chips, links, logo accent)
- **Brand Blue Light**: `#60A5FA` (Accent glow, subtitle text, focused input rings)
- **Off-White Page Background**: `#F8FAFC` (Canvas background with subtle 24px dot-grid pattern)
- **Pure White**: `#FFFFFF` (Card surfaces, paper sheets, dropdown menus)
- **Ink Primary**: `#1F2937` (Headings, primary typography, high-contrast dark buttons)
- **Ink Secondary**: `#374151` (Body copy, table labels)
- **Muted Slate Grey**: `#64748B` (Secondary metadata, breadcrumb links, table borders)
- **Light Slate Grey**: `#94A3B8` (Placeholder text, subtle dividers, helper labels)
- **Hairline Border (Light)**: `#E2E8F0` (1px clean borders for cards, table rows, and input fields)
- **Hairline Border (Dark)**: `rgba(255, 255, 255, 0.12)` (1px subtle border for dark panels)
- **Badge Accent Yellow**: `#FACC15` (Small warning badges, verified copy markers)
- **Hook Black**: `#05080F` (Scene 1 hook background, cinematic tension intro)
- **Alert Red**: `#EF4444` (Scene 2 problem state, 'SUPPORT' pill glow, heart icon)
- **Verified Green**: `#16A34A` (Scene 5 success checkmark, verified exam badges)

---

## 2. Typography & Font System
- **Headings & Body Sans**: `Manrope` (Google Font)
  - Geometric sans-serif with clean modernist terminals.
  - Weights used: `700` (Bold for H1, H2, primary buttons), `600` (SemiBold for card titles, section headers), `400` / `500` (Regular / Medium for body and subheadings).
- **Metadata & Technical Mono**: `Space Mono` (Google Font)
  - Wide-tracked monospace for academic codes, paper codes (`CA-2.3`), counters (`23 PAPERS CATALOGUED`), numbered selectors (`01 COLLEGE`), and breadcrumbs.
  - Letter-spacing: `0.08em` to `0.15em` uppercase.

---

## 3. Layout Specifications (Wide vs Narrow)

### A. Wide Layout (`layout = 'wide'`, 1440 px Native Width)
- Full desktop layout matching reference screenshots:
  - Header: 68 px height, logo + wordmark left, navigation links + search + SUPPORT pill right.
  - Hero: 2-column split (Hero copy left, 3D HeroPaperCard right).
  - Search Panel: 4x2 grid of numbered selector tiles (01–08), dark navy container.
  - Archive Section: 4 cards in 4 columns or 2x2 with full degree tags.
  - Stats Strip: 4 columns with vertical dividers.
  - Question Bank: 8-filter grid on top, results table with full column width.

### B. Narrow Layout (`layout = 'narrow'`, 760 px Native Width)
- Optimized specifically for 9:16 vertical presentation:
  - Header: Logo icon + wordmark + mobile menu toggle + glowing red SUPPORT pill.
  - Hero: Single stacked column with centered typography, buttons stacked vertically or 2-row, HeroPaperCard below.
  - Search Panel: 2 columns of numbered selector tiles (4 rows x 2 columns).
  - Archive Section: 2x2 compact grid with badge headers.
  - Stats Strip: 2x2 grid or stacked stats with clean hairline dividers.
  - Filter Card: 2-column selector dropdowns with full touch targets.
  - Paper Rows: Stacked year/type badge, subject title, metadata row, and right-aligned VIEW button.

---

## 4. Vertical Safe Zone & Readability Standards (9:16 Canvas)
- **Canvas Dimensions**: 1080 x 1920 pixels @ 30 fps (1050 frames total).
- **Safe Zone Bounds**:
  - Horizontal: `x: 64 px` to `1016 px` (leaving 64 px margin on each side).
  - Vertical: `y: 250 px` to `1540 px` (protecting against Reels/TikTok/Shorts top header and bottom UI overlays).
- **Readability Mandates**:
  - All critical text rendered at an effective size of **>= 24 px** on the 1080x1920 canvas.
  - During reading windows, 3D panel rotation angle is strictly **<= 8 degrees** relative to camera plane.
  - Static resting hold duration for key reading beats is **>= 500 ms** (15 frames).

---

## 5. Motion Vocabulary (M1 – M8)
1. **M1 Exploded Assembly**: Components float in from deep Z-space (`z: -600..-1500`) with dynamic 3D rotations, snapping into alignment with spring damping.
2. **M2 Page Turn**: 3D hinged flip around horizontal/vertical edge (`rotateX: 0 -> -60`, z translation) as next page sweeps into frame.
3. **M3 Flip-Up Rows**: Staggered cards/rows flipping up on X-axis (`rotateX: -70 -> 0`) with 100 ms intervals.
4. **M4 Floating Tilt**: Gentle 3D perspective tilt (`rotateX: 12..18`, `rotateY: -14..-16`) with floating sine drift.
5. **M5 Camera Orbit & Push**: Coordinated camera translate and zoom onto focused elements (e.g. MCA card, view button).
6. **M6 Arc Carousel**: 3D curved arrangement of archive cards along an arc with depth offsets.
7. **M7 Fan-Out**: Multi-page document fan (`rotateZ: -10 / 0 / +10`) with depth hierarchy.
8. **M8 Depth Focus**: Target component in crisp focus while surrounding context blurs to 6px with 55% opacity.
