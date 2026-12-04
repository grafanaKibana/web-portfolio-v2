# Design

## Source of truth

**Status:** Current design direction. **Updated:** 2026-09-14.

This document explains how portfolio should look, read, and behave. It records established design decisions, checked against the current site. Code owns exact tokens, dimensions, breakpoints, and animation timings; [AGENTS.md](AGENTS.md) owns engineering rules; [content](content/) owns portfolio facts.

Evidence: [Home composition](app/(home)/page.tsx), [fonts and site frame](app/layout.tsx), [theme and shared styles](app/globals.css), [navigation](components/site-header/site-header.tsx), [About](app/(home)/_components/about/about.tsx), [Skills](app/(home)/_components/skills/skills.tsx), and the [conversation contract](app/api/ask/README.md). Repository evidence includes work in progress; implementation alone does not establish an approved design change. This refresh makes no new visual-audit claim. Unselected explorations remain outside this direction.

## Brand

The portfolio feels personal, calm, precise, and technically credible. Typography, whitespace, and specific work carry the identity. Jade adds recognition without dominating the page.

Use the shared [N/R mark](public/brand/mark.svg) for the Home identity and decorative opening treatment. Keep the name “Nikita Reshetnik” consistent. Build trust through readable experience, project evidence, writing, and direct links.

Dithering is chosen in code, not by visitors: `activeDitherPreset` in `lib/dither/dither.config.ts` picks one preset, currently Bayer heavy, and null turns it off everywhere. The preset redraws the hero field on a WebGL2 overlay with slow ambient motion that stops under reduced motion and leaves the approved field underneath when unsupported. The still field is there from the first paint, drawn by the CSS fallback from the overlay's own compact image; once the opening splash has cleared it, the marks develop over it cell by cell in an even scatter across about 0.8 seconds, starting where the ink is densest, and reduced motion fades the finished field in whole over about 0.3 seconds instead. The preset also redraws the opening N/R mark and the large not-found numerals as ordered marks over a diagonal tone. Each preset extends a shared `DitherPreset` with its own parameters, hero shader, and small-mark rasterizer. With the overlay in place, the header's graded blur narrows to a wide soft dome hanging from the top edge that fades toward the sides, the static field canvas stands by and the CSS fallback paints the compact field instead of fetching, decoding and painting the full-size image and its textures, and only the compact fields are preloaded, and, as an exception to the no-glass rule below, translucent surfaces over the field lightly blur the marks behind them, leaving them out of focus rather than erased: the availability pill always, and buttons while hovered. The opening splash holds until the dithered field has drawn its first frame.

Avoid promotional slogans, decorative dashboards, bento layouts, decorative glass effects, and boxing every section into a card. The Home hero is the background-gradient exception: a theme-aware Still field uses Matcha Cream in light mode, with warm ivory, soft sage, and forest greens shifted gently toward the jade accent. Dark mode uses Deep Moss: muted charcoal and moss greens with stronger grain and visible folds, without a protective contrast veil. The static hero field is generated from its palette and Still settings before development and production builds, then loaded as cached lossless images. A static, screen-density WebGL compositor applies the approved field, veil, analytic fade, and grain in floating point before dithering the final RGB output once. It redraws only for size, density, theme, or context restoration changes; the existing CSS layers remain the server-rendered and unsupported-device fallback. During HTML parsing, preload only the resolved theme field and shared textures so fetching starts during the splash, before hydration or canvas rendering. Preserve fractional colors until final deterministic dithering to avoid visible tonal bands. Its field fades early and gradually into the opaque page surface, with grain applied afterward. The CSS fallback uses a dithered alpha texture on its page-color overlay. It extends slightly into About and continues behind the transparent header. On devices without touch input, the header uses the hero foreground from the first styled frame and restores its ordinary surface after the hero has passed. Touch devices keep the neutral header vignette visible over the hero at its existing height, shading the top and outer corners around a broad transparent ellipse centered at its lower edge, like a photographic vignette. All shading fades smoothly to fully transparent at the bottom boundary. The same vignette returns below the hero on devices without touch input. A separate solid surface extends above the viewport without adding an in-page band. Derive solid foreground colors from the palette, adding a neutral veil only when needed for readable contrast. Keep broad gradients out of other page backgrounds; existing accent and icon treatments have specific roles below.

Link previews carry the same identity. Every route has a social card on the Deep Moss field, drawn as the active dither preset's marks at a size that survives thumbnail scaling; the marks thin into the page color toward the lower left, where white Barlow text sits. The mark stays at the top left with the name beside it. The site card sets the name as its title with the headline beneath; a project page sets its title with its description beneath; a collection or supporting page sets its title alone; an article sets its publication date and reading time in Geist Mono above its title. Not-found pages have no card of their own. Cards use validated content and each page's own metadata only, and show the site host only when a deployment origin is configured.

## Product goals

Help visitors understand the work, inspect the evidence that interests them, and find a straightforward way to make contact. Support both a quick overview and deeper reading without forcing an interaction.

Curated content remains useful when optional data or enhancements are unavailable. Conversation is a supplementary entry point for questions that require connecting portfolio evidence, such as role fit or where Nikita applied a skill.

A useful qualitative check is whether a visitor can identify relevant experience, reach supporting work, and find contact details. This is a design criterion, not a measured conversion result.

## Personas and jobs

Working audiences are hiring reviewers assessing fit, engineering peers exploring technical work, and prospective collaborators seeking contact. Their shared needs are clear context, credible evidence, and easy navigation. Relative audience priority remains an assumption.

Support desktop review, mobile scanning, and focused long-form reading. Keyboard use and reduced-motion preferences are ordinary browsing contexts.

## Information architecture

Home progresses through **Hero → About → Experience → Education → Skills → Selected work → Code activity → Writing → Contact**.

The hero introduces Nikita and offers contact, booking, résumé, and experience actions. It reads in descending steps: the static availability label with a semibold status and a muted qualifier, one large headline line, the lead sentence at a clearly smaller size, then the actions. The headline keeps its greeting and closing punctuation fixed while the slot between them opens on the name and cycles through each descriptor with its authored article; the first change arrives one interval after the page is revealed, and the name holds for two intervals on every return. Each phrase sits centered in the slot and changes like a mechanical reel: its letters roll up and away in reading order, tilting back and softening as they leave, while the slot eases to the next width and the next letters roll in from below. Every change takes the same time whatever the phrase length, and a settled phrase is ordinary kerned text. A wider phrase waits until the slot has mostly opened, and the slot's edges fade softly, so letters are never cut hard against the fixed text. Assistive technology reads only the stable name sentence. The headline stays on one centered line at every width, even past the reading shell; on narrow screens it scales with the viewport so the longest phrase still fits and the hero height never changes. Booking and résumé are the two filled actions, joined in one button group whose open, softly rounded seam sits on the hero's center line; the borderless contact and experience links flank them. Below tablet width the filled pair leads and the links meet beneath its seam, so both rows share the center line, with compact single-line labels; on the narrowest screens the links stack centered under the pair instead. Its server-rendered status, headline, lead, and actions retain their staggered fade-and-rise reveal. On the first visit, the opening splash waits for the active hero field and shared textures to decode and for the compositor’s first complete frame or fallback before handing off the reveal, with bounded failure recovery. On later visits, the reveal starts from the first styled frame without waiting for assets or hydration. The header and AI entry line join the opening reveal without waiting for hydration. Reduced motion uses a short fade without translation; the rotating headline phrase uses a brief opacity-only change and an instant width change under that preference. About uses first-person overview copy and reveals the biography and individual career chapters independently. Experience carries the detailed timeline and recommendations, with previous/next controls when recommendations overflow. Projects and writing provide deeper evidence before Contact; repeated editorial titles use equal emphasis, internal destinations use straight arrows, and Writing shows its existing publication dates.

| Surface | Role |
| --- | --- |
| `/` | Editorial overview with direct section navigation |
| `/projects` and `/projects/[slug]` | Project index and individual case studies |
| `/articles` and `/articles/[slug]` | Writing index and focused reading |
| `/privacy`, `/terms`, `/accessibility`, `/for-robots` | Supporting site information linked from the footer |
| `/llms.txt` | Machine-readable companion information |

Keep desktop section navigation inline. Home section links place the first visible content one rem below the sticky header, accounting for section padding. The end of the page may leave more space when scrolling reaches its limit. The open compact menu starts at the top safe area and uses the page background. Each section has a leading icon. The current section pairs bold text with a heavier icon in the same foreground color. Tapping outside the list or pressing Escape dismisses it. The Projects and Articles indexes show the compact section selector on arrival, with section links leading back to Home. Home reveals its selector after scrolling. Detail pages offer Home and either All projects or All articles. Project links sit beside the title when they fit and wrap beneath it on narrower screens, with tap targets at least 44 px tall.

## Design principles

- **Lead with content.** Establish hierarchy with type, spacing, and rules before adding containers.
- **Make depth optional.** Let visitors scan summaries, follow evidence, or open details at their own pace.
- **Keep meaning stable.** Text hierarchy, status colors, and action labels remain understandable across themes and states.
- **Use familiar interactions.** Links navigate, buttons act, disclosures expand in flow, and forms explain what happens next.
- **Keep enhancements dependable.** Motion and optional features must leave core reading and navigation available when they fail.

When expression competes with legibility or reliable interaction, preserve reading and navigation.

## Visual language

### Color

Use neutral light and dark foundations with three text roles: foreground for titles and controls, content foreground for prose, and muted foreground for dates and supporting labels. Keep neutral text readable through semantic colors rather than opacity.

Jade marks selected identity and state moments: the hero descriptor, current experience, contribution activity, focus, and conversation entry. Preserve distinct success and destructive semantics. Fields stay neutral through `--input`; focus uses `--ring`. Standard primary buttons retain their semantic treatment. Borderless buttons hover with a translucent foreground tint rather than a surface color, so the state stays visible on any background.

Inline prose links stay underlined. Hover and focus may strengthen the text of an actual link or interactive row; static content must not react to an unrelated hovered container.

### Typography, layout, and shape

Use Barlow for headings and reading, and Geist Mono for dates, labels, counts, and code. Keep overview prose compact and long-form reading more spacious, with metadata and footer links sharing a quiet secondary scale. Let the hero scale down naturally on tablet and phone. Home section headings use sentence-case Barlow at 24px/600 without top rules. Structural group headings use 18px/600 and retain their separator rules, including the centered Skills rules. Record titles use 16px/500 beneath their group headings; independent project and article titles use 20px/500. About and Experience keep their distinct role headings. These values establish the approved plain-reference hierarchy while section-heading treatments remain under exploration.

Give the page generous gutters and consistent pauses between sections, with smaller gaps inside related groups. Home uses Tailwind utilities for ordinary layout, spacing, and typography. Main repeated entries share one compact spacing step and one larger desktop step; divided editorial rows split that interval across their two sides. Sections and their labels follow the same spacing utilities throughout Home. Skills groups have no separate group gap; equal vertical margins around each skills list separate it from the surrounding headings. The activity calendar appears inside More activity, after the final contribution list, with a Contributions (X) caption and trailing intensity legend. Days and legend swatches share four intensity levels from jade mixed into the page background to the green endpoint of the brand gradient. Zero uses the neutral border color. Its date range remains available to assistive technology. Disclosure copy stays short; its accessible name explains the additional content. Unavailable activity has an explicit recovery link, and a calendar-only response is named as such. Compact credential and activity rows retain their denser internal spacing. Structural layout changes keep their own content-driven breakpoints. Keep metadata secondary and align long-form reading directly to the shared editorial shell. Headings separate reading sections more strongly than paragraphs; the first content block sits close to its heading. Thin dividers and open rows provide structure. Reserve rounded surfaces and shadows for controls and overlays that need separation.

### Icons and imagery

Use Lucide for interface actions and recognizable technology marks for skills and external identities. Action-link and disclosure icons share the hero buttons' 1rem size, including credential verification cues; icon sizing does not reduce their touch targets. Preserve the existing solid, gradient, and multicolor skill treatments where they convey identity or category. Skills regain their brand color on hover and while their name tooltip is open, across compact and desktop layouts; skill labels use heading color on hover, keyboard focus, and while the tooltip is open. Avoid replacing all marks with one universal brand color. Keep assets local and decorative icons hidden from assistive technology.

### Motion

Use motion for entry, disclosure, navigation, and meaningful state changes. The decorative opening hands off to page introductions; rows reveal once in document order. Skills reveal at group level. Preserve the established one-time Experience navigation-marker movement.

Keep controls and individual icons still unless their existing behavior requires movement. Avoid parallax, repeated scroll reveals, and prolonged coasting. Wheel interpolation settles promptly; touch scrolling stays native. Reduced motion removes spatial movement, stagger, pulsing, and interpolation in favor of static or brief opacity treatments.

## Components

| Pattern | Direction |
| --- | --- |
| Header | Quiet, sticky navigation with selected-section feedback; compact navigation feels continuous with it. A progressive blur eases continuously from the top edge to nothing just below the header, with no visible end, so passing content never competes with navigation; below the hero a page-color tint follows the same ramp. Hero content eases out from just below the header as it scrolls beneath, so the blur softens a fade rather than full-strength text. It has no divider, and reduced transparency gets a plain fade |
| Editorial sections | Open rows and dividers; selectable text and independently usable links |
| Experience | In-flow native disclosures; accent on the current role, neutral historical markers |
| Education | Academic keeps its natural height; credentials show two full entries and a partial next entry when more exist, with the Recommendations edge fade and full-row verification links |
| Skills | Centered semantic groups, recognizable marks, and restrained group reveals |
| Project and article pages | Strong title, secondary metadata, focused prose, clear return navigation |
| Contact | Direct email and profile links in source order, aligned beside the introduction on wide screens |
| Footer | Center the information links in a compact desktop row above the inline copyright sign-off and local time. On mobile, align the links with the Contact grid's columns and outer edges, with compact 44px targets and 24px column gaps. Use the same 16px separation after the contact grid, after the footer border, and before the sign-off. Center the sign-off on the first line and the complete local-time label and value on the second; size the text to fit these two lines without clipping. Give the conversation field a wider gap below the sign-off than the gap between links and sign-off. |
| Conversation | Direct page composer, nonmodal desktop panel and full-screen modal phone thread, validated inline sources and clear recovery |

The conversation entry is an intentional accent exception: desktop rests as a jade line and reveals the standard composer on hover, click or keyboard intent. The first question is entered on the page, with a left star, the shared “Ask about my work…” placeholder, an opaque field, a standard shadcn Send button on desktop and arrow on phone, and a soft shadow attached to the field on every screen size. Phone entry unfolds on tap; on either layout the jade line widens into the field as the final footer space scrolls into view. The field reaches its full size before the placeholder and controls fade in. Scrolling back reverses this sequence while the field is idle. With reduced motion, the field appears directly at the page end. Only an accepted send opens the thread. Retained history reveals a field-shaped reopen control on desktop hover, phone tap, or at the page end, and uses the explicit Reopen conversation accessible name while retaining the visible field placeholder, and reopens on click or keyboard activation. Only retained-history launchers announce a dialog. Mobile and touch reopening keeps the keyboard closed; desktop mouse, pen and keyboard intent retains composer focus after reveal without overriding a later focus choice.

About begins with the biography and retains a screen-reader heading. Contact begins with “Let's talk”, without a separate section label. Recommendation arrows use the shared ghost icon buttons at the hero’s standard desktop button height. Education degree and certification names share the same text size, weight, and heading color; academic metadata shows the study period without location. Home project and article rows keep a single arrow link at the end of the title row at every width. Reading labels remain accessible without visible text and include the destination's project or article title; project external links stay on the case-study page.

Selected work pairs its heading with a compact gold total-stars count and star icon. The shared tooltip shows “Total Stars” on hover, keyboard focus, or tap. The count covers the configured account's public GitHub repositories and stays hidden when the complete total is unavailable. The heading row wraps when needed on narrow screens.

The project index places available GitHub stars and total Obsidian plugin downloads at the right of the title row, with compact icons and accessible labels. Titles wrap within the remaining space. Put the most-starred projects first, retain source order for ties, and place projects with unavailable star data last. Hide each unavailable metric independently while keeping its project visible. Home keeps its curated featured-project order without per-project metrics.

Code activity pairs its heading with counts followed by the matching section status icons and colors, without separators. Each counter uses the shared tooltip to identify its pull-request status on hover, keyboard focus, or tap. Status names remain available to assistive technology.

Reuse existing route and site-frame patterns and shared [UI components](components/ui/). These components are editable repository source: keep them reusable, document authored declarations, and review affected consumers when changing shared behavior. Configure controls through public props and semantic tokens. Keep feature geometry in its owning styles and avoid introducing a separate design-system layer.

## Accessibility

WCAG 2.2 AA remains the working design target; this document does not certify conformance.

Preserve semantic landmarks and heading order, the skip link, accessible names, visible focus, keyboard actions, and text selection. Color and motion must not be the only indicators of state. Hover cannot be the only way to reach information.

Compact navigation is modal: contain focus, close with Escape, and restore focus to its trigger. Conversation remains nonmodal at desktop widths. Below the phone breakpoint it uses a native full-screen modal dialog with contained focus, reversible document scroll locking and noneditable focus return. Keep native disclosure behavior, no-JavaScript fallbacks, and a decorative, non-focusable splash that cannot block content.

Support readable contrast in both themes, text zoom, and reflow without page-level horizontal scrolling. Code and intentional horizontal tracks may scroll locally. Keep targets usable by touch and honor reduced motion.

Phone conversation prioritizes reading: user bubbles precede full-width assistant prose, icon-only Copy and Retry share a compact left-aligned footer beneath replies with shared copy feedback, and only the latest completed follow-ups appear as full-width pills in the top part of the composer, expanding it upward while preserving the text field below. The transcript scrolls only when its content exceeds the available viewport. Light conversation surfaces follow the page background and foreground tokens. Dark panels use the card surface, with muted bubbles one step above the panel. Shared field primitives own the composer surface, border, radius, typography, and single-line height. The composer shares typography and inset spacing across hosts; controls stay at the bottom of multiline input. Composer type is 16px below 768px and 14px from 768px. Single-line fields are 40px on desktop and 44px on phone, with standard 32px and 36px buttons respectively, a 3px inner inset, and content-driven multiline growth. The phone field uses a horizontal input and arrow row with comfortable touch targets; Stop expands to fit its label with a brief width transition. Copy success returns to the Copy icon after two seconds. The idle jade line resizes into the page composer on desktop hover or phone tap. The revealed page field and retained-history reopen control use a soft local shadow on phone, tablet, and desktop. The shadow follows the surface as it expands and recedes, respects reduced motion, and replaces the bottom fade and offscreen strip. An isolated field surface changes width and height while its unscaled controls fade independently; the field is never revealed through a mask. Rounding and neutral color arrive early as the field expands, and jade returns late as it closes. On desktop, the revealed field rests slightly above the line, then moves up to its thread position as sending reveals the panel independently; the line stays hidden while the thread is open. Close fades the panel and moves only the composer into the jade line, without scaling its text. New chat closes and clears the thread with an uninterrupted handoff to the visible, focused page composer on both layouts. Completed mobile suggestions fade as the field surface shrinks to the empty single-row destination, which exactly matches the replacement field. Phone thread motion is slower than desktop, with the field finishing after the thread. On desktop, a stationary pointer does not reopen the field after dismissal; fresh pointer movement resumes hover reveal. Reduced motion reaches the same final states immediately. Sending anchors the question rather than following streamed text. The reading header has New chat at the top left and Close at the right, with no visible title. Composer focus smoothly contracts the phone header to a slim close handle that supports tap, keyboard and downward drag while retaining a 44px hit target; accepted sends restore the reading header. Responsive host changes retain the same request, draft and history.

## Responsive behavior

Desktop has generous outer space, inline navigation, split editorial compositions, and a distinct experience date rail. Narrow layouts move toward a single reading column with metadata and actions in normal flow. About stacks its biography and chapters as space tightens.

Education pairs Academic and Professional credentials at comfortable desktop widths and stacks them at narrower widths. On desktop, Credentials takes only its needed width up to a comfortable cap, and Academic fills the remainder. Credential marks may be monochrome icons or intact issuer badges. Show two full credentials and part of the next when the list overflows; short collections use one item per row. Academic has no trailing padding. Native scrolling and focus must reach every credential.

Contact places its introduction and direct links in one wide-screen row, with the links using only their intrinsic width on the right. Links use two compact columns in source order, with more space between columns than rows, E-Mail as the visible email label, and the address retained in its accessible name. Narrow or enlarged layouts stack the two groups and may reduce the link grid to one column. Align compact contact links to the reading edge. Let other social links and skill groups wrap naturally, with comfortable touch targets for compact skill icons and project actions. On phones, contribution dates and change counts sit below the title so long pull-request names retain a full reading line. Keep reading order intact and use split layouts only while both groups remain comfortable. Compact navigation and conversation fit the available viewport, including the on-screen keyboard. Touch actions remain available without hover.

Breakpoints belong in code. Evaluate both representative screen sizes and the widths where a layout changes.

The Hero and Contact **Book a call** actions enhance a configured Cal.com `home.contact.bookingUrl` with a month-view popup following the website theme. Its brand colors follow the site's green `--brand-accent-text` tokens: `#007c60` in light mode and `#6bdbb2` in dark mode (the dark mix resolved to sRGB). Small screens use Cal's slots view. The modal retains focus, closes with Escape even while loading, and returns focus to the invoking link. While the script loads, on script failure, without JavaScript, or for another HTTPS provider, the native link opens in a new tab. Omitted or null configuration hides both actions. Each keeps its owner's link styling and keyboard treatment.

## Interaction states

| Situation | Visitor-facing behavior |
| --- | --- |
| Opening and reveals | Decorative, once-only enhancement; content remains available when setup fails or JavaScript is absent |
| Loading or streaming | Clear progress without treating partial output as complete; stable reading space |
| Empty or missing data | Quiet empty-index explanation; omit absent optional fields and retain useful source/profile links |
| Unknown content | A clear not-found page with a route back |
| Error or interruption | Readable explanation and an appropriate retry, edit, or fallback action |
| Success | Brief confirmation tied to the action; no decorative celebration or misleading delivery claim |
| Unavailable action | Recognizable control with accessible state and an available alternative where applicable |

Contact opens the visitor’s email app; it does not confirm delivery. Optional activity must never substitute fabricated events for unavailable data.

Conversation distinguishes pending, completed, stopped, and failed replies, and announces completion or failure without reading every chunk. Generated follow-ups prefill their full, self-contained question into the composer, replacing the current draft and focusing it for editing before explicit submission. On desktop, exchange pairs have no additional inter-pair gap or trailing padding. The desktop panel grows with its content up to two-thirds of the visible viewport height, then scrolls its message history. Panel resizing, bubble growth, and scrolling share a 280ms transition and easing curve; bubble entry follows the same rhythm. Reduced motion keeps geometry immediate. Thinking uses the default Marker treatment. Desktop reply actions stay compact and attached to their exchange; desktop follow-ups share one connected pill, wrap naturally, and scale into view together with the same brief motion as reply actions. Application-owned numbered citations use the text accent color and link to validated sources inline with the answer. Preserve accessible error details and clipboard feedback.

Answer text reveals across each rendered line with a soft left-to-right sweep lasting about 480ms. New chunks continue from the current reveal edge; earlier lines remain visible. Follow-ups enter after the 280ms growth phase, finishing alongside the text reveal. Completion does not cut the sweep short or delay response actions. Reduced motion keeps arriving text static. Drafts and transcript stay in memory across dismissal and client navigation. Active generation stops when dismissed or on route changes. Contact remains the fallback when conversation cannot open. Detailed provider, cancellation, and history rules stay in the [conversation contract](app/api/ask/README.md).

Phone transcript text uses a comfortable reading size, and follow-up pills occupy full-width rows with wrapping labels. Empty or whitespace-only drafts disable Send while Stop remains available during generation. Failed and stopped desktop replies keep a visible Retry action beside the reply; failure details remain directly reachable. Icon actions show host-local tooltips on hover and keyboard focus, and the scrollable transcript has a visible keyboard focus outline.

Phone follow-ups expand the composer upward on the shared growth rhythm and fade in after expansion starts; choosing or editing a question collapses them more quickly. Exiting suggestions immediately leave keyboard and pointer interaction. The input row stays unscaled throughout. Desktop reaction pills use a small scale change with a soft fade, and connected follow-ups enter close to their natural size. Page-entry retreat and thread dismissal finish faster than their entrances; phone thread closure retains its slightly later composer finish. Retained suggestions do not replay their entrance when the responsive host changes, and reduced motion makes their geometry immediate.

The open phone dialog covers the full viewport behind keyboard and browser controls, while its transcript and composer fit the visible viewport. Edge paint follows the background clock and becomes transparent when that fade ends, before the longer composer handoff completes. Closing and retained idle states leave no opaque edge paint behind.

## Content voice

Write in first person, factual, conversational, and lightly warm—as Nikita speaking to a professional colleague.

Use concrete verbs and specific work. Let experience and outcomes establish competence without self-ratings, invented metrics, or unsupported scale. Use current tense for present expertise and chronology for experience entries.

Prefer short, specific headings, ordinary language, natural contractions, and sentence case. Keep summaries selective instead of listing every tool. Avoid hype, bureaucratic phrasing, slogans, forced jokes, emoji, and clever contrasts.

Use validated records and local MDX for biography, credentials, dates, projects, and links. Live answers stay honest and supportive: distinguish direct evidence from transferable ability and keep the assistant scoped to Nikita rather than generic technical discussion. Opening an email app remains a handoff. Preserve original link labels when optional metadata is unavailable.

## Implementation constraints

Work within the existing Next.js, React, Tailwind, and colocated SCSS structure. Keep server-rendered content meaningful before hydration; prefer native HTML and CSS for interaction where practical. Follow [AGENTS.md](AGENTS.md) for ownership, editable shared-UI boundaries, imported-source handling, source documentation, and verification.

Verify design behavior with synthetic or controlled fixtures. Production portfolio records own published facts; they are not test fixtures or expected values. Optional collections may be empty without invalidating functional verification.

Change this document when design direction changes. Keep exact visual values and runtime details in their existing source files. A token adjustment alone does not require duplicate prose edits.

For visual changes, verify rendered light/dark and mobile/desktop states, including affected keyboard, reduced-motion, fallback, and error behavior. Report what was actually checked; source inspection alone is not visual verification.

## Open questions

- Audience priorities and success measures have not been validated; they should inform future emphasis rather than be presented as established research.
- The supported browser matrix and scope of a formal accessibility audit remain to be defined.
- Live conversation usefulness and role-fit judgment require human evaluation beyond structural and browser verification.
