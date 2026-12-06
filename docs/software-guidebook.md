# Software guidebook: TigerLegs

TigerLegs splits a swimrun course, given as a GPX file, into swim and run segments ("legs" 😉).
TIGERLegs stands for *Terrain-Informed Gpx Extractor: LEts Go Swimrun!* (TIGE-R + LEGS).
The tiger also refers to Team Groot Rondje Eilanden (TGRE), the team of the maintainers.

![A pair of tigers following a GPS route: one runs into the lake while its partner is already swimming.](../public/img/tigerlegs-pair.jpg)

*LEts Go Swimrun! Two partners, one course: running and swimming together.*

This guidebook follows the section structure of Brown's software guidebook (Brown, n.d.-a): lightweight documentation of what you cannot read from the code.
The C4 diagrams (Brown, n.d.-b) form only part of it, namely chapter 6.

## Reading guide

Chapter 1 explains who uses the system and which external systems it relies on; read it first.
Chapter 2 lists what the system does, as user stories, use cases and an example course; read it before you change a feature.
Chapters 3 to 5 describe the quality attributes, constraints and principles that limit your design choices; read them before you make an architecture decision.
Chapter 6 shows the structure of the system, from containers down to the domain model; read it before you add a component.
Chapters 7 to 12 cover code, data, infrastructure, deployment, operation and the development environment; use them as reference.
Chapter 13 links to the architecture decision records (ADRs).
Appendix A defines the domain terms; look there when a term in this guidebook is new to you.
Appendix B maps the domain onto a train journey, to explain the concepts to people outside swimrun.

## 1. Context

This chapter describes why the system exists, who uses it and which external systems it depends on.

A swimrun race alternates between running and swimming.
Organisers publish a GPX file (*GPS Exchange Format*) of the course, but they do not always publish the split into swim and run segments.
Athletes need that split, with distances, to plan their race and to write the numbers on a paddle or wristband.
The system reads a GPX file, detects the segments, computes their distances and shows them on a map and in a table.

The main stakeholders are athletes, race organisers and the maintainers of this project.
Figure 1 shows the system in its environment.

![System context diagram: the athlete uploads a GPX file to TigerLegs, which queries OpenStreetMap through the Overpass API.](diagrams/context.svg)

*Figure 1*: System context of TigerLegs.

Figure 1 shows that the system has one kind of user and two external data sources.
The athlete never talks to OpenStreetMap directly: the backend queries it and caches the answers.
Live tracking and race results are out of scope.

### 1.1 Domain concepts of structured training

Besides the course analysis, TigerLegs lets an athlete plan training (the training page, a prototype). Figure 2 shows the concepts of that part in the words of the athlete; section 6.6 gives them as aggregates and section 8.2 as fields.

```plantuml
@startuml domain-concepts-training
title Domain concepts of structured training (planned)
skinparam classAttributeIconSize 0
hide empty members

class TrainingPlan {
  leads to goal events
}
class GoalEvent {
  name, date, type, distance
  priority: A | B | C
}
class TrainingBlock {
  3, 4 or 5 weeks
}
class WeekPlan {
  phase: base | build | recovery | peak | taper
  focus: mileage | speed | strength | swimrun
}
class PlannedSession {
  date
  status: planned | done | skipped
}
class SessionTemplate {
  discipline
  subtype
  focus: easy | long | speed | recovery
  basis: time (default) | distance
  target: minutes or metres
}
class WorkoutStep {
  role: warm-up | work | rest | cool-down | repeat
  repeat count
  duration: time | distance | open
}
class SportsRestDay

TrainingPlan *-- "1..*" GoalEvent
TrainingPlan *-- "1..*" TrainingBlock
TrainingBlock *-- "3..5" WeekPlan
WeekPlan *-- "0..*" PlannedSession : sessions of the current block
PlannedSession "*" --> "1" SessionTemplate : what to do
SessionTemplate *-- "0..*" WorkoutStep : structure
WorkoutStep o-- "0..*" WorkoutStep : repeats
SportsRestDay "0..6" -- "1" TrainingBlock : applies to every week
@enduml
```

*Figure 2*: Domain concepts of structured training (planned). The diagram is the PlantUML block below.

A **session template** is what to do in a session, without a date or a status, and a **planned session** is a session template placed on a date. A session template has a **discipline** (swim, run, swimrun, strength or mobility) and a **subtype** below it: trail, road or mixed for a run; open water or pool for a swim; with weight or body mass for strength; static or dynamic for mobility.
Its **focus** says what it is for, so *speed* is a focus and not a subtype.
Most sessions are time-based (the default); a distance-based session is edited in metres.
An interval session is a repeat step with a count, holding the work (a distance or a time) and the rest between the repetitions.

### 1.2 Product vision

TigerLegs is the **T**errain **I**nformed **G**px **E**xtracto**R**: **LE**ts **G**o **S**wimrun!

**Why.** Swimrun courses alternate trail running and open-water swimming, often a dozen or more times. Race organisers publish a single GPX track; athletes are left to work out where the swims start, how long each leg is, and what to show on their watch during the race. TigerLegs turns that single track into an explicit, editable course of swim and run segments, and eventually puts that course on the athlete's wrist.

**Who it is for.**

1. **Athletes preparing a race** upload the official GPX and see the legs, distances and transitions on a map and in a compact table.
2. **Athletes during a race** see the current leg, its remaining distance and what comes next, on a sports watch.
3. **Athletes and teams after a race** compare the plan with what actually happened and refine the course for next time.

TigerLegs is personal-first: built by and for swimrunners (Team Groot Rondje Eilanden), with future commercial distribution kept open.

**Product principles.**

- **Terrain-informed, not terrain-dependent.** Speed-based detection always works; terrain data (OpenStreetMap water polygons) improves it when available. Classification evidence and confidence stay separate from final labels, and manual correction is always possible.
- **Local-first and private.** Analysis runs in the browser; only a bounding box goes to the Overpass service of OpenStreetMap. Stored routes reveal home locations, so any account or storage feature needs its own privacy review first.
- **The GPX is sacred.** Original files are never mutated; TigerLegs derives, annotates and exports.
- **One course, many screens.** The same course model must serve the web map, a compact table, and small watch displays (Garmin first, then Apple Watch and Coros).

**Platform strategy.**

- **Web (GitHub Pages):** prepare and analyse courses. Live, in beta.
- **Garmin Connect IQ:** a race-day data field with leg n of total, swim or run, and the remaining distance. Planned first; the feasibility is in [ADR-0005](./adr/0005-rest-json-api-for-multi-client-support.md).
- **Apple Watch:** course export or companion. To investigate; friends with devices can test.
- **Coros:** course export (GPX or FIT route import). To investigate; friends with devices can test.

The watch strategy drives a key architectural requirement: a compact, versioned course export format that a Monkey C data field, an Apple WorkoutKit route and a Coros route import can all consume.

**Where this vision came from.** The project started on 15 June 2026 as `gpx-to-swimrun-segments`. The Garmin ambition dates from a ChatGPT ideation session on 12 July 2026; the TigerLegs name, branding and this vision were consolidated on 31 October 2026.

As planned features are built, this guidebook is updated to describe them; what is planned is marked as such.

## 2. Functional overview

This chapter describes what the system does for its users.
The detailed requirements are kept as specifications (Kiro and Spec Kit specs) in the private repository of the project, which this published guidebook does not link to; this chapter gives the overview.
Section 2.2 maps the user stories to use cases, and section 2.3 shows a real course that the system analyses.
Section 1.2 describes the product vision and the platform strategy.

An athlete interacts with the system in four ways.
Each way below is a user story with one acceptance criterion in Given/When/Then form.

1. **Upload a GPX file.** As an athlete, I want to upload a GPX file so that I see the swim and run segments on a map.
   - Given I opened the page, when I choose a GPX file, then the map shows the track with swim and run segments in different colours.
2. **See distances.** As an athlete, I want to see the distance per segment and the totals so that I can prepare my race.
   - Given a GPX file with two swims and two runs, when the analysis finishes, then the table shows four distances and a swim and run total.
3. **Link map and table.** As an athlete, I want to select a map line or a distance in the table so that both views highlight the same segment.
   - Given a segment is shown on the map and in the table, when I click its distance or select its button with Enter or Space, then its map line and table row are highlighted; selecting it again deselects it.
4. **Read a compact table.** As an athlete, I want to see one row per run and swim pair so that I can write the numbers on a paddle ([ADR-0007](./adr/0007-compact-segment-table-format.md)).
   - Given a course that starts with a run, when the table is shown run-first, then each row shows a run distance and the swim that follows it.

The table defaults to run-first; **Swim first** (against the default **Run first**) changes both the pairing and column order.
Each distance is an independently selectable segment, even when two segments share a row.
Map selections scroll the corresponding row into view; Escape clears selection.
Hover still previews a segment when no selection is pinned.
**Show total so far** (the cumulative distance) sums the unrounded distances of the displayed segments and shows the result to one decimal place; displayed breaks contribute only when **Show breaks** is enabled.
Incomplete pairs use a dash for the missing distance, and boundary disagreements include a conflict label identifying the resolving strategy.

### 2.1 Upload and analysis controls

Choose a GPX file or drop exactly one file onto the upload area; both paths use the same validation and analysis pipeline.
For a file with several tracks, the selector lists track names and point counts, and analysis waits for the athlete to choose a non-empty track.
Only that track supplies coordinates, timestamps, distances and the terrain query area.
**Waypoints** and **Speed** are enabled by default. Terrain data stays off until the athlete says yes: after an own file has been analysed a dialog asks "Use terrain data?" and shows what is sent, and the button "Improve swims with terrain data" next to the status asks the same question for a sample or later. The athlete can turn it off again with "Turn terrain data off".
Strategies without usable data are reported in the status area.
Disabling the last local strategy is rejected with a message and retains the results.
Terrain can always be switched off: if it was the only enabled strategy, local speed analysis is re-enabled instead of forcing terrain back on.
Changing the file or track, or disabling terrain, cancels the pending terrain request; late replies cannot overwrite the current selection.

The GPX parser runs in a Web Worker so parsing itself does not block the page.
Analysis also runs in the worker for a selected track with more than 10,000 points.
Files with more than 50,000 points across all tracks require confirmation before analysis; cancelling retains the previous results.
More than 100 waypoints produces a warning but does not block analysis.
The status area reports analysis duration and worker usage, while the large-file notice remains visible during and after processing.
These controls require no backend; GitHub Pages serves the worker bundle alongside the app.
External Overpass response time is separate from local analysis time, and an unavailable service produces a visible error while retaining local results.

Behind these stories, the system detects segments with three strategies, which Table 1 lists.

*Table 1*: Strategies for detecting swim and run segments.

| Strategy  | Evidence                             | Needs                     |
| --------- | ------------------------------------ | ------------------------- |
| Waypoint  | `<sym>` codes or names on waypoints  | Waypoints in the GPX file |
| Speed     | Speed drops when swimming            | Timestamps on trackpoints |
| Landscape | Water or land at sampled coordinates | The terrain API           |

Under the map a **legs bar** shows the legs in order, as wide as their share of the distance, blue for a swim and green for a run (the colours of the table). Hovering or focusing a leg shows a panel with its type, number, distance and, when the file has timestamps, its duration; choosing a leg selects the segment, as in the table. Every leg is a button with a label such as "swim, leg 3, 1.30 km, 32 min 29 s", so the keyboard and a screen reader reach it (issue #94; the model is `barLegs` in `src/client/legs-bar.ts`).

The waypoint strategy is the most precise when the organiser marked the swim starts and ends.
The speed strategy works for any recorded activity, but speed is only indirect evidence.
The landscape strategy needs no extra data in the file, but it depends on OpenStreetMap and on how dense the trackpoints are.
The strategy combiner keeps, per trackpoint, the result with the highest confidence.

The system also shows aid stations, handles files with several tracks and filters GPS noise during swims; the specifications describe these features.

### 2.2 Use cases

The user stories above describe what an athlete wants; the use cases below describe the features the system offers for it.
Figure 3 shows the use cases of TigerLegs and who uses them, and Table 2 lists them with the stories and requirements behind them.

![Use case diagram: athlete and organiser with four sea-level use cases, one of which includes a fish-level use case; Overpass and Garmin Connect support two of them.](diagrams/use-cases.svg)

*Figure 3*: TigerLegs use case diagram.

The diagram uses the goal levels of Cockburn (2001).
Four use cases are at sea level: one sitting, after which the user goes away satisfied.
These are **analyse a swimrun course** (upload, map and distances together), **create paddle hieroglyphics**, **verify a designed course** (the organiser's goal) and, planned, **follow the course mid-race** on a watch (its specification is in the private repository).
One use case is at fish level, a subfunction that a sea-level use case includes: **extract swim and run segments from a GPX file**.
Analysing a course includes it, and so do the paddle notes and the verification, because both include the analysis.
Overpass and Garmin Connect appear as supporting actors, which replaces the single "Uses" arrow of the context diagram with one arrow per goal.
Use cases that are not yet built are drawn in another colour with a dashed outline.

*Table 2*: Use cases and the stories and requirements behind them.

| Use case                                            | Level | Actors             | User story                               | Requirement             |
| --------------------------------------------------- | ----- | ------------------ | ---------------------------------------- | ----------------------- |
| UC-1: Analyse a swimrun course                      | Sea   | Athlete, organiser | US-1, US-3, US-4, US-5, US-6, US-8, US-9 | Req 1, 3, 4, 5, 6, 8, 9 |
| UC-2: Create paddle hieroglyphics                   | Sea   | Athlete            | ADR-0007                                 | none yet                |
| UC-3: Verify a designed course                      | Sea   | Organiser          | none yet                                 | none yet                |
| UC-4: Follow the course mid-race (planned)          | Sea   | Athlete            | none yet                                 | Watch data field spec   |
| UC-5: Extract swim and run segments from a GPX file | Fish  | (included by UC-1) | US-2                                     | Req 2                   |

UC-1 holds the features that the specifications number as separate stories: uploading a file (US-1), the segment distances (US-3, US-5), the map (US-4), highlighting a segment (US-6), aid stations (US-8) and the choice of a track in a file with several tracks (US-9).
Highlighting and aid stations extend the map, and track selection extends the upload.
UC-2 and UC-3 include UC-1.

**Create paddle hieroglyphics.** Many swimrunners write the legs and their distances on their swim paddle, as in Figure 6. "Paddle hieroglyphics" is the title of the podcast episode [Swimrun 201: Swim Paddle Hieroglyphics](https://lowtideboyz.com/podcast/swimrun-201-swim-paddle-hieroglyphics) of the Low Tide Boyz, in which the hosts "share some of our theories for what to write down and when" (Low Tide Boyz, 2022). Not everyone writes anything down: some swimrunners prefer to know the segments by heart.
The compact table of [ADR-0007](./adr/0007-compact-segment-table-format.md) has one row per run and swim pair for this reason.

Figures 3 and 4 give a system sequence diagram for the two central goals, following Larman (2005): the system stays a black box and only the system events of the main success scenario appear, so these diagrams belong here with the requirements.
Design-level interaction diagrams, which open the black box, belong in chapter 7 once the components they show exist.

![System sequence diagram: the athlete uploads a course, optionally enables terrain which queries Overpass, and selects a segment.](diagrams/ssd-analyse-course.svg)

*Figure 4*: System sequence diagram of *Analyse a swimrun course*.

![System sequence diagram: the athlete exports the course, loads it through Garmin Connect onto the watch, and reads leg progress every GPS fix.](diagrams/ssd-follow-course.svg)

*Figure 5*: System sequence diagram of *Follow the course mid-race* (planned).
The specifications number these stories and requirements.
US-2 (waypoint classification) and US-7 (GPX round-trip integrity) are internal processing steps that no user starts: US-2 is part of UC-5, and US-7 is a quality of the file handling rather than a use case.
Accessibility (Req 10) and performance (Req 11) are quality attributes and apply to all use cases; chapter 3 covers them.

### 2.3 Example course: Vertical SwimRunMan Laffrey 2026

The Vertical SwimRunMan Laffrey 2026 is the main test course.
It starts with a swim, which is unusual: most swimruns start with a run.
Table 3 gives the segment distances as the organisers published them.

*Table 3*: Published segment distances of the Vertical SwimRunMan Laffrey 2026.

| #         | Run (km) | Swim (m) | Total so far (km) |
| --------- | -------- | -------- | ----------------- |
| 1         |          | 400      | 0.4               |
| 2         | 5.2      | 400      | 5.6               |
| 3         | 0.3      | 2200     | 6.3               |
| 4         | 1.4      | 400      | 9.9               |
| 5         | 0.2      | 600      | 10.5              |
| 6         | 6.7      | 1000     | 17.8              |
| 7         | 4.9      | 1100     | 23.7              |
| 8         | 6.1      |          | 29.1              |
| **Total** | 24.8     | 6100     | 30.9              |

The test file is `test-data/vertical_swimrunman_2026-22910326-1781510068-71.gpx`.
On a comparable Laffrey file the system measured 24.7 km of running and 6250 m of swimming, so its swim total is 150 m longer than the published one.
The cause is not yet known.

Athletes write the numbers on a paddle or wristband, so a table with one row per swim and run pair is easier to copy ([ADR-0007](./adr/0007-compact-segment-table-format.md)).
Table 4 shows the same course in that form, with the swim first.

*Table 4*: The same course as swim and run pairs, swim first.

| #         | Swim (m) | Run (km) |
| --------- | -------- | -------- |
| 1         | 400      | 5.2      |
| 2         | 400      | 0.3      |
| 3         | 2200     | 1.4      |
| 4         | 400      | 0.2      |
| 5         | 600      | 6.7      |
| 6         | 1000     | 4.9      |
| 7         | 1100     | 6.1      |
| **Total** | 6100     | 24.8     |

A course that starts with a run would show the run first by default, and a toggle would swap the order.
Figure 6 shows the paddles that the organisers published for this course.

![Swimrun paddles with segment distances](../assets/swimrun-paddles-laffrey-vertical-2026.png#small)

*Figure 6*: Swimrun paddles with the segment distances of the Laffrey course.

## 3. Quality attributes

This chapter lists the qualities that matter most, so that you can judge a design choice against them.

The qualities are named after ISO/IEC 25010:2023, the product quality model of the SQuaRE series of standards, which gives nine characteristics, each with sub-characteristics (ISO/IEC, 2023; Starke, 2023).
We chose it over FURPS+ because its sub-characteristics make each quality more concrete, so that "privacy" becomes a property that can be named and checked (confidentiality), and because it is an ISO standard.
Table 5 lists the qualities that matter for TigerLegs, with the characteristic and the sub-characteristic that each falls under.
Characteristics that the table does not list, such as safety, have no requirement of their own for now.

*Table 5*: Quality attributes of TigerLegs by ISO/IEC 25010:2023.

| Quality attribute            | Characteristic         | Sub-characteristic     | What it means for TigerLegs                                                                                                                                                 |
| ---------------------------- | ---------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy                      | Security               | Confidentiality        | The browser analyses the GPX file and does not upload it, because location data is personal data ([ADR-0004](./adr/0004-host-deno-backend-on-eu-vps.md)).                   |
| Responsiveness               | Performance efficiency | Time behaviour         | A typical file is analysed in under five seconds ([ADR-0003](./adr/0003-gpx-analysis-execution-location.md)).                                                               |
| Accuracy                     | Functional suitability | Functional correctness | Segment distances match the published distances (see the note below).                                                                                                       |
| Accessibility                | Interaction capability | Inclusivity            | The specifications set accessibility requirements (Requirement 10). In the 2023 edition accessibility is split into inclusivity and user assistance (Starke, 2023).         |
| Internationalization         | Flexibility            | Adaptability           | The pages, the chat and the training week follow the language of the visitor in English, Dutch, French and German; texts are data ([ADR-0017](./adr/0017-localisation.md)). |
| Installability               | Flexibility            | Installability         | The site can be installed as an app, without a service worker ([ADR-0021](./adr/0021-installable-app-pwa.md)).                                                              |
| Interoperability             | Compatibility          | Interoperability       | GPX, FIT and TCX files go in; the chat events follow AG-UI ([ADR-0019](./adr/0019-agentic-ui-with-ag-ui-and-a2ui.md)).                                                      |
| Availability                 | Reliability            | Availability           | The site is static and works without the optional back end ([ADR-0013](./adr/0013-back-end-is-optional.md)).                                                                |
| Testability                  | Maintainability        | Testability            | Property-based tests cover the analysis and the API validation; browser tests cover the pages.                                                                              |
| Resistance to prompt attacks | Security               | Resistance             | Planned: the chat stays on topic and resists prompt injection (issue #136).                                                                                                 |

ISO/IEC 25010 has no sub-characteristic called internationalization or localization.
We file it under adaptability, which the standard describes as adjusting to different operating or usage environments (Starke, n.d.); that placement is our reading, not the standard's.

Accuracy deserves a note: on the Vertical SwimRunMan test file the system finds 14 segments, 24.7 km of running and 6250 m of swimming, against 24.8 km and 6100 m published.
The swims come out 50 to 150 m longer than published.
The cause is not yet known; waypoint placement is a hypothesis.

### 3.1 Sampling gap on sparse tracks

The landscape strategy asks the terrain API about a sample of the trackpoints.
`sampleCoordinates` picks existing trackpoints and does not interpolate.
The *gap* between two consecutive samples is therefore at most the sampling interval plus the largest step between two trackpoints.

A *sparse track* has trackpoints that lie far apart, so its gap is large and a short swim can fall between two samples.
The property test "Property 17.3" in `test/client/landscape-client.test.ts` checks this bound.
It first asserted a maximum of twice the interval, which was wrong for sparse tracks, and now asserts the interval plus the largest step.
Interpolating between trackpoints would give a guaranteed maximum gap; the team has not decided on that yet.

The problem resembles the Nyquist–Shannon sampling idea: you can only detect a feature if you sample more densely than the feature is long.
This guidebook gives no exact factor, because it has no verified source for one.

## 4. Constraints

This chapter lists the choices that the team did not make freely.

The following constraints apply:

- The front end, the back end, the tests and the build tasks run on Node.js with TypeScript and npm ([ADR-0014](./adr/0014-back-end-technology.md); [ADR-0002](./adr/0002-use-deno-with-typescript.md), which chose Deno, is superseded). Browser and server share code: the modules listed in `tsconfig.shared.json` must load under both.
- The system uses an open-source GIS stack: OpenStreetMap, Leaflet and custom Haversine code ([ADR-0006](./adr/0006-open-source-gis-stack.md)).
- The backend runs on a VPS in the EU, because location data is personal data under GDPR ([ADR-0004](./adr/0004-host-deno-backend-on-eu-vps.md)).
- GPX files can be up to 10 MB with up to 50,000 trackpoints ([ADR-0003](./adr/0003-gpx-analysis-execution-location.md)).
- A planned Garmin Connect IQ data field shapes the data the web app must export. The watch app would be written in Monkey C with the Connect IQ SDK, and during a race it would show the remaining and total distance of the current segment, the segment number out of the total (for example 3/15) and whether it is a swim or a run. The web app must therefore export segments in a format the watch can import, such as a FIT course or a JSON file loaded through Garmin Connect.

## 5. Principles

This chapter lists the rules that guide design choices when no constraint decides.

- **Analyse on the client.** The server proxies terrain data and nothing more.
- **Privacy by design.** Privacy is a design rule, not a setting added later (Cavoukian, 2011). Concretely: (1) the GPX file is analysed in the browser and never uploaded; (2) the default is the most private mode, speed-only analysis with no network call about the track; (3) terrain data is opt-in, behind a toggle that warns the user before anything is sent; (4) what is sent is minimal and coarse, a bounding box snapped outward to a grid of about 5 km (`BBOX_GRID_DEG` in `src/client/water.ts`), never the trackpoints, and the device location is never read; (5) the third party that receives the request (Overpass) also sees the IP address, and the interface says so; (6) no real accounts and no cookies exist, and the only stored values are the language choice in `localStorage` and the flag of the prototype's fake login in `sessionStorage` (see "Fake it till you make it"). Since 30 November 2026 (ADR-0026, issue #11): cookieless usage analytics with Umami Cloud in its EU region. Its tracker does not use cookies (Umami, n.d.-a), runs only on the production domain and is off when the browser sends Do Not Track. The Umami server receives each request and therefore the IP address of the visitor, and the documentation that we read does not say what Umami keeps of it, so this guidebook does not yet call the data anonymous. A bounding box still reveals roughly where the track is, because it comes from the track. A bigger margin would not change that, so the opt-in and the coarse grid carry the protection.
- **One source of truth for configuration.** Ports and origins live in `src/server/config.ts`, so changing a port touches one line.
- **Use the domain language.** Names in code follow the glossary in Appendix A.
- **Navigate with links, not buttons.** Every page shares a header menu with links to *Extractorrr* (with the tiger growl) and *About*, and the current page is marked. Pages have no "back to" buttons. Buttons trigger actions on the current page, links move between pages.
- **Fake it till you make it.** Before building an expensive feature, we may show a believable prototype of it to see whether anyone cares (a fake-door test). Today the chatbot (section 7.2) answers a fixed FAQ, the profile page (section 7.3) has a fake login with one static profile, and the training week (section 7.5) rearranges a hardcoded week without a server. Rules: a fake is labelled as a prototype in the interface, it never collects real personal data, it hides behind a replaceable interface so the real implementation drops in later, and we measure its usage (planned, issue #11) before deciding to build the real thing.
- **Scroll-linked effects never hijack scrolling.** Visual effects may follow the scroll position, but the page always scrolls natively and the effect is decoration only (see section 7.1). Content stays readable without it.
- **Show system status.** Whenever the system is working and the user waits, the interface shows it. This is Nielsen's first usability heuristic, *visibility of system status* (Nielsen, 1994). In the chat it takes the form of a *typing indicator* (section 7.2). The indicator is also announced to screen readers, and it does not animate for people who prefer reduced motion.
- **Document decisions.** Significant choices get an ADR, and the team writes documentation in English.
- **User stories are about the users of the app.** The role in a user story is a person who uses TigerLegs, such as the swimrunner or the owner of a course, and never a developer, a maintainer or another stakeholder in the project: "the roles are about the *creators* of the system, not its *users*. Users of a system don't care about the problems of the system's creators; such stories are not Valuable to them" (Wake, 2012). Work that no user can see (a build step, a refactoring, a specification) is not a user story: it is a task in an issue, or part of the Definition of Done. A story states a benefit for the user, not a deliverable for the team ("As a maintainer, I want a specification" is not a story).
- **Qualities are written as quality attribute scenarios, with a measure.** A statement like "the system is fast" or "the system is accessible" cannot be tested: "It is meaningless to say that a system will be modifiable. Every system is modifiable with respect to one set of changes and not modifiable with respect to another" (Bass et al., 2003, section 4.3). A quality attribute scenario has six parts: a source of the stimulus, the stimulus, the environment, the artifact, the response and a response measure, "so that the requirement can be tested" (Bass et al., 2003, section 4.3). Given, When, Then fits what a user does and sees, and stays the format for features, including a quality that the user notices (a playback that does not stutter is a feature with a measure). The other qualities (privacy, portability, maintainability, accessibility of the whole app) are written as scenarios in the quality attributes chapter (chapter 3) and in the spec of a feature. Gilb's Planguage is another format for the same need, with a scale and a meter for every quality (Gilb, 2005); it is not used here yet.

### 5.1 Documentation approach

This project writes its documentation next to the code and keeps it current as part of the work.
It starts from the README, as Preston-Werner (2010) describes in *Readme Driven Development*: "Write your Readme first." His reason: "Until you've written about your software, you have no idea what you'll be coding." He also separates it from Documentation Driven Development, which is more than a README.
The README of this project described the tool before it existed, so what remains is keeping it true.

Theunissen et al. (2022a) study documentation in *continuous software development*, which they define as covering "the values, principles, practices, processes, and tools from Agile, Lean, and DevOps" (p. 2). Their paper does not use the term *continuous documentation*; we use it as our own shorthand for documenting in that setting, next to the code and in the same change as the behaviour.
They start from what their earlier studies observed, which fits this project: "developers do not want to write, others do not want to read, but having no documentation at all is not an option" (Theunissen et al., 2022a, p. 2). They describe three approaches to keep knowledge from vaporizing (the abstract calls the second *Executable Knowledge*, the text *Executable Documentation*):

- **Just Enough Upfront.** Write down what must be known to start and to complete a design, and no more. Here these are this guidebook, the architecture decision records and the specs: "What is missing, however, are descriptions and decisions" in the source code, which is the "single source of truth" (Theunissen et al., 2022a, p. 14), and documentation inside the source code "is not reliable because this can easily be out-of-sync" (pp. 14–15), so the decisions go into ADRs.
- **Executable Documentation.** "Traditionally written documentation is hard to keep up-to-date with the actual code", but "the human-readable specifications can be executed, so the document itself can be verified, validated, and tested", with tools such as Cucumber (Theunissen et al., 2022a, p. 7). This is why the acceptance criteria of an issue are Given, When, Then lines that run as Gherkin features, and why tests check that the guidebook headings are numbered and that the Definition of Done in the templates matches its document. The features run with playwright-bdd on the Playwright runner ([ADR-0018](./adr/0018-acceptance-tests-with-gherkin-and-playwright-bdd.md)); Cucumber.js, the JavaScript implementation of Cucumber, runs the same Gherkin and is the alternative, at the price of a second test runner and browser setup, which the ADR gives as the reason not to start with it.
- **Automated Text Analytics** (text mining and deep learning to retrieve decisions from distributed tools such as commit messages) is less relevant here, because every significant decision is stored in an ADR and does not have to be dug out of the history. The commit message still carries the *why*: its title says what changed and its body says briefly why, so that the history explains itself (AGENTS.md).

The earlier mapping study of the same authors gives the reason to write knowledge down: "knowledge transfer is hindered when knowledge about the software product, ... remains implicit in the minds of developers" (Theunissen et al., 2022b). So we make it explicit, in a software guidebook with C4 diagrams (Brown, 2026) in the repository, kept in line with the software in the same change, and we use AI assistants to write, check and update it, with the rules for them in AGENTS.md.

Page numbers of Theunissen et al. (2022a) are those of the preprint.

### 5.2 Documentation for people and for AI co-developers

This project is documented for two kinds of readers: the developers and students who work on it, and the AI assistants that work with them as co-developers. Both read the same facts, so the facts live once.

- **One source for the instructions to agents.** `AGENTS.md` holds the working agreements for every agent (Claude Code, GitHub Copilot, Codex); the files of the tools only point to it. A person reads the same file to learn how the project works.
- **The explanation stays with the code.** The README, this guidebook and the ADRs are Markdown in the repository, so that an assistant reads them as plain text, and a change to the software and to its documents is one change (section 5.1).
- **Claims have sources.** An assistant must give a quote or a reference for a factual claim and say so when it has none (`AGENTS.md`), which is also what a reader needs to check a statement.
- **What and why.** A commit says what changed in its title and why in its body, for a person who reads the history and for an assistant that has to continue the work.
- **A person decides.** An assistant proposes and checks; commits, pushes and merges happen on request (`AGENTS.md`).

The agentic user interface (the assistant in the app) follows the same idea in the other direction: the assistant talks to the page over an open protocol, AG-UI, and a catalog of approved components decides what it may show (see the section on agentic UI in chapter 7).

Table 6 lists the documents and the question each one answers.

*Table 6*: Documents and the questions they answer.

| Document                      | Where                    | What it shows                                                       |
| ----------------------------- | ------------------------ | ------------------------------------------------------------------- |
| README                        | The repository (private) | What the tool is and how to run it                                  |
| Software guidebook            | this file                | Context, structure, domain model and glossary                       |
| Architecture decision records | [docs/adr/](./adr/)      | Why we chose a design, and what we rejected                         |
| Specifications                | The repository (private) | Kiro and Spec Kit specs: requirements, design and tasks per feature |
| Source code and tests         | The repository (private) | What the system does, in executable form                            |

The first four documents explain what, how and why, while the code and tests are the only part that is guaranteed to be current.

The source code also explains itself, in the spirit of literate programming.
Knuth (1984) wanted programs written as essays, with prose and code woven into one source.
We keep prose and code in separate files and use names, types and tests to make the code readable, which is closer to self-documenting code than to Knuth's method.

## 6. Software architecture

This chapter shows the structure of the system in three levels: containers (6.1), components (6.2) and the domain model (6.3).

### 6.1 Containers

Figure 7 shows the two containers and how they communicate.

![Container diagram: the browser app talks to the Node.js backend, which uses a disk cache and the Overpass API.](diagrams/container.svg)

*Figure 7*: C4 container diagram.

The browser app does the analysis and draws the map. Astro generates static HTML during the build; React owns the interactive extractor. GitHub Pages serves the resulting assets without a runtime application backend. The current Pages app requests terrain directly from Overpass only after opt-in.

The diagram also shows the optional Node.js terrain API, not a requirement of the Pages deployment. That API checks the `Origin` header on every API route except the health check and caches terrain answers on disk. The Astro development server uses port 8123; run the optional API separately if testing it, rather than starting both on the same port.

The dashed watch data field is planned, not built.
It would build on the Connect IQ SDK and its Monkey C language; Garmin's developer documentation explains the app types and the simulator (Garmin, n.d.-a).
It stays a container inside the TigerLegs system rather than a system of its own: in C4 terms a container is a separately deployable unit of one system, and the data field is deployed separately (through the Connect IQ store) but belongs to the same product, team and course model.
Garmin Connect appears as an external system, like Overpass, because it only transports the exported course to the watch.
A separate guidebook or a system landscape diagram becomes worthwhile only if a part grows into its own system with its own team or release cycle, for example the accounts backend of roadmap M9.

### 6.2 Components

Figure 8 shows the components of the browser app and how they depend on each other.
Table 7 lists each component and the file that holds it.

![Component diagram of the browser app: the UI uses the parser, the analysis and the segment builder; the analysis runs three strategies and the combiner.](diagrams/component.svg)

*Figure 8*: C4 component diagram of the browser app.

*Table 7*: Components of the browser app.

| Component          | File                                                                | Responsibility                                |
| ------------------ | ------------------------------------------------------------------- | --------------------------------------------- |
| GPX parser         | `src/client/gpx-parser.ts`                                          | Turns GPX text into `GPXData`                 |
| Waypoint strategy  | `src/client/waypoint-classifier.ts`                                 | Finds segments from `<sym>` codes or names    |
| Speed strategy     | `src/client/speed-analyzer.ts`                                      | Finds segments from speed changes             |
| Landscape strategy | `src/client/landscape-client.ts`                                    | Finds segments from terrain at sampled points |
| Strategy combiner  | `src/client/strategy-combiner.ts`                                   | Picks the best strategy per trackpoint        |
| Analysis           | `src/client/analyze.ts`                                             | Runs the pipeline and adds distances          |
| Segment builder    | `src/client/segment-builder.ts`                                     | Totals, rounding and paired table rows        |
| UI                 | `src/components/Extractor.tsx`, `CourseMap.tsx`, `SegmentTable.tsx` | React upload, map, table and highlighting     |

The analysis component is the entry point for the UI: it runs the strategies that apply, combines them and computes each segment's distance.
The current page skips the landscape strategy, because it needs the backend.
The combiner leaves `distanceKm` at 0; the analysis component fills it in.

### 6.3 Domain model

Figure 9 shows the main domain types, which `src/shared/types.ts` defines.

```mermaid
classDiagram
    GPXData "1" o-- "*" Waypoint
    GPXData "1" o-- "*" Track
    Track "1" o-- "*" Trackpoint
    Strategy ..> GPXData : reads
    Strategy ..> StrategyResult : produces
    StrategyResult "1" o-- "*" Segment
    Segment "1" --> "1..*" Trackpoint : covers
    DisplaySegmentPair "1" o-- "0..2" Segment
```

*Figure 9*: Domain model.

A GPX file holds tracks and waypoints, and a track holds trackpoints.
A strategy reads the file and produces segments, each covering consecutive trackpoints and labelled swim, run or unclassified.
A `DisplaySegmentPair` groups a run and a swim for the compact table.
The planned watch data field adds two runtime types to this model: a `LegProgress` that tracks the current leg and its remaining distance, and a transition detector with hysteresis, so that one noisy GPS fix near a transition cannot advance and regress the leg repeatedly (requirement FR-004 of the watch data field specification).
Appendix A defines each term.

### 6.4 Chat domain model

Figure 10 shows the concepts of the prototype chatbot, separate from the course model above.

```mermaid
classDiagram
    FaqCatalog "1" o-- "*" Question
    FaqCatalog "1" --> "1" Language : written in
    FaqCatalog "1" --> "1" Fallback
    Question "1" --> "1" StaticAnswer
    StaticAnswer "1" *-- "1" BriefAnswer
    StaticAnswer "1" *-- "0..1" More
    Question ..> DynamicAnswer : free text (planned)
    ChatAgent <|.. FaqAgent
    ChatAgent <|.. LlmAgent : planned
    FaqAgent ..> FaqCatalog : loads
    FaqAgent ..> Fallback : replies with
    LlmAgent ..> DynamicAnswer : produces
```

*Figure 10*: Chat domain model.

A *question* is a clickable label or free text. The FAQ catalog holds one question per label, each with a static answer: a brief answer, and optionally *more*, which the user asks for with the *Tell me more* follow-up.
There is one catalog per language. Free text gets the fallback today, and a dynamic answer from an LLM agent later. Both agent kinds sit behind the `ChatAgent` interface.

### 6.5 Terrain data paths

Figure 11 shows where the water data comes from and how the optional back end and the planned premium service fit in.

```plantuml
@startuml overpass-architecture
!include <C4/C4_Container>

title Terrain data paths: browser, optional back end and Overpass

AddElementTag("planned", $bgColor="#7a7a7a", $borderStyle="dashed", $legendText="planned (roadmap M12)")
AddElementTag("dev", $bgColor="#4a7c59", $legendText="development only")

Person(athlete, "Athlete")
Person(developer, "Developer", "Records test fixtures")

System_Boundary(tigerlegs, "TigerLegs") {
  Container(browser, "Browser app", "TypeScript, Leaflet", "Analyses the GPX file in a Web Worker. queryOverpass retries a busy server with exponential backoff (1, 2, 4 s)")
  ContainerDb(areaCache, "Area cache", "Cache API in the browser, 7 days", "Overpass answers per coarse bounding box; public map data only")
  Container(backend, "Back end API", "Node.js, Docker container", "Optional. A terrain proxy today, premium features later. The front end works without it")
  ContainerDb(terrainCache, "Terrain cache", "Files on disk", "Cached Overpass answers on the server")
  Container(ownOverpass, "Own Overpass server", "Docker container, EU VPS", "Quality of service for paying users: no rate limits, own regions", $tags="planned")
  Container(localOverpass, "Local Overpass server", "wiktorn/overpass-api, Docker Compose profile 'overpass'", "http://127.0.0.1:8081, data in overpass-data/ (git-ignored)", $tags="dev")
}

System_Ext(publicOverpass, "Public Overpass servers", "overpass-api.de and two mirrors; free, shared, often busy")
System_Ext(geofabrik, "Geofabrik", "Regional OpenStreetMap extracts as PBF files")

Rel(athlete, browser, "Uses")
Rel(browser, areaCache, "Reads first, writes after a query")
Rel(browser, publicOverpass, "Water query for the bounding box", "HTTPS POST, Overpass QL")
Rel(browser, backend, "Premium: terrain and saved courses", "REST, JSON", $tags="planned")
Rel(backend, terrainCache, "Reads and writes")
Rel(backend, ownOverpass, "Queries", "HTTP", $tags="planned")
Rel(backend, publicOverpass, "Falls back to", "HTTPS")
Rel(geofabrik, ownOverpass, "PBF extract, import and updates", $tags="planned")
Rel(geofabrik, localOverpass, "PBF extract, one-time download and import", $tags="dev")
Rel(developer, localOverpass, "Records fixtures with curl", "HTTP", $tags="dev")
Rel(backend, localOverpass, "OVERPASS_API_URL in development", "HTTP", $tags="dev")

SHOW_LEGEND()
@enduml
```

*Figure 11*: Terrain data paths: browser, optional back end and Overpass. The diagram is the PlantUML block below (C4-PlantUML); the Markdown preview, the site and `deno task diagrams` all draw it from that text.

The free path needs no back end: the browser asks a public Overpass server for the water around the track, retries a busy server with exponential backoff, tries the next mirror, and keeps the answer in an area cache for a week.
The query area is a coarse bounding box, so the request reveals the neighbourhood of the track and not the track itself.
The back end is optional ([ADR-0013](./adr/0013-back-end-is-optional.md)); the planned premium service adds our own Overpass server behind it, with a quality of service the public servers cannot give (roadmap M12).
For development a local Overpass container runs from the same `docker-compose.yml` (profile `overpass`), filled once from a Geofabrik extract; see [local-overpass.md](./local-overpass.md).
Overpass speaks plain HTTP with a query in Overpass QL, so the front end and back end can be written in any language; the language choice, Node.js with TypeScript, is recorded in [ADR-0014](./adr/0014-back-end-technology.md).

### 6.6 Stored domain model (planned)

Nothing in this section exists in code yet: the prototype keeps every file and plan in the browser, and the back end is optional ([ADR-0013](./adr/0013-back-end-is-optional.md)).
It records the concepts the back end will store, so that the extractor page, the training page and the data layer ([ADR-0016](./adr/0016-data-access-layer.md)) are built on the same words.
Figure 12 shows the concepts grouped into aggregates (section 7.6); a dashed arrow between two aggregates is a reference by id, never a contained object.

```plantuml
@startuml domain-model-stored
title Stored domain model: aggregates and the references between them (planned)
skinparam classAttributeIconSize 0
skinparam packageStyle rectangle
hide empty members

package "Athlete" {
  class Athlete <<root>> {
    display name
    language
    units
  }
  class IntensityProfile <<value>> {
    run threshold pace
    swim critical speed
    maximum heart rate
  }
  Athlete *-- "0..1" IntensityProfile
}

package "Swimrun group" {
  class SwimrunGroup <<root>> {
    name
    kind: duo | team | training group
  }
  class Membership <<value>> {
    role: member | admin | coach
    joined on
  }
  SwimrunGroup *-- "2..*" Membership
}

package "Course (idealized track)" {
  class Course <<root>> {
    name
    visibility
  }
  class CourseVariant <<entity>> {
    name
    description
    canonical
    valid for: editions, months
  }
  class CourseLine <<value>> {
    positions, no time
  }
  class Leg <<value>> {
    kind: swim | run
    distance
  }
  Course *-- "1..*" CourseVariant
  CourseVariant *-- "1" CourseLine
  CourseVariant *-- "1..*" Leg
}

package "Recording (carried-out track)" {
  class Recording <<root>> {
    started at
    source
    visibility
  }
  class Trace <<value>> {
    positions with time
    optional speed, heart rate
  }
  class RecordedSegment <<value>> {
    kind: swim | run
    distance, duration
  }
  class ExternalRef <<value>> {
    provider
    external id
  }
  Recording *-- "1" Trace
  Recording *-- "0..*" RecordedSegment
  Recording *-- "0..1" ExternalRef
}

package "Training plan" {
  class TrainingPlan <<root>> {
    period
    status: draft | approved
  }
  class PlanLevers <<value>> {
    runs, swims, strength, mobility per week
  }
  class GoalEvent <<entity>> {
    name, date
    priority: A | B | C
  }
  class TrainingBlock <<value>> {
    length: 3 | 4 | 5 weeks
    ends in a recovery week
  }
  class WeekPlan <<value>> {
    phase: base | build | recovery | peak | taper
    focus: mileage | speed | strength | swimrun
  }
  TrainingPlan *-- "1" PlanLevers
  TrainingPlan *-- "1..*" GoalEvent
  TrainingPlan *-- "1..*" TrainingBlock
  TrainingBlock *-- "3..5" WeekPlan
}

package "Planned session" {
  class PlannedSession <<root>> {
    date
    discipline: swim | run | swimrun | strength | mobility
    subtype (depends on the discipline)
    focus: easy | long | speed | recovery
    basis: time (default) | distance
    target: minutes or metres, by the basis
    title, description
    status: planned | done | skipped
    origin: generated | hardcoded | imported
  }
  class WorkoutStep <<value>> {
    role: warm-up | work | rest | cool-down | repeat
    duration: time | distance | open
    intensity target
    repeat count (role repeat only)
  }
  class ExecutedActivityRef <<value>> {
    provider: strava | garmin | polar | recording
    external id (a recording id for our own)
  }
  class Adherence <<value>> {
    planned and actual duration
    planned and actual distance
    compliance
    computed at
  }
  PlannedSession *-- "0..*" WorkoutStep : structure
  WorkoutStep o-- "0..*" WorkoutStep : repeats
  PlannedSession *-- "0..1" ExecutedActivityRef : executed as
  PlannedSession *-- "0..1" Adherence
}

Membership ..> Athlete : by id
Course ..> Athlete : owner, by id (private only)
Recording ..> Athlete : owner, by id
Recording ..> Course : followed, by id (optional)
Recording ..> SwimrunGroup : shared with, by id
TrainingPlan ..> Athlete : for, by id
TrainingPlan ..> Athlete : approved by coach, by id
GoalEvent ..> Course : by id (optional)
PlannedSession ..> TrainingPlan : belongs to, by id
@enduml
```

*Figure 12*: Stored domain model: aggregates and the references between them (planned). The diagram is the PlantUML block below.

The words, as the extractor and training pages need them:

- A **course** is an idealized track: a line and its legs, each leg a swim or a run, with no athlete, no time, no speed and no heart rate.
  The extractor shows a course when it loads an official GPX file.
- A **recording** is a carried-out track: an athlete's GPX or FIT file with time and, when the device recorded it, speed and heart rate. The swim and run segments detected on it belong to it. The GPX file of an executed training is a recording once the athlete saves it from the extractor; saving is the athlete's choice and we do not sync or keep a training log.
- In the interface a course is a *track* and its variants are *track variants*; in the model and the code they are `Course` and `CourseVariant`, because `Track` already means one recorded line in a GPX file (`src/shared/types.ts`). A rename is possible if that reads better.
- The extractor page treats both as "a GPX file". A sample such as the Rondje Eilanden file is a recording of one athlete with heart rate, cadence and power stripped (`test-data/README.md`); that stripping is how a course is made from a recording.
- A course has **variants**: one way of doing it, with a description and its own typical GPX line. Race day and training, high and low water, and the water bird breeding season (from April to June some islands are avoided for the sake of nature) are variants. A variant can be valid only for some editions or months: the breeding season is a period of months, and courses change from year to year. Exactly one variant is the **canonical** one, the main way of doing the course: for Het Rondje Eilanden that is the race day recording of 2025, and its first other variant is the *lintjes opruimen* recording of 2026 (clearing the ribbons after the event, missing the part from island 3 to 5). The extractor marks the canonical variant "Main variant" and a canonical variant always has a GPX file. The extractor lists them per course: Het Rondje Eilanden has *race day* (the race starts with swim A of about 400 m along the island, because the island is full of people on race day) and *training* (swim A is run instead), and Rhederlaag has the recording as swum, high water, low water and the breeding season. Only the variants whose typical GPX file exists can be loaded; the others are announced as "GPX to be added".
- A **track edit** is the set of verdicts and moved transition points that the athlete or the owner chose for a recording: data next to the recording, and the GPX file that was loaded does not change; an edited copy can be exported. What the points and verdicts mean is in section 6.7.
- A **swimrun group** is a set of athletes: a duo, a team or a larger training group.
- A **training plan** leads to goal events: one A event and B or C events before it (roadmap M10). Its **planned sessions** are what the training page shows, and a session can have a structure of steps for intervals, intensity and rest. We do not build a training log: Strava, Garmin and Polar are dedicated platforms for executed training, so a session points at the activity there, or at a recording the athlete saved, and keeps a small adherence snapshot.
- A **session template** is what to do in a session, without a date or a status; a **planned session** is a session template placed on a date. The word is *session* in the interface and in the model, and not *training* (the owner chose *session template*). A session template has a discipline and, below it, a subtype: for a run trail, road or mixed; for a swim open water or pool; for strength with weight or body mass; for mobility static or dynamic; a swimrun has none. Next to that it has a focus (easy, long, speed or recovery), a **basis** and a target. Time is the default basis: the target is minutes. On the distance basis the target is metres. The athlete edits the target on the detail screen, never both at once.
- A session with **intervals** has a structure of steps. A *repeat* step has a repeat count and holds the steps that are repeated: a work step (a distance or a time, with an intensity) and a rest step (a time, or a distance at an easy pace) between the repetitions. Six times 400 m with 90 seconds rest is one repeat step with count 6, holding a work step of 400 m and a rest step of 90 seconds.
- A **training block** is 3, 4 or 5 weeks, each a **week plan** with a phase (base, build, recovery, peak or taper) and a focus (mileage, speed, strength or swimrun); its last week is a recovery week (issue #85). Only the current block holds sessions; the weeks up to a goal race carry only their phase and focus (issue #87).
- **Recovery** is not stored. It is derived from discipline, focus and duration or distance, per discipline group (swim, run, strength), and shown as bars along the week. A session on a sports rest day and a hard session within the recovery of the same group are warnings that are computed, not data.

Aggregates, their invariants, and what is allowed to be eventually consistent:

- **Athlete** is personal data. Erasing an athlete is a use case that must reach the other aggregates (section 7.6), through events and not through a database cascade across aggregates.
- **Swimrun group.** Members are references by id with a role. Inside the group it holds at once: a duo has exactly two members, a group has at least one admin, and no athlete is a member twice. When an athlete is erased the membership is removed eventually, because group and athlete are different aggregates.
- **Course.** A course has exactly one canonical variant. Legs of a variant are ordered, contiguous and cover the line from start to end, and their distances add up to the length of the line within a tolerance. A course holds no personal data: no time, no sensor data, and no athlete unless it is a private course.
- **Recording** is personal data and private by default. Its segments are ordered, do not overlap and point at existing positions of the trace, and it always has an owner.
- **Training plan.** It holds one A event, every B or C event lies before it, and a plan the athlete sees is approved (a draft needs explicit approval, roadmap M10).
- **Planned session** is its own aggregate and not a part of the plan. Its status is planned, done or skipped: done means linked to an executed activity or ticked by the athlete, skipped is ticked by the athlete. It holds at most one reference to an executed activity (a provider and an external id, or the id of a saved recording; the session holds no trace itself) and at most one adherence snapshot, which exists only when a reference does or the athlete entered it. Its steps must be valid (a repeat has at least one repetition, a step has a duration or is open). Its subtype must belong to its discipline (a swim has no trail subtype), its target matches its basis, and a week plan has the phase recovery as the last week of a block. The balance between runs and swims in a week is advice ("plan warnings", spec 003) and not an invariant, so moving one session never locks the plan and two edits to different sessions do not conflict.

Decisions behind the model, each of which can be reversed in the data-layer ADR:

1. **The trace and the course line are one value each, not a row per position.** The Rondje Eilanden sample alone has 4,491 positions, and an ORM that loads and saves an aggregate as a whole would then rewrite thousands of rows for one change. A value stored as one column (a PostGIS line, or JSON) keeps the aggregate small.
2. **A course made from a recording keeps no reference to the recording.** That way erasing the recording does not touch the course, at the price of losing the trail from course to origin. The course carries a source text and attribution instead.
3. **Planned sessions are separate from the plan**, for the reason above: advice is not an invariant, and a plan of a year has hundreds of sessions.
4. **Goal events live inside the plan.** A shared event aggregate (an ÖTILLÖ race that many athletes aim at) is possible later; see the open questions.
5. **The structure of a session is a tree of steps** (a repeat contains steps), flattened when exported.
6. **No training log of our own.** Comparing a planned with an executed session is better done by dedicated services, so a planned session holds a reference to the executed activity (`ExecutedActivityRef`) and a high-level `Adherence` snapshot, and no trace or sensor data. The reference points at the platform that recorded it, or at a recording the athlete saved from the GPX of that training, which is then personal data under the erasure rule for athletes (above).
7. **Timestamps in a course are kept.** The speed analysis needs them to tell swimming from running. Two refinements are open: shifting the clock so that every course starts at the same fixed time, and keeping the date as separate metadata of the variant. The date stays because it identifies the edition: courses change between editions, and an edition means something to people. The Rügen sample is from 16 May 2026. As the owner recalls it (not yet sourced), the first Ötillö Rügen, in 2025, still had the big swim crossing, and it was changed after the second edition because of a government restriction; which edition the sample shows, and whether its track has the crossing, is still to be checked.

What the structure maps to. Garmin's FIT workout file "must contain a File Id message, a Workout message, and one or more Workout Step messages"; a step has a duration type and value, a target type and value and an intensity ("Active", "Rest", "Warmup", "Cooldown", "Recovery", "Interval" or "Other"), and a repeat block is a step placed after the steps to repeat, with the index of the first step and the number of repetitions (Garmin, n.d.-b).
Our roles (warm-up, work, rest, cool-down) map onto those intensities, and the tree becomes the flat list with a repeat step on export.

Import and export are not part of the model: they are importers and exporters at the edge (section 7.7).
An activity importer turns a GPX, FIT or TCX file into a recording, and a workout exporter turns a planned session into a FIT workout file or, as in the specification of the training month planner, an iCalendar event.
What the three services offer is not yet verified; the following comes from search summaries and the Garmin FIT page, and is to be checked in the services' own documentation before it is relied on:

- **Garmin.** The FIT file formats are documented (Garmin, n.d.-b). Pushing a structured workout straight to a watch goes through the Garmin Connect Training API, which a third-party report describes as open to approved business partners only (personal access is read-only) and the developer program as currently on hold. So the realistic first path is a file that the athlete loads herself, if Garmin's apps accept it (to check).
- **Polar.** The AccessLink API gives read access to exercises with FIT and GPX export; we found no way to upload a structured workout through it.
- **Adherence and the terms of the services.** Roadmap M11 notes that Strava's API agreement restricts showing a user's data to anyone but that user. An adherence figure derived from a Strava activity and shown to a coach may therefore not be allowed; to check against the agreement before it is built. What Garmin calculates as adherence, and whether any service exposes it through an API, is not yet known either; until then the snapshot can be entered by the athlete or computed in the browser.
- **Strava.** It accepts FIT, TCX and GPX uploads and exports activities as GPX or TCX; we found no planned workouts in its API. Its terms restrict showing a user's data to others and the use of API data for training models (roadmap M11).

Open questions:

1. May a course be made from a recording of an athlete, and how much of the start and end must be trimmed so that it does not reveal a home address?
2. Which GPX files are the typical line of each variant that has none yet, and which variant is the existing Rhederlaag recording (its water level is not noted) and is it the canonical one? Variants and the canonical variant are part of the model and the code from the first version; the missing files are the TODO list of #80.
3. Is a goal event part of one plan, or a shared event that plans refer to by id?
4. Is a coach a role in a group, or a relation between two athletes?
5. Is the login account the same aggregate as the athlete profile?
6. Which adherence figures do we keep (compliance in percent, planned against actual duration and distance), who may see them (the athlete only, or the coach too), and where do they come from when no service may give them to us?
7. Does a planned session hold its session template as a copy of its fields, so that a later change to a template does not rewrite a plan, or as a reference by id? In the prototype code `TrainingSession` is the session with a weekday and `SESSION_TEMPLATES` holds the templates; a planned session with a date, a status and an origin does not exist there yet.

### 6.7 Deep model of a recording: flagged points, glitches and real deviations (planned)

Cleaning up a recording looks like a technical filter, but it is a question about what happened, and the model has to say so. This section records how we name the parts of that question, so that the code and the screens use the same words (chapter 5, "Use the domain language").

**A statistical outlier is not an error.** NIST defines it as "an observation that appears to deviate markedly from other observations in the sample" (NIST/SEMATECH, n.d.); the definition says nothing about the observation being wrong. In Gladwell's book *Outliers* (2008) they are exceptional people, and they are still people. A trackpoint that implies a speed of 30 km/h in the water is an outlier in this sense, and two different things can be behind it:

- a **glitch**: the watch recorded a position where the athlete never was, usually because of multipath, a reflected satellite signal (Swift Navigation, n.d.), for example under water, between tall buildings or among rocks;
- a **real deviation**: the athlete really went there, for example swimming to a boat of the organisation to report trouble of another team, or to the toilet during a run. The point is a true position, and it is a departure from the official course.

The algorithm cannot tell the two apart, and it does not have to: it **flags** a point (a flagged point is neutral, with the reason and the speed it implies), and the **person decides** the verdict. For a recording of their own that is the athlete; for the recording behind a course it is the owner of the course.

*Table 8*: From a flag to a verdict.

| Step               | Who         | Meaning                                                                                                              | Effect on the analysis and the course                                                                 |
| ------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Flagged, undecided | The program | The point implies a speed above the plausible speed limit (20 km/h by default, set per course or athlete), or a jump | Not used for speed until decided, and shown on the map and in a list                                  |
| Glitch             | The person  | A wrong position, not a place the athlete was                                                                        | Left out of the analysis and of every export; the distance is a straight line over the gap            |
| Real deviation     | The person  | A true position that departs from the idealized course                                                               | Kept in the athlete's recording and analysis; marked as a deviation; not part of the idealized course |

**Deep modelling and supple design.** Evans (2003) names the effort to find the concepts that matter in the domain and to make implicit ones explicit (his chapters 8 and 9), and the design that follows from them *supple design* (chapter 10): "To have a project accelerate as development proceeds demands a design that is inviting to change—a supple design." "Outlier" with a hidden "bad data" meaning is an implicit concept that would have made a "remove outliers" button look harmless. Naming the flag, the glitch and the real deviation makes the concept explicit, and it shows in the design:

- the operations are small functions without side effects: `flagPoints(trace, limits)` returns the flags, and `applyVerdicts(trace, verdicts)` returns a new trace, so that an edit can always be undone and tested with plain values;
- the names say what they do (a *verdict* is not a *deletion*), which is what Evans calls intention-revealing interfaces;
- the limits are data of a course or an athlete and not constants in the code (the plausible speed limit, and the limit between swimming and running).

**The original file stays whole, and a copy may be edited.** The GPX file that an athlete loads is never changed: the round trip of a file must not alter it (user story US-7 of the specifications), and the analysis needs its exact timestamps. Editing is still a feature, on a *copy*: the verdicts and the moved transition points are data next to the recording, and the athlete can export an edited copy as a new GPX file, with the glitches left out.

**The idealized course is a different file.** What a course shows, and what an owner may download, is derived from a recording after the verdicts, and it is stripped of everything personal: no timestamps, no speed, no heart rate, cadence or power, and no real deviations (a swim to a boat is not the course). It has a clean line and, as waypoints, every transition between swimming and running, named by the leg names of the course (issue #107), and the **energy stations** of the event, so that a navigation app or a watch can show them too (spec 001 asks the data field to show the next energy station, which is on a run, next to the distance to the next transition to swim or run).

Open questions: how a real deviation is shown on the map (a dashed line, another colour); whether an undecided flag blocks an export or only warns; and whether the plausible speed limit of 20 km/h and the swim and run limit of 5 km/h (range 3 to 10) are kept per course, per athlete, or both.

## 7. Code

This chapter explains how the source code is organised.

The source lives in three folders: `src/client` for the browser, `src/server` for the backend and `src/shared` for types and distance calculation.
Texts for the interface are data in external JSON files, one per language, and never inline; the library and the routing per language are decided in [ADR-0017](./adr/0017-localisation.md), and the other pages keep per-language TypeScript files as a stopgap until they move too. The extractor page is the first feature on that library: i18next with the ICU message syntax, texts in `src/data/extractor.<language>.json`, plurals, numbers and dates written by the rules of the language (`src/client/i18n.ts`, issue #150).
Tests sit next to the code (`*.test.ts`) or in `test/`. The back end in `src/server` runs on Node.js (`npm run server`, type stripping, no build step) and its tests run with Vitest (`npm run test:server`); `npm run check:server` compiles it with only Node's types. Deno does not run them.
Most tests are property-based: they state a rule that must hold for generated inputs, such as the maximum gap between samples.
`npm run build` bundles the analysis Web Worker into `public/analysis-worker.js` with esbuild, builds the Tailwind styles with its CLI, copies the samples and diagrams, and then builds the Astro site; the scripts of `src/` run on Node with type stripping.

### 7.1 Front end: the scroll-linked tiger reveal

The About page shows a tiger photo that appears while the reader scrolls down.
This is called a *scroll-linked* (or scroll-driven) animation: an animation whose progress follows the scroll position instead of time.
It is often called *scrolljacking*, but that word strictly speakings means something else: taking over the scroll behaviour of the page, for example by snapping sections or blocking normal scrolling.
We do not do that, because the page scrolls natively and only a visual property changes.

How it works:

- `.tiger-fade` in `src/client/styles.css` is a fixed element at the bottom of the viewport.
Its CSS mask is a `radial-gradient` that is opaque inside a radius and transparent outside it, so the picture seems to grow out of a corner.
- The gradient is centred on the bottom-right corner of the picture, where the tiger swims: `at calc(50% + var(--tiger-w) / 2) 100%`.
The circle uses `farthest-corner`, so it reaches the right side of the picture sooner than the far left side.
- `src/client/about.ts` computes scroll progress (`scrollY` divided by the scrollable height), eases it with `progress ** 2.5` (slow at first, fast near the end, so the picture stays small over the text halfway down) and writes it to the custom property `--reveal` on every scroll event.
The mask radius is a percentage of `--reveal`.
- `::before` is the same photo, stretched and blurred, to fill the sides next to the centred picture so the colours match.
`::after` is the sharp picture; its own horizontal mask fades the left edge over 14% and the right edge over only 6%, so the tiger at the right edge stays visible.

CSS can do the scroll link without JavaScript through `animation-timeline: scroll()`.
We use a small script because browser support for that property is not yet universal.

### 7.2 Front end: the prototype chatbot

The main page has a prototype chatbot, *Ask the tiger*, with clickable FAQ labels (what is swimrun, can tigers swim, segment counts, distances).
It is not an LLM: it answers the fixed questions and tells the visitor, for anything else, that free questions only work on the Training page (in Chrome on a desktop computer) and that here only the suggested questions can be asked.

The component `src/components/Chatbot.tsx` depends only on the `ChatAgent` interface in `src/client/chat-agent.ts`.
An agent returns a stream of events (`run-started`, `text`, `run-finished`), a small subset of the AG-UI event types. `src/client/ag-ui.ts` converts that stream into real AG-UI events with the `@ag-ui/core` package (`RUN_STARTED`, `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT`, `TEXT_MESSAGE_END`, `RUN_FINISHED`, and `CUSTOM` events for status text and suggestion chips), and the tests check every event against the package's own schemas. The chat interface still reads our `ChatEvent`; reading AG-UI events directly is the step after that, and the package for connecting to AG-UI servers, `@ag-ui/client`, is not used.
`createFaqAgent` is the static implementation. It fetches `public/chat/faq.<lang>.json` (language, *Tell me more* label, fallback text, and the questions and answers) on first use, validates it with `parseFaq`, and pauses before answering so the chat feels like a conversation: the pause grows with the length of the answer, from 0.7 s up to 2.1 s, while the typing indicator shows.
Changing a question or answer is a JSON edit, not a code change.
Each entry has a short `answer` and an optional longer `more`. When `more` exists, the answer comes with a *Tell me more* follow-up button that stays until it is used. A question label leaves the list only once all its answers have been given, so the short answer alone does not remove it.
There is one file per language (`en`, `nl`, `fr`, `de`) with the same entry ids; a unit test checks this parity. The chat follows the page language (the `lang` attribute of `<html>`), has its own typed UI dictionary for strings needed before the JSON loads, and restarts when the language changes.
The chat starts collapsed as a small header button (`aria-expanded`); the FAQ is fetched on the first opening.
While the file loads and while the agent works, the UI shows a *typing indicator* (three bouncing dots, the "somebody is typing" pattern). It follows the principle "Show system status" (chapter 5), has a text alternative for screen readers (`role="status"`), and uses `motion-safe:` so it stands still for people who prefer reduced motion.
A later agent that talks to an LLM over AG-UI can replace it by passing it as the `agent` prop, and tool-call or state events can be added to `ChatEvent` when an agent should drive the UI (issue #10).
Free text from the user is already passed to the agent, so the UI does not change for that either.

### 7.3 Front end: the prototype profile

`/profile.html` shows a fake login. Any input logs you in as one static profile (`BART` in `src/client/fake-session.ts`); no data is sent.
The only state is a flag in `sessionStorage`, kept behind the small `SessionStore` interface so tests can use an in-memory store.
A real identity provider can replace it later without changing the profile component's layout.

### 7.4 Front end: language switch

The language switch is a native `<select>` (flag, code and name for English, Dutch, French and German), which takes less header space than four links. It sits in the shared header in `src/layouts/SiteLayout.astro`, so it is on every page.
`src/client/language-switch.ts` stores the choice in `localStorage` (`tigerlegs-lang`) and sets `data-lang` and `lang` on `<html>`.
`resolveLang` in `src/client/language.ts` picks the saved choice, else the browser language, else English.
Translated content carries a `lang` attribute, and a CSS rule hides every language except the active one.
Pages without translations (the extractor, chatbot and profile) stay English for now.
Each option also shows the code and the language name, because a flag is a country and not a language; the select has an `aria-label`.
Flag emoji do not render on Windows, where the two-letter code shows instead.

### 7.5 Front end: the prototype training week

`/training.html` shows a prototype training week: six hardcoded sessions covering the four swimrun capacities (trail running, open-water swimming, strength, and static and dynamic flexibility).
It explores the training-plan ideation (issue #20, [ADR-0010](./adr/0010-tigerlegs-mcp-server-and-strava-integration.md)); the feature specification is kept in the private repository.
The page is labelled as a prototype, nothing is sent anywhere, and confirming a week only keeps it in component state.

The domain lives in `src/client/training-week.ts` as pure, tested functions: `applyMoves` returns a new week and never mutates its input (the GPX rule applied to plans), `changedSessions` diffs a draft against the confirmed baseline, and `parseProposal` validates a model response, dropping moves that name unknown sessions or invalid days.

Rest days are part of the model: `restDays` is the set of days on which no session may be planned (a plan lever of the training month planner specification). The rules live in `training-week.ts` as plain functions and not in a prompt: `restDaysRequested` reads "I need a rest day on Wednesday" in English, Dutch, French and German, `planRestDay` moves the sessions of that day, one by one, to the best other day, `checkMoves` leaves out any model move onto a rest day, and `weekIssues` and `suggestFixes` find what a week still needs (two sessions on a day, runs on consecutive days) and propose single moves for it.
A request for a rest day is planned by these rules and needs no model. For other instructions the model's job is limited to turning words into moves or into `restDays`, and its answer is checked by the same rules; when it names rest days, the rules plan the moves and its own moves are ignored.
The chat shows a proposal as a headed bulleted list: the step to apply now, anything left out, and, looking one step ahead, the possible next steps. Only the first step has buttons; the next steps come as chips once it is applied, each as its own proposal.

The levers sit above the week: runs, swims, swimruns, short strength and short mobility sessions per week, and the sports rest days in a multi-select (a sports rest day is a day without sessions, which may be a busy work day, so the interface does not call it a rest day). *Generate week* builds the week from them by fixed rules in `generateWeek`: the same levers and rest days always give the same week, no session lands on a rest day, and a short strength or mobility session (15 minutes in the example week, 20 at most) may share a day with one main session. The example week is what the default levers give: two runs (a trail run and a road run), a swim, a swimrun brick, and two short strength and two short mobility sessions.
The colours of the training week and the extractor come from the same CSS variables in `src/client/styles.css` (`--color-swim`, `--color-run`, `--color-unclassified` and three more). A trail run is the extractor's run green and a road run its unclassified grey; the extractor cannot tell trail from road, so there every run is green. `test/client/colors.test.ts` fails when a colour is hard-coded again.

The week can always be rearranged by hand with a day selector per session — **AI-assisted, not AI-dependent**, the training twin of "terrain-informed, not terrain-dependent".
On top of that, `src/client/prompt-api.ts` wraps Chrome's built-in Prompt API (Gemini Nano): `TrainingWeek.tsx` checks `LanguageModel.availability()` and walks the fallback ladder — no API or `unavailable` shows a note that hand rearranging always works, `downloadable` offers an opt-in download with progress, and `available` shows an instruction field.
A proposal is requested with a JSON-schema `responseConstraint` (move an existing session to another day, with a reason) and shown as a diff the athlete applies or dismisses; the athlete confirms the week explicitly.
The proposal is evidence; the confirmation is the label.
The schedule never leaves the device: the model runs locally and Chrome owns its download and updates.
The UI follows the page language in all four site languages, but the model itself understands English, French and German, not Dutch (ADR-0010), so the interface says so.
The component takes the model as an optional prop, so tests and Storybook stories inject a fake and the real browser API stays at the edge.

**Planned: a deterministic chat (issue #86).** The training chat becomes a guided chat of three fixed commands that works without a language model: add a rest day or one session, move a session, and go to another screen. A rule-based parser reads each message in the four site languages and picks a command; what a command still lacks it asks for, one slot at a time, with chips as the answers; a complete command is a typed tool call (`add_session`, `move_session`, `set_rest_days`, `navigate`) that the AG-UI adapter emits as `TOOL_CALL_*` events and the page applies to the draft week with one "Apply" chip. A message that is none of the three gets the list of commands, again as chips. The same input always gives the same path, so every branch can be tested without a model.

**Planned: Gemini Nano as an improvement, not a requirement.** When Gemini Nano is present and available, it improves the dialogue in two places and nowhere else: it chooses which of the fixed chips to show for the slot at hand, given the context (the week, what was already answered), and it reads free text that the rules cannot read, so that the user can answer in another order than the fixed one ("a 30 minute trail run on Thursday" in answer to the question for the type). The model only picks from closed lists with a JSON-schema `responseConstraint`: chip ids, and slot values from the same vocabulary as the rules. Its answer is validated by the same rules as typed input, and a timeout or an invalid answer falls back to the fixed chips and to asking again. The model never changes the week and never sees more than the question, the slot and a summary of the week; it runs on the device.

The decision tree is drawn as one overall activity diagram (Figure A) with nested sub-processes that have their own diagram (Figures B to D). PlantUML has no BPMN notation, so these are UML activity diagrams, in which the nested diagrams play the part of BPMN sub-processes; a BPMN tool such as bpmn.io would be a separate choice.

```plantuml
@startuml training-chat-decision-tree
title Figure A: the training chat, overall (planned, issue #86)

start
:Message or chip text arrives;
:Rule-based parser reads it\nin English, Dutch, French or German;
if (Which command?) then (1 add a rest day or a session)
  if (Rest day?) then (yes)
    if (Day given?) then (no)
      :Sub-process: Choose chips for the day (Figure C);
      :Ask the day;
    else (yes)
    endif
    :Tool call set_rest_days;
  else (a session)
    :Sub-process: Add a session: fill the slots (Figure B);
    :Tool call add_session;
  endif
elseif (2 move a session) then
  if (Type, source day and target day all given?) then (yes)
  else (no)
    :Sub-process: Ask for what is missing, with chips (Figure C);
  endif
  :Tool call move_session;
elseif (3 navigate) then
  :Name the screen: Extractor, About, FAQ ...;
  :Tool call navigate, shown as a link;
else (none of these)
  if (Gemini Nano available?) then (yes)
    :Sub-process: Read free text with the model (Figure D);
    if (Understood as a command?) then (yes)
      :Continue with that command;
    else (no)
      :Answer: "I don't understand your request,\nplease limit to:" and the commands as chips; <<#lightyellow>>
      stop
    endif
  else (no)
    :Answer: "I don't understand your request,\nplease limit to:" and the commands as chips; <<#lightyellow>>
    stop
  endif
endif
:Rules check the call\n(unknown session or day: reject and say why);
if (Lands on a sports rest day?) then (yes)
  :Allowed; the session gets the orange warning;
else (no)
endif
:Propose the change with one "Apply" chip;
if (Apply?) then (yes)
  :Draft week changes at once;
  :Shown under "Your changes" with Revert; <<#palegreen>>
else (dismiss)
  :Nothing changes;
endif
stop
@enduml
```

```plantuml
@startuml training-chat-add-session
title Figure B: sub-process "add a session": fill the slots (planned)

start
repeat
  :Next missing slot, in this order:\ntype, subtype, basis, length, day;
  :Sub-process: Choose chips for the slot (Figure C);
  :Ask the question with the chips;
  :User answers with a chip or with text;
  :Sub-process: Read the answer (Figure D);
repeat while (A slot is still missing?) is (yes) not (no)
:Slots: type (run, swim, strength, mobility),\nsubtype (run: trail, road or mixed; swim: open water or pool;\nstrength: with weight or body mass; mobility: static or dynamic),\nbasis (time by default, or distance), length, day;
stop
@enduml
```

```plantuml
@startuml training-chat-choose-chips
title Figure C: sub-process "choose chips" (planned)

start
:Default chips for the slot, from the fixed vocabulary;
if (Gemini Nano available and ready?) then (yes)
  :Ask the model to pick and order chip ids\nfrom the closed list, given the week\nand the slots filled so far (responseConstraint);
  if (Answer within 1.5 s and every id is in the list?) then (yes)
    :Use the model's chips, always with a "something else" chip; <<#lightblue>>
  else (no)
    :Use the default chips;
  endif
else (no)
  :Use the default chips;
endif
stop
@enduml
```

```plantuml
@startuml training-chat-read-answer
title Figure D: sub-process "read an answer or free text" (planned)

start
:Rules read the text for any slot,\nnot only the one asked;
if (Anything recognised?) then (yes)
  :Fill every slot found\n(a later slot may be filled before an earlier one);
else (no)
  if (Gemini Nano available and ready?) then (yes)
    :Ask the model to fill slots from the same vocabulary\n(responseConstraint, only the text and the question);
    if (Valid slots within the timeout?) then (yes)
      :Fill the slots found; <<#lightblue>>
    else (no)
      :Ask the question again with the fixed chips;
    endif
  else (no)
    :Ask the question again with the fixed chips;
  endif
endif
:Check each slot value against the rules\n(unknown day, negative length: ask again);
stop
@enduml
```

### 7.6 Back end: aggregate, repository and unit of work (planned)

The back end does not exist yet ([ADR-0013](./adr/0013-back-end-is-optional.md), [ADR-0014](./adr/0014-back-end-technology.md)).
This section states the patterns its code will follow, so that they are agreed before the first line is written.
Patterns are described here, in the Code chapter, and not in chapter 5: chapter 5 holds the principles we value, while a pattern is a way of building a part of the code.
The reasoning behind the choice of data layer is in [ADR-0016](./adr/0016-data-access-layer.md), which is still a draft.

- **Aggregate.** "A cluster of domain objects that can be treated as a single unit", and "transactions should not cross aggregate boundaries" (Fowler, n.d.-a). The term is also used in UML, where it does not mean a DDD aggregate (Fowler, n.d.-a).
  We put concepts that have a composition or aggregation relation in the model into one aggregate, with the owning concept as the aggregate root. The invariants that must always hold decide what is inside; for the rest, consistency between aggregates is eventual.
  The candidate aggregates are a course (with its variants and legs), a team or app group (with its members), a swimrunner profile and a recording, where a recording refers to a course by id.
- **Repository.** "Mediates between the domain and data mapping layers using a collection-like interface for accessing domain objects" (Fowler, n.d.-b). One repository per aggregate root; aggregates are loaded and saved whole.
- **Unit of work.** "Maintains a list of objects affected by a business transaction and coordinates the writing out of changes and the resolution of concurrency problems" (Fowler, n.d.-c). It is the mechanism that saves, not the aggregate. The rule is one aggregate root per use case and one flush per use case, so that a transaction does not cross aggregate boundaries.
- **Optimistic concurrency.** The aggregate root carries a version; of two users who change the same aggregate the first commit wins, and the second gets a conflict error instead of overwriting the change.

The front end uses none of these. It follows the GPX rule instead, pure functions that return new values and never mutate their input, as `applyMoves` does for the training week (section 7.5).

### 7.7 Back end: design class diagram of course and recording (planned)

The two aggregates the extractor page needs first are the course and the recording.
Figure 13 is their design class diagram: types, operations, value objects, the repositories and the domain service that makes a course from a recording.
Entities have an id and a version for optimistic concurrency ([ADR-0016](./adr/0016-data-access-layer.md)); value objects are immutable.
The model is implemented in `src/shared/domain/`, in plain TypeScript with no framework, so that the browser and the back end share it: `course/` and `recording/` hold the two aggregates, `geometry.ts` the line and trace values, `course-from-recording.ts` the domain service, `repositories.ts` the interfaces and `in-memory-repositories.ts` test doubles with the version check. Two details differ from the diagram: a leg is a swim or a run (`LegKind`; only a recorded segment can be unclassified), and the repositories are asynchronous and `save` returns nothing, so after a save the aggregate in hand is stale and is reloaded before the next change. The existing types of `src/shared/types.ts` carry over: `Coordinate` and `Trackpoint` become `LinePoint` and `TracePoint`, `Segment` becomes `RecordedSegment` and `StrategyName` stays.
`Leg`, the version and the ids are new.

```plantuml
@startuml dcd-course-recording
title Design class diagram: Course and Recording aggregates (planned)
skinparam classAttributeIconSize 0
hide empty members

class Course <<aggregate root>> {
  -id: CourseId
  -name: string
  -visibility: Visibility
  -ownerId: AthleteId | null
  -variants: CourseVariant[1..*]
  -version: number
  +rename(name: string): void
  +addVariant(name: string, description: string, line: CourseLine, legs: Leg[]): VariantId
  +removeVariant(id: VariantId): void
  +makeCanonical(id: VariantId): void
  +publish(): void
}
class CourseVariant <<entity>> {
  -id: VariantId
  -name: string
  -description: string
  -canonical: boolean
  -validity: Validity | null
  -line: CourseLine
  -legs: Leg[1..*]
  +distanceM(): number
  +distanceOf(kind: SegmentType): number
}
class Validity <<value>> {
  +fromYear: number | null
  +toYear: number | null
  +months: number[0..12]
}
class CourseLine <<value>> {
  +points: LinePoint[2..*]
  +lengthM(): number
}
class LinePoint <<value>> {
  +lat: number
  +lon: number
  +elevation: number | null
}
class Leg <<value>> {
  +ordinal: number
  +kind: SegmentType
  +startIndex: number
  +endIndex: number
  +distanceM: number
  +name: string | null
}

class Recording <<aggregate root>> {
  -id: RecordingId
  -ownerId: AthleteId
  -courseId: CourseId | null
  -startedAt: Instant
  -source: Source
  -visibility: Visibility
  -sharedWith: GroupId[0..*]
  -trace: Trace
  -segments: RecordedSegment[0..*]
  -external: ExternalRef | null
  -version: number
  +followCourse(id: CourseId): void
  +shareWith(group: GroupId): void
  +replaceSegments(segments: RecordedSegment[]): void
}
class Trace <<value>> {
  +points: TracePoint[2..*]
  +durationS(): number
  +distanceM(): number
}
class TracePoint <<value>> {
  +lat: number
  +lon: number
  +elevation: number | null
  +time: Instant
  +heartRate: number | null
}
class RecordedSegment <<value>> {
  +kind: SegmentType
  +startIndex: number
  +endIndex: number
  +distanceM: number
  +durationS: number
  +detectedBy: StrategyName[]
  +confidence: number
}
class ExternalRef <<value>> {
  +provider: string
  +externalId: string
}

enum SegmentType {
  swim
  run
  unclassified
}
enum Visibility {
  private
  group
  public
}
enum Source {
  gpxUpload
  fitUpload
  provider
}

interface CourseRepository <<repository>> {
  +find(id: CourseId): Course | null
  +add(course: Course): void
  +save(course: Course): void
}
interface RecordingRepository <<repository>> {
  +find(id: RecordingId): Recording | null
  +add(recording: Recording): void
  +save(recording: Recording): void
  +erase(owner: AthleteId): void
}
class CourseFromRecording <<domain service>> {
  +create(recording: Recording, trimStartM: number, trimEndM: number): Course
}

Course *-- "1..*" CourseVariant
CourseVariant *-- "1" CourseLine
CourseVariant *-- "0..1" Validity
CourseLine *-- "2..*" LinePoint
CourseVariant *-- "1..*" Leg
Leg ..> SegmentType

Recording *-- "1" Trace
Trace *-- "2..*" TracePoint
Recording *-- "0..*" RecordedSegment
Recording *-- "0..1" ExternalRef
RecordedSegment ..> SegmentType
Recording ..> Visibility
Recording ..> Source
Course ..> Visibility

CourseRepository ..> Course
RecordingRepository ..> Recording
CourseFromRecording ..> Recording : reads
CourseFromRecording ..> Course : creates

note right of Course
  Invariants: exactly one canonical variant; legs
  are ordered and contiguous and cover the line;
  leg distances add up to the line length within
  a tolerance; no time, sensor data or athlete
  (unless private).
end note
note right of Recording
  Invariants: segments are ordered, do not overlap
  and point at positions of the trace; an owner is
  always set. Stale version on save: ConflictError.
end note
note bottom of CourseFromRecording
  Drops time and sensor data, trims the start and
  the end, and keeps no reference to the recording.
end note
@enduml
```

*Figure 13*: Design class diagram of the Course and Recording aggregates (planned). The diagram is the PlantUML block below.

The save of a repository throws a conflict error when the version of the aggregate is stale (first commit wins, section 7.6), and one use case changes one aggregate and saves it once.
`RecordingRepository.erase` removes all recordings of an athlete, which is part of the erasure use case (section 6.6).
The importers and exporters are not in this diagram: an `ActivityImporter` returns a `Recording` from a file, and a `WorkoutExporter` (later) turns a planned session into a file.

### 7.8 Front end: agentic UI with AG-UI, and A2UI as a candidate (planned)

The chat agents of the page speak `ChatEvent` (section 7.2). `src/client/ag-ui.ts` turns that stream into AG-UI events, the open, event-based protocol that "standardizes how AI agents connect to user-facing applications" (AG-UI, n.d.), so that an agent here can be consumed by any AG-UI client and an AG-UI agent can later replace one of ours:

*Table 9*: Mapping of the chat events to AG-UI events.

| Chat event                    | AG-UI events                                                     | Note                                               |
| ----------------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| `run-started`, `run-finished` | `RUN_STARTED`, `RUN_FINISHED`                                    | An agent that throws ends the run with `RUN_ERROR` |
| `text`                        | `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT`, `TEXT_MESSAGE_END` |                                                    |
| `status`, suggestion chips    | `CUSTOM` named `status` and `followUps`                          | No AG-UI event of their own                        |
| `ui` of a `text`              | `ACTIVITY_SNAPSHOT` of the type `ui-description`                 | Only when `ui` is an object                        |
| `uiActions` of a `text`       | `CUSTOM` named `uiActions`                                       | What the buttons of the interface send             |

The adapter is tested (`test/client/ag-ui.test.ts`) and is not yet the transport between the agent and the chat component. The tool calls of issue #86 (`add_session`, `move_session`, `set_rest_days`, `navigate`) go over AG-UI as `TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END` and `TOOL_CALL_RESULT`, the last carrying the result.

For interactive elements next to the text (a proposal with an Apply button, a day picker, a preview of the week; issue #128) the candidate is A2UI, "an open-source project, complete with a format optimized for representing updateable, agent-generated UIs" (Google A2UI Team, 2025): the agent sends a declarative description and the page renders it from "a 'catalog' of trusted, pre-approved UI components" of its own. The two work together: "AG-UI handles the structured communication between client and agent, while A2UI transports the UI-specific content" (Steyer, 2026), inside an AG-UI event of type `ACTIVITY_SNAPSHOT`. The choice and its criteria are in [ADR-0019](./adr/0019-agentic-ui-with-ag-ui-and-a2ui.md). The front end stays React, as taught at the Software (and Robotics) Engineering department; Redux for the state of such a chat may follow.

The first component of that catalog is `ChangeProposal`: a title, a list of changes (`label`, `before`, `after`) and the actions Apply and Dismiss, with their text labels taken from the string files of the page and not sent by the agent. Its name is neutral on purpose, so that it can live in a base catalog. There is one renderer, and each page has its own UI catalog, composed of the shared base and the components of that page, such as a week preview on the training page or a highlight of a segment on the extractor page; a component outside the catalog of the page is ignored. Today only the base catalog exists in the code (`UI_CATALOG` in `src/client/ui-catalog.ts`) and the renderer `GenUi` reads it directly; a page gets a catalog of its own when it adds its first component, for example the week preview of issue #131, and the renderer then takes the catalog as a parameter. The training agent turns a changed planned session into a change, and the renderer knows nothing about training. This is NOT a micro-front-end: the page stays one Astro site with React islands, built and deployed once ([ADR-0008](./adr/0008-astro-static-site-with-react-islands.md)). The agent never sends code: "The agent generates a declarative JSON description of a component. The frontend maps this JSON to a pre-built, native widget", and "No code is executed" (Huang & Habler, 2025). A component name that is not in the catalog is ignored and the text is shown; a description that is not valid gets a sentence in the chat, and the conversation continues. The first version uses our own simple property format, with A2UI's names where they fit; whether it follows A2UI is decided with [ADR-0019](./adr/0019-agentic-ui-with-ag-ui-and-a2ui.md). The chat component renders the description that a text message carries (`ui`) under the text, with the renderer `GenUi`, and the text always stays. The buttons of the interface send what the agent listed in `uiActions`, in the way a suggestion chip does, are only on the last message, and are used up once one is chosen; an action that is not listed has no button. No agent sends a description yet; the Storybook story `ProposalCard` shows the flow.

### 7.9 Front end: the installable app (PWA)

A swimrunner can put TigerLegs on the home screen of a phone and open it in a window of its own (issue #130, [ADR-0021](./adr/0021-installable-app-pwa.md)).
Chromium browsers need a `name` or `short_name`, icons of 192 and 512 pixels, a `start_url`, a `display` mode and a `prefer_related_applications` that is absent or false; "While not a requirement for a PWA to be installable, many PWAs use service workers to provide an offline experience" (MDN Contributors, n.d.-a).
TigerLegs therefore has no service worker yet, and the installed app needs a network, like the site.

- `public/manifest.webmanifest` holds the manifest. Its `start_url` and `scope` are relative, so that a change of the base path does not break them, and its display mode is `standalone`.
- `npm run icons` (`src/build-icons.ts`) makes the icons from `src/assets/tigerlegs-icon.png` into `public/img/icons/`: 192 and 512 pixels, a maskable icon, and an `apple-touch-icon` of 180 pixels without transparency. For the maskable icon "The safe zone is the area that's guaranteed to always be visible when the mask is applied and is defined as a circle which diameter is 80% of the icon's minimum dimension" (MDN Contributors, n.d.-b), so the tiger is scaled to 70% on a white ground.
- The layout (`SiteLayout.astro`) links the manifest and the apple touch icon, and sets a theme colour and the name for the iOS home screen.
- `InstallApp` is a small button in the footer, with texts in four languages. It is only there when something can be done, and it never shows itself. Where a Chromium browser fires `beforeinstallprompt`, the button shows the prompt of the browser; "This is not supported on iOS" (MDN Contributors, n.d.-a), so on iOS the button explains the Share menu.
- `src/client/install.ts` keeps the event from the moment the page loads, because the browser fires it once and the button may come later, and across page changes. An event can be used once: "You can only call `prompt()` on the deferred event once. If the user dismisses it, you need to wait until the `beforeinstallprompt` event is fired again" (web.dev, n.d.-a), which is "typically immediately after the `userChoice` property has resolved" (web.dev, n.d.-b). So a button that has been used is gone until the browser fires a new event; the store listens for it, and the button comes back. A page that already runs as an app, read from the `(display-mode: standalone)` media query (MDN Contributors, n.d.-c) or on iOS from `navigator.standalone`, has no button.

The tests cover the manifest, the icons, the links in the head, the button with a synthetic event, its language, and the explanation with an iPhone user agent; the install itself has to be tried on a real Android phone and a real iPhone.
### 7.10 Front end: the pricing page (prototype)

`/pricing.html` says that TigerLegs is under development, that testers are wanted and that everything is free for now, that segment extraction (loading a GPX file and getting its swim and run segments, distances, map and table) is always free, and why membership exists: tigers are considered globally Endangered under the IUCN Red List (Panthera, 2025), and a project that is completely free and unsubsidised is also at risk of quick extinction. A table shows the tiers Free, Silver, Gold and Platinum with segment extraction, the map and table and terrain data for everyone, and as paid-only features, marked planned, the Garmin watch integration, the course of the World Champs in Stockholm and energy station planning.
The page is labelled as a prototype: nothing can be bought, no prices are set and the split over the tiers is a draft (issue #111). The texts are data, one JSON file per language in `src/data/`, and the page renders each language in its own block, as the About page does; every table cell says in words whether a feature is included. The page follows the APA rule of the guidebook: the citation stands right after the sentence it supports, and the reference is at the end of the page.

The table shows a green check for what a tier includes and a red cross for what it does not, a limit in words where the number differs (energy station planning: at most 2, 5 and 10 courses, unlimited for Platinum), and the draft price per tier (€0, €5, €10 and €25; month or year is not decided). Hosting a profile (planned) is in the free tier. The page also explains the hosting costs of a future back end, and pledges part of the contributions for paid features to tiger conservation through the IUCN, quoting the Green Status assessment of the tiger: "there could be over 25,000 tigers living in the wild—over five times the current global population" (Panthera, 2025).

The chat is contextual: the layout puts the key of the page and the name of its FAQ on `<body>`, and the chat loads `public/chat/faq-<name>.<language>.json` for the Pricing and About pages (the general FAQ elsewhere). On every page the chat shows the name of the current page and a first chip, "What can I do in this TigerLegs web app?", whose answer links to the other pages (`src/client/chat-guide.ts`).

### 7.11 Front end: the search box

The header has a search box that searches the text of the pages ([ADR-0022](./adr/0022-guidebook-search-and-optional-embeddings.md)).
`npm run build` ends with `npm run build:search`, which runs Pagefind over `dist/` and writes the index to `dist/pagefind/`; only the content of the page (`data-pagefind-body` in the layout) is indexed, not the menu or the chat.
The box (`src/components/SiteSearch.tsx`, `src/client/site-search.ts`) loads the index on the first keystroke and shows at most six hits.
`build:search` also copies the index to `public/pagefind/` (git-ignored), so the development server searches the index of the last build; before the first build the box says that it needs one.
Our pages hold all four languages in one file, so a search also finds text in the other languages; separating them is open.
The chat that answers from these sections, and the optional embeddings, are not built yet.

## 8. Data

This chapter describes where the system keeps data.

The system has no database.
The browser keeps the GPX file in memory only.
The backend caches terrain answers on disk in `.cache/`, which Git ignores.

### 8.1 GPX input conventions

The GPX format (GPS Exchange Format) is an open XML schema for exchanging GPS data between applications and devices.
TopoGrafix created it in 2002, and file-extensions.com (n.d.) calls it "the de facto standard for interchange of GPS data".

Each waypoint (`<wpt>`) can contain a `<sym>` element with a symbol name.
The GPX 1.1 specification defines `<sym>` as free-form text, so there is no standard list of values (TopoGrafix, 2004).
Route planners therefore use their own conventions.
Table 10 lists the numeric `<sym>` values in the test files, which come from the route planner Openrunner.

*Table 10*: Waypoint `<sym>` values in Openrunner files.

| `<sym>` value | Meaning                       |
| ------------- | ----------------------------- |
| `200`         | Start of a swim section       |
| `201`         | End of a swim section         |
| `3`           | Aid station (ravitaillement)  |
| `206`         | Start of a vertical kilometre |
| `49`          | Hot food aid station          |

These numeric codes are not part of the GPX standard, and other applications such as Garmin, Komoot or Strava may use other schemes.
The system detects swims in two ways: it first matches `<sym>` 200 and 201, and falls back to waypoint names that start with "Début SWIM" or "Fin SWIM".
Support for other conventions, such as the files from racedaymap.com that ÖTILLÖ uses, needs a look at their waypoints first.

### 8.2 Training session data (planned)

Nothing here is stored outside the browser yet; it is the shape that the prototype and the stored model (section 6.6) share, so that the training page, the chat tool calls (issue #86) and the planner (issues #85 and #87) use the same fields.
Table 11 lists the fields of one planned session.

*Table 11*: Fields of a planned session.

| Field         | Values                                           | Notes                                                      |
| ------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| `discipline`  | `swim`, `run`, `swimrun`, `strength`, `mobility` | Chooses the subtype list (Table 12)                        |
| `subtype`     | see Table 12                                     | One value, or none for a swimrun                           |
| `focus`       | `easy`, `long`, `speed`, `recovery`              | Speed is intervals; it is not a subtype                    |
| `basis`       | `time` (default), `distance`                     | Chooses which target field is filled                       |
| `minutes`     | whole number, at least 1                         | Target on the time basis                                   |
| `distanceM`   | whole number of metres, at least 1               | Target on the distance basis                               |
| `day`         | `Mon` to `Sun` in a week of a block              | Moving to a sports rest day is allowed and gives a warning |
| `title`       | text, not empty                                  | Shown on the card; a generated title is localised          |
| `description` | text, may be empty                               |                                                            |
| `steps`       | tree of steps, may be empty                      | Intervals, see Table 13                                    |
| `origin`      | `generated`, `hardcoded`, `imported`             | An edit by hand marks a generated session as hardcoded     |

*Table 12*: Subtypes by discipline.

| Discipline | Subtype                  | Colour rule                                                   |
| ---------- | ------------------------ | ------------------------------------------------------------- |
| `run`      | `trail`, `road`, `mixed` | Trail is the extractor's run green, road its grey, mixed both |
| `swim`     | `open-water`, `pool`     | Swim blue                                                     |
| `strength` | `weight`, `body-mass`    | Strength colour                                               |
| `mobility` | `static`, `dynamic`      | Flexibility colour                                            |
| `swimrun`  | none                     | Swimrun colour                                                |

*Table 13*: Fields of a step of a structured session.

| Field       | Values                                           | Notes                                                          |
| ----------- | ------------------------------------------------ | -------------------------------------------------------------- |
| `role`      | `warm-up`, `work`, `rest`, `cool-down`, `repeat` | Maps to the FIT intensities (section 6.6)                      |
| `duration`  | seconds, metres or open                          | The unit is the step's own, whatever the basis of the session  |
| `intensity` | a zone or a pace or heart-rate target, optional  | From the athlete's intensity profile when there is one         |
| `count`     | whole number, at least 1                         | For a `repeat` step only                                       |
| `steps`     | list of steps                                    | For a `repeat` step: the work and the rest between repetitions |

A week of a training block carries `phase` (`base`, `build`, `recovery`, `peak`, `taper`) and `focus` (`mileage`, `speed`, `strength`, `swimrun`), and a block is 3, 4 or 5 weeks long.
The goal race has a name, a date, a type (swimrun, run or swim) and a distance.
Recovery days and warnings are derived from these fields and never stored.

## 9. Infrastructure architecture

This chapter describes where the system runs.

The frontend is a static GitHub Pages site at `https://swimrun.group/tigerlegs/`. Astro and Node run during the build, not on the hosting platform. GPX processing runs on the visitor's device.

[ADR-0004](./adr/0004-host-deno-backend-on-eu-vps.md) records an EU VPS option for a future backend. It is not the current frontend infrastructure. A reverse proxy such as Caddy or nginx would add HTTPS in front of that optional service; local static development needs no proxy.

## 10. Deployment

This chapter describes how the system reaches production.

`.github/workflows/pages.yml` installs npm dependencies, runs the unit tests (`npm test`), builds the Worker/assets and Astro pages, checks site types, and runs Playwright browser tests on pull requests and pushes to `main`. Only `main` publishes `dist/` to GitHub Pages. Feature branches do not deploy automatically.

The build generates `index.html`, `about.html`, `guidebook.html` and one HTML page per ADR. Public links and assets use the `/tigerlegs/` base path; direct navigation does not require a backend router or a 404 SPA fallback. The commands to run, build and test the site and the optional back end on your own machine are in the README, and only there, so that they are not kept in two places: [Getting started](https://github.com/swimrun/tigerlegs/blob/main/README.md#1-getting-started), [Build and test](https://github.com/swimrun/tigerlegs/blob/main/README.md#2-build-and-test) and [Back end (optional)](https://github.com/swimrun/tigerlegs/blob/main/README.md#3-back-end-optional), with its environment variables and the CORS rule.

## 11. Operation and support

This chapter describes how to monitor the system.

The static frontend has no application-server health endpoint. GitHub Actions reports build/test/deployment status.

The optional Node.js API exposes `GET /api/v1/health`; it needs no `Origin` header, so a monitor can call it when that service is deployed.

The API is described in OpenAPI 3.1, as ADR-0005 announced: [src/server/openapi.yaml](../src/server/openapi.yaml), written by hand and served at `/api/openapi.yaml`, with Swagger UI at `/api/docs`. Swagger UI is loaded from the jsdelivr CDN, so the API image still installs no dependency. A server test fails when the description and the router name different operations.

The terrain endpoints refuse a request whose `Origin` header names a site outside `ALLOWED_ORIGINS`, and allow a request without an `Origin` header. A browser sends none on a same-origin GET, such as "Try it out" in Swagger UI, and neither do curl or a monitor. The check keeps other websites from calling the API from a browser; it is no access control, because a non-browser client can send any `Origin`.

## 12. Development environment

This chapter lists what you need to work on the code.

The commands to install, run, build and test are in the README, and only there: [Requirements and Getting started](https://github.com/swimrun/tigerlegs/blob/main/README.md#1-getting-started) and [Build and test](https://github.com/swimrun/tigerlegs/blob/main/README.md#2-build-and-test). This chapter gives what the README does not.

`npm test` (Vitest) runs the analysis, documentation and domain unit and integration tests. `npm run test:site` checks static deep links, ADR publication, React imports and selection, Worker thresholds, terrain consent and mobile layout on a plain static server, after you have built the site and installed Chromium. No API service is needed for these workflows.

For development you can run your own Overpass server, with a one-time import of a regional extract, so that recording test fixtures does not hit the public servers; see [local-overpass.md](./local-overpass.md) (a service of `docker-compose.yml`, data in the git-ignored `overpass-data/`). The browser client retries a busy public server with exponential backoff and caches the water of an area for a week.

### 12.1 Test strategy

Tests follow the test pyramid: many fast tests at the bottom, few slow ones at the top.

| Level                   | Tool                                 | Location                                            | What it covers                                                                                                                                                                                  |
| ----------------------- | ------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit and property-based | Vitest, fast-check                   | `test/client/`, `test/shared/`, `src/**`            | Pure domain functions: GPX parsing, classification, confidence, chat agents, session store, language resolution                                                                                 |
| Integration (back end)  | Vitest on Node                       | `src/server/`                                       | The HTTP routes of the API (`router.test.ts`); the Overpass proxy and the file cache are barely tested yet (see mutation testing below)                                                         |
| Component               | Storybook play functions, with axe   | `src/components/*.stories.tsx`                      | One component and its interactions and accessibility; label steps `Given`, `When`, `Then` with `step()`                                                                                         |
| Acceptance criteria     | Gherkin features with playwright-bdd | `test/features/`                                    | The Given, When, Then criteria of an issue, run in a browser on the built static site ([ADR-0018](./adr/0018-acceptance-tests-with-gherkin-and-playwright-bdd.md))                              |
| End-to-end              | Playwright on the built static site  | `test/site/`                                        | Deep links, menu, language switch, fake login, terrain consent, mobile layout                                                                                                                   |
| Mutation                | StrykerJS, Vitest runner             | `stryker.config.json`, `stryker.server.config.json` | Whether the unit tests fail when the code is broken: the pure front-end modules `chat-hints.ts`, `install.ts` and `ui-catalog.ts` (`npm run mutate`) and the back end (`npm run mutate:server`) |

Rules:

- Put logic in pure functions under `src/client/` so that it is tested at the bottom of the pyramid; keep React components thin.
- Property-based tests use representative GPX fixtures from `test-data/`.
- Integration tests compare the extractor with the official split of a real race: Het Rondje Eilanden (Het Rondje Eilanden, n.d.) and the ÖTILLÖ Cannes World Series (RaceDayMap, n.d.). The expected values and their sources are in `test-data/README.md`. Where the extractor does not match yet, the test of the split is ignored and points to the issue that tracks it, so the gap stays visible.
- Add an end-to-end test only for behaviour that needs a real browser.
- React components have stories in Storybook (`npm run storybook`, files `src/components/*.stories.tsx`). Each story is also a component test: `npm run test:a11y` runs every story in Chromium through Vitest and fails on any axe accessibility violation (`a11y.test: "error"` in `.storybook/preview.ts`). The *Accessibility* panel in Storybook shows the same findings while developing.
- Automated checks find only part of the accessibility problems (roughly a third to a half). Keyboard use, focus order and screen-reader wording still need a manual check.
- Not yet covered: `Extractor` and `CourseMap` (Leaflet, web worker and map tiles need mocks), and the Astro pages and layout, which Storybook does not render.
- Mutation testing checks the tests themselves. "Mutation testing introduces changes to your code, then runs your unit tests against the changed code"; "If your tests _fail_ then the mutant is _killed_", "If your tests passed, the mutant _survived_", and "The higher the percentage of mutants killed, the more _effective_ your tests are" (Stryker Mutator, n.d.-a). A surviving mutant is a test that is missing or too weak. The first run on the front-end modules found, for example, that nothing checked that a Windows laptop with a touch screen is not taken for an iPad, and that nothing noticed when the install button was not told that the app is installed. Both got a test. A mutant that no test can kill, because it changes nothing, is marked with `// Stryker disable next-line` and the reason. The Vitest runner does not support the browser mode of Vitest (Stryker Mutator, n.d.-b), so the React components and their stories cannot be mutated, and neither can the site tests; this is why only pure modules are in `stryker.config.json`. The reports go to the git-ignored `reports/`. It is not part of the pipeline yet (the front-end modules take about 6 seconds, the back end about 13).
- The first run on the back end (`npm run mutate:server`) scored 23%: `cache.ts` and `server.ts` have no test, `terrain-proxy-service.ts` almost none, and only `router.ts` is reasonably covered. That is the list of what to test next.
- A change is done only when `npm test`, `npm run build` and (for site changes) `npm run test:site` pass; see [DEFINITION_OF_DONE.md](./DEFINITION_OF_DONE.md).

## 13. Decision log

This chapter lists the ADRs, which hold the reasoning behind the architecture.

Table 14 lists the ADRs and what each decides.

*Table 14*: Architecture decision records.

| ADR                                                                       | Decision                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [0001](./adr/0001-record-architecture-decisions.md)                       | Record architecture decisions                                                                                                                                                                                                    |
| [0002](./adr/0002-use-deno-with-typescript.md)                            | Use Deno with TypeScript (superseded by Node.js and npm, issue #100)                                                                                                                                                             |
| [0003](./adr/0003-gpx-analysis-execution-location.md)                     | Choose where the GPX analysis runs                                                                                                                                                                                               |
| [0004](./adr/0004-host-deno-backend-on-eu-vps.md)                         | Host the backend on an EU VPS                                                                                                                                                                                                    |
| [0005](./adr/0005-rest-json-api-for-multi-client-support.md)              | Offer a REST/JSON API                                                                                                                                                                                                            |
| [0006](./adr/0006-open-source-gis-stack.md)                               | Use an open-source GIS stack                                                                                                                                                                                                     |
| [0007](./adr/0007-compact-segment-table-format.md)                        | Show a compact paired segment table                                                                                                                                                                                              |
| [0008](./adr/0008-astro-static-site-with-react-islands.md)                | Astro static pages with a React-based interactive frontend; compare alternatives using multi-criteria decision making                                                                                                            |
| [0009](./adr/0009-react-for-interactive-frontend.md)                      | Use React for the interactive frontend; owner familiarity and learning goals, compared with Vue, Angular and other options                                                                                                       |
| [0010](./adr/0010-tigerlegs-mcp-server-and-strava-integration.md)         | Draft: expose training data through a TigerLegs MCP server with Strava as a data source; no decision yet                                                                                                                         |
| [0011](./adr/0011-model-lifecycle-and-think-thread-for-on-device-chat.md) | Draft: separate the one-off model download from the per-prompt think thread in the on-device chat; no decision                                                                                                                   |
| [0012](./adr/0012-persistent-chat-across-pages.md)                        | Proposed: keep the chat across pages with Astro view transitions and a persisted island                                                                                                                                          |
| [0013](./adr/0013-back-end-is-optional.md)                                | Draft: the back end is optional and a premium feature; the front end works without it; no decision                                                                                                                               |
| [0014](./adr/0014-back-end-technology.md)                                 | Accepted: the back end is Node.js with TypeScript, chosen with multi-criteria decision making, a decision tree and a spike that measured memory and image size against Spring Boot, Micronaut and ASP.NET Core                   |
| [0016](./adr/0016-data-access-layer.md)                                   | Draft: the data layer of the back end (ORM or repositories, PostgreSQL driver, optimistic concurrency, transactions); no decision yet                                                                                            |
| [0017](./adr/0017-localisation.md)                                        | Accepted: localisation with i18next and react-i18next, translations as external data files (YAML preferred, JSON accepted), ICU message syntax preferred, and one URL per language (Astro i18n routing); decided without a spike |
| [0018](./adr/0018-acceptance-tests-with-gherkin-and-playwright-bdd.md)    | Accepted as a pilot: acceptance criteria as Gherkin features in `test/features/`, run with playwright-bdd on the Playwright runner                                                                                               |
| [0019](./adr/0019-agentic-ui-with-ag-ui-and-a2ui.md)                      | Draft: AG-UI as the transport for the chat and tool calls, A2UI as the candidate for declarative interfaces, with a catalog of our own components                                                                                |
| [0020](./adr/0020-sandbox-for-local-ai-coding-agents.md)                  | Draft: isolated local development with an AI coding agent: a `sandbox-exec` allow-list for now, nono as the candidate to replace it, microsandbox and a separate macOS user considered                                           |
| [0021](./adr/0021-installable-app-pwa.md)                                 | Proposed: the site is installable as an app with a manifest, icons and an install button in the footer; no service worker, so no offline use yet                                                                                 |
| [0022](./adr/0022-guidebook-search-and-optional-embeddings.md)            | Proposed: Pagefind keyword search for the site and the guidebook chat first; embeddings (self-hosted MiniLM, 23 MB) only after the visitor opts in                                                                               |
| [0026](./adr/0026-privacy-friendly-analytics-with-umami-cloud.md)         | Accepted: cookieless analytics with Umami Cloud in its EU region, only on the production domain, Do Not Track respected                                                                                                          |
| [0023](./adr/0023-summary-rows-and-distance-display.md)                   | Proposed: the summary of a course is three rows in the foot of the table (count, total, longest), calculated from exact distances and rounded once; swims in metres, runs in kilometres                                          |

ADR-0008 implements a shared Astro layout and directly linkable HTML pages, with the interactive extractor implemented in React and no runtime backend. Astro itself is not React-based; it supplies static page composition around the React application. Existing TypeScript analysis modules remain reusable. All ADRs are built into HTML pages and linked from this chapter. The ADR includes a provisional weighted comparison of the previous Deno-only site build, Astro, Next.js static export, Vite + React SPA and Eleventy, following the [ICT Research Methods multi-criteria decision making method](https://ictresearchmethods.nl/workshop/multi-criteria-decision-making/).

## References

- AG-UI. (n.d.). *AG-UI overview*. Retrieved November 13, 2026, from https://docs.ag-ui.com/introduction
- Bass, L., Clements, P., & Kazman, R. (2003). *Software architecture in practice* (2nd ed.). Addison-Wesley. Chapter 4, section 4.3. https://people.ece.ubc.ca/matei/EECE417/BASS/ch04lev1sec3.html
- Brown, S. (2026). *The C4 model: Visualizing software architecture*. O'Reilly Media. https://www.oreilly.com/library/view/the-c4-model/9798341660113/
- Brown, S. (n.d.-a). *The software guidebook*. Leanpub. https://leanpub.com/documenting-software-architecture
- Brown, S. (n.d.-b). *The C4 model for visualising software architecture*. https://c4model.com/
- Cavoukian, A. (2011). *Privacy by design: The 7 foundational principles*. Information and Privacy Commissioner of Ontario. https://www.ipc.on.ca/wp-content/uploads/resources/7foundationalprinciples.pdf
- Cockburn, A. (2001). *Writing effective use cases*. Addison-Wesley.
- file-extensions.com. (n.d.). *GPX file format*. Retrieved June 15, 2026, from https://file-extensions.com/docs/gpx
- Evans, E. (2003). *Domain-driven design: Tackling complexity in the heart of software*. Addison-Wesley. Chapters 8 to 10. https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-of-software-9780321125217
- Fowler, M. (n.d.-a). *DDD aggregate* [Bliki]. Retrieved November 11, 2026, from https://martinfowler.com/bliki/DDD_Aggregate.html
- Fowler, M. (n.d.-b). *Repository* [Patterns of enterprise application architecture]. Retrieved November 11, 2026, from https://martinfowler.com/eaaCatalog/repository.html
- Fowler, M. (n.d.-c). *Unit of work* [Patterns of enterprise application architecture]. Retrieved November 11, 2026, from https://martinfowler.com/eaaCatalog/unitOfWork.html
- Garmin. (n.d.-a). *Connect IQ basics*. Retrieved November 1, 2026, from https://developer.garmin.com/connect-iq/connect-iq-basics/
- Garmin. (n.d.-b). *Workout files* [FIT SDK documentation]. Retrieved November 11, 2026, from https://developer.garmin.com/fit/articles/file-types/workout.html
- Gilb, T. (2005). How to quantify quality: Finding scales of measure. *Overload, 13*(70). ACCU. https://accu.org/journals/overload/13/70/gilb_299
- Geofabrik. (n.d.). *OpenStreetMap data extracts*. Retrieved November 10, 2026, from https://download.geofabrik.de/
- Google A2UI Team. (2025, December 15). *Introducing A2UI: An open project for agent-driven interfaces*. Google Developers Blog. https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/
- Gladwell, M. (2008). *Outliers: The story of success*. Little, Brown and Company.
- Gruber, T. (2008). Ontology. In L. Liu & M. T. Özsu (Eds.), *Encyclopedia of Database Systems*. Springer. https://tomgruber.org/writing/definition-of-ontology
- Het Rondje Eilanden. (n.d.). *Parcours* [Course map with the length of every swim and run]. Retrieved November 10, 2026, from https://www.hetrondjeeilanden.nl/wedstrijd/parcours/
- ICT Research Methods. (n.d.). *Multi-criteria decision making*. Retrieved November 10, 2026, from https://ictresearchmethods.nl/workshop/multi-criteria-decision-making/
- ISO/IEC. (2023). *ISO/IEC 25010:2023 Systems and software engineering: Systems and software Quality Requirements and Evaluation (SQuaRE): Product quality model*. https://www.iso.org/standard/78176.html
- Knuth, D. E. (1984). Literate programming. *The Computer Journal, 27*(2), 97–111. https://doi.org/10.1093/comjnl/27.2.97
- Larman, C. (2005). *Applying UML and patterns: An introduction to object-oriented analysis and design and iterative development* (3rd ed.). Prentice Hall.
- Low Tide Boyz. (2022, January 13). *Swimrun 201: Swim Paddle Hieroglyphics* [Audio podcast episode 106]. In *Low Tide Boyz, a swimrun podcast*. https://lowtideboyz.com/podcast/swimrun-201-swim-paddle-hieroglyphics
- MDN Contributors. (n.d.-a). *Making PWAs installable*. MDN Web Docs. Retrieved November 16, 2026, from https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- MDN Contributors. (n.d.-b). *How to define app icons*. MDN Web Docs. Retrieved November 16, 2026, from https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons
- MDN Contributors. (n.d.-c). *display-mode*. MDN Web Docs. Retrieved November 16, 2026, from https://developer.mozilla.org/en-US/docs/Web/CSS/@media/display-mode
- Nielsen, J. (1994). *10 usability heuristics for user interface design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/
- NIST/SEMATECH. (n.d.). *e-Handbook of statistical methods*, section 1.3.5.17, Detection of outliers. Retrieved November 12, 2026, from https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm
- Umami. (n.d.-a). *Frequently asked questions*. Retrieved November 30, 2026, from https://docs.umami.is/docs/faq
- Umami. (n.d.-b). *Tracker configuration*. Retrieved November 30, 2026, from https://docs.umami.is/docs/tracker-configuration
- OpenStreetMap Wiki. (n.d.-a). *PBF format*. Retrieved November 10, 2026, from https://wiki.openstreetmap.org/wiki/PBF_Format
- OpenStreetMap Wiki. (n.d.-b). *Overpass API*. Retrieved November 10, 2026, from https://wiki.openstreetmap.org/wiki/Overpass_API
- OpenStreetMap Wiki. (n.d.-c). *Overpass API/Overpass QL*. Retrieved November 10, 2026, from https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL
- Panthera. (2025, October 10). *New IUCN assessment finds hope for tiger recovery despite critical depletion*. https://panthera.org/newsroom/new-iucn-assessment-finds-hope-tiger-recovery-despite-critical-depletion
- Starke, G. (2023, November). *Update on ISO 25010, version 2023*. arc42 Quality Model. https://quality.arc42.org/articles/iso-25010-update-2023
- Starke, G. (n.d.). *ISO/IEC 25010*. arc42 Quality Model. https://quality.arc42.org/standards/iso-25010
- ÖTILLÖ. (n.d.). *ÖTILLÖ Cannes World Series*. Retrieved November 10, 2026, from https://otilloswimrun.com/races/cannes-france/cannes-world-series/
- Preston-Werner, T. (2010, August 23). *Readme Driven Development*. https://tom.preston-werner.com/2010/08/23/readme-driven-development.html
- RaceDayMap. (n.d.). *ÖTILLÖ Swimrun Cannes: World Series* [Interactive course map and leg table]. Retrieved November 10, 2026, from https://app.racedaymap.com/otillo-swimrun-cannes/world-series
- Huang, K., & Habler, I. (2025, December 29). *AG-UI and A2UI protocols explained: Building production-ready agentic systems with MAESTRO security*. Agentic AI. https://kenhuangus.substack.com/p/ag-ui-and-a2ui-protocols-explained
- Steyer, M. (2026, May 1). *Integrating A2UI with AG-UI and CopilotKit in Angular*. Angular Architects. https://www.angulararchitects.io/en/blog/integrating-a2ui-with-ag-ui-in-angular/
- Stryker Mutator. (n.d.-a). *Introduction*. Retrieved November 18, 2026, from https://stryker-mutator.io/docs/
- Stryker Mutator. (n.d.-b). *Vitest runner*. Retrieved November 18, 2026, from https://stryker-mutator.io/docs/stryker-js/vitest-runner/
- Swift Navigation. (n.d.). *What is multipath error in GNSS?* https://www.swiftnav.com/glossary/what-is-multipath-error-in-gnss
- Theunissen, T., Hoppenbrouwers, S., & Overbeek, S. (2022a). Approaches for documentation in continuous software development. *Complex Systems Informatics and Modeling Quarterly, 32*, 1–27. https://doi.org/10.7250/csimq.2022-32.01
- Theunissen, T., van Heesch, U., & Avgeriou, P. (2022b). A mapping study on documentation in continuous software development. *Information and Software Technology, 142*, Article 106733. https://doi.org/10.1016/j.infsof.2021.106733
- TopoGrafix. (2004). *GPX 1.1 schema documentation*. https://www.topografix.com/GPX/1/1/
- web.dev. (n.d.-a). *Installation prompt*. Google. Retrieved November 16, 2026, from https://web.dev/learn/pwa/installation-prompt
- web.dev. (n.d.-b). *How to provide your own in-app install experience*. Google. Retrieved November 16, 2026, from https://web.dev/articles/customize-install
- Wake, B. (2012, November 27). *"As a developer..." is not a user story*. Industrial Logic. https://www.industriallogic.com/blog/as-a-developer-is-not-a-user-story/

## Appendices

### Appendix A: Glossary

This appendix defines the domain terms, so that you can look up a term when you meet it.

Table 15 lists the terms in the order in which you meet them when you follow a GPX file through the system, followed by the terms of the training part (section 1.1).

*Table 15*: Domain glossary.

| Term                        | Meaning                                                                                                                                                                                                                           | Example                                                                                            |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Track                       | Ordered recording of positions of the whole course                                                                                                                                                                                | The Vertical SwimRunMan GPX holds one track                                                        |
| Trackpoint                  | One position in a track, with latitude, longitude and optional elevation and time                                                                                                                                                 | `lat="54.4" lon="13.4"`                                                                            |
| Waypoint                    | A named point of interest, separate from the track                                                                                                                                                                                | "Début SWIM"                                                                                       |
| Flagged point               | A trackpoint that the program marks because it implies a speed above the plausible speed limit (or a jump); neutral: it can be a glitch or a real deviation until a person decides                                                | A point 30 km/h from the last one                                                                  |
| Glitch                      | A flagged point that a person judged to be a wrong position, not a place the athlete was; left out of the analysis and exports                                                                                                    | A watch under water jumps 140 m in one second                                                      |
| Real deviation              | A flagged point that a person judged to be a true position that departs from the idealized course; kept in the recording, not part of the course                                                                                  | A swim to the boat of the organisation                                                             |
| Outlier                     | The statistical word for "an observation that appears to deviate markedly from other observations in the sample" (NIST/SEMATECH, n.d.); it can be real or wrong, so we use flagged point, glitch and real deviation               | In Gladwell (2008) the outliers are exceptional people                                             |
| Multipath                   | The usual cause of a glitch: "a satellite signal reaches a receiver via both a direct path and one or more reflected paths" (Swift Navigation, n.d.), as between tall buildings, among rocks or on water                          | Reflections off buildings in a city                                                                |
| Plausible speed limit       | The speed above which a point is flagged because it is not credible for a person on foot or swimming; 20 km/h by default, adjustable per course (a mountain course) or athlete                                                    | A point 30 km/h from the last one is flagged                                                       |
| Swim and run speed limit    | The speed that separates swimming (below it) from running (above it); 5 km/h by default, adjustable between 3 and 10 km/h                                                                                                         | A segment at 4 km/h is a swim                                                                      |
| Track edit                  | The verdicts on flagged points and the moved transition points of a recording, kept as data next to it; the loaded GPX file does not change and an edited copy can be exported                                                    | Mark point 7,503 as a glitch; move the swim to run transition                                      |
| Idealized course            | The line of a course derived from a recording after the verdicts, with no time, speed, heart rate or other personal data, and with a waypoint at every transition and at every energy station; a course may have several variants | The race day line of Het Rondje Eilanden                                                           |
| Energy station              | A place on the course where athletes eat and drink, usually on a run; a waypoint of the idealized course, and a target the watch can show next to the next transition                                                             | Energy Station 2 on the Rügen course                                                               |
| `<sym>`                     | Symbol code on a waypoint; 200 marks a swim start and 201 a swim end                                                                                                                                                              | A waypoint with `<sym>200</sym>` starts a swim                                                     |
| Segment                     | Consecutive trackpoints that are all swim or all run, with a distance                                                                                                                                                             | Swim of 400 m                                                                                      |
| Swim, run, unclassified     | The three labels a segment can have                                                                                                                                                                                               | Run of 2.1 km                                                                                      |
| Transition                  | The point where one segment ends and the next begins                                                                                                                                                                              | The beach exit after a swim                                                                        |
| Hysteresis                  | Memory in a threshold decision: once a transition counts as passed, nearby noisy GPS fixes cannot un-pass it                                                                                                                      | The watch advances to leg 5 once, even when swim-degraded GPS jitters around the transition radius |
| Distance to next transition | Distance along the track from a position to the next transition                                                                                                                                                                   | "Next transition in 1.2 km"                                                                        |
| Question                    | A prompt the athlete sends to the chat, by clicking a label or typing                                                                                                                                                             | "But can tigers actually swim?"                                                                    |
| Static answer               | A fixed answer from the FAQ catalog, consisting of a brief answer and optionally more                                                                                                                                             | The tiger answer in `faq.en.json`                                                                  |
| Brief answer                | The short first reply to a question                                                                                                                                                                                               | "Yes. Tigers are among the few big cats that like water."                                          |
| More                        | The longer second reply, offered through the *Tell me more* follow-up                                                                                                                                                             | Why swimrun courses vary in distance                                                               |
| Dynamic answer              | An answer an LLM generates for a free-text question (planned, issue #10)                                                                                                                                                          | A reply about a specific wetsuit                                                                   |
| Fallback                    | The reply to free text in a chat without a model                                                                                                                                                                                  | "There is no actual LLM integration yet.."                                                         |
| Language                    | One of English, Dutch, French or German; each has its own FAQ catalog                                                                                                                                                             | `faq.nl.json`                                                                                      |
| Strategy                    | A method to detect segments: waypoint, speed or landscape                                                                                                                                                                         | Waypoint strategy                                                                                  |
| Confidence                  | How sure a strategy is about a trackpoint; the combiner keeps the highest                                                                                                                                                         | 0.9 from waypoints beats 0.4 from speed                                                            |
| Terrain                     | Land or water at a coordinate, from OpenStreetMap                                                                                                                                                                                 | A lake point returns water                                                                         |
| Sampling interval           | Wanted distance between sampled trackpoints for terrain queries                                                                                                                                                                   | 50 m                                                                                               |
| Gap                         | Distance between two consecutive samples                                                                                                                                                                                          | With a 50 m interval and 200 m steps, the gap can exceed 50 m                                      |
| Sparse track                | Track whose trackpoints lie far apart                                                                                                                                                                                             | A watch that records every 200 m                                                                   |
| Paired segment table        | Table with one row per run and swim pair ([ADR-0007](./adr/0007-compact-segment-table-format.md))                                                                                                                                 | Row: run 2.1 km, swim 400 m                                                                        |
| Run-first, swim-first       | Which segment type opens a paired row; run-first is the default                                                                                                                                                                   | A toggle above the table                                                                           |
| Aid station                 | Food and drink point, usually on land                                                                                                                                                                                             | A waypoint on a run                                                                                |
| Training plan               | The plan that leads to goal events: one A event and B or C events before it, with blocks and plan levers                                                                                                                          | The plan of a swimrun season                                                                       |
| Goal event                  | An event that a training plan works towards, with the priority A, B or C                                                                                                                                                          | The A event of a plan                                                                              |
| Training block              | 3, 4 or 5 weeks, each a week plan; the last week is a recovery week                                                                                                                                                               | A block of 4 weeks                                                                                 |
| Week plan                   | One week of a block, with a phase (base, build, recovery, peak or taper) and a focus                                                                                                                                              | A build week with a mileage focus                                                                  |
| Session template            | What to do in a session, without a date or a status: discipline, subtype, focus, basis, target and steps                                                                                                                          | "Trail run, 60 min Z2"; `SESSION_TEMPLATES` in the code                                            |
| Planned session             | A session template placed on a date, with a status: planned, done or skipped                                                                                                                                                      | Tuesday: open-water swim, 2 km                                                                     |

The word *catalog* is never used without a qualifier: the *FAQ catalog* holds questions with static answers, and the *UI catalog* holds the components that an assistant may ask the chat to show (section 7.8).

Table 16 defines the terms about map data, the terrain service and the infrastructure around it, in alphabetical order.

*Table 16*: Map data and infrastructure glossary.

| Term                                  | Meaning                                                                                                                                                                                  | Example                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Area cache                            | Browser store of the Overpass answers per coarse bounding box, kept for a week, so a second analysis of the same area needs no request; it holds public map data only, never GPX content | The Cache API entry for one 0.05 degree grid cell                                                 |
| Bounding box (bbox)                   | Rectangle on the map given by its south, west, north and east edge; an Overpass query is limited to one                                                                                  | `52.15,4.85,52.35,5.05`                                                                           |
| Coarse bounding box                   | The track's bounding box grown outward to a 0.05 degree grid (about 5 km), so the request shows the neighbourhood of the track and not the track itself                                  | The query area for the Rondje Eilanden                                                            |
| Container, image                      | A container is an isolated process started from an image, which packages a program with what it needs to run; the same image runs on a laptop and on a server                            | The back end image built from the `Dockerfile`                                                    |
| Docker Compose, profile               | A Compose file describes several containers that run together; a profile marks services that start only when asked for                                                                   | The local Overpass server, profile `overpass`, in `docker-compose.yml`                            |
| Exponential backoff                   | Retrying a request after a wait that doubles each time (here 1, 2 and 4 seconds), as busy Overpass servers ask for                                                                       | A 502 answer is followed by a retry after 1 s                                                     |
| Extract                               | The OpenStreetMap data of one region as a file, a part of the complete planet file                                                                                                       | The Netherlands extract                                                                           |
| Fixture                               | Recorded data that a test uses instead of asking the outside world                                                                                                                       | `test/fixtures/rondje-eilanden-overpass.json`                                                     |
| Geofabrik                             | A German company that processes OpenStreetMap data and publishes ready-made regional extracts for download                                                                               | `download.geofabrik.de/europe/netherlands-latest.osm.pbf`                                         |
| Mirror                                | Another public Overpass server with the same data, tried when the first one is busy                                                                                                      | `overpass.kumi.systems`                                                                           |
| Multi-criteria decision making (MCDM) | Choosing between options by judging each against weighted criteria, and iterating between judging the options and adjusting the criteria                                                 | The weighted comparison of back-end technologies in [ADR-0014](./adr/0014-back-end-technology.md) |
| OpenStreetMap (OSM)                   | The open, collaboratively edited map database that TigerLegs takes its water data from, under the ODbL licence                                                                           | A lake drawn as a `natural=water` area                                                            |
| Oracle test                           | A test that compares the extractor with an official, independent result                                                                                                                  | The ÖTILLÖ Cannes split from RaceDayMap                                                           |
| Overpass API                          | A read-only service that answers queries on OpenStreetMap data                                                                                                                           | `overpass-api.de`                                                                                 |
| Overpass QL                           | The query language of the Overpass API                                                                                                                                                   | `way["natural"="water"](bbox);out geom;`                                                          |
| PBF                                   | Protocolbuffer Binary Format, a compact binary file format for OpenStreetMap data, smaller and faster to read than the XML formats, so the usual format of downloads                     | `netherlands-latest.osm.pbf`                                                                      |
| Quality of service                    | What a user can rely on from a service, such as availability and speed; the planned premium Overpass server offers more of it than the shared public servers                             | No rate limit on our own server                                                                   |
| Ratchet                               | A passing test that pins today's error of an approach, so a change may make it smaller but not larger                                                                                    | The pinned swim and run error of the speed strategy on the Rondje Eilanden                        |

Sources: PBF (OpenStreetMap Wiki, n.d.-a), Geofabrik (Geofabrik, n.d.), Overpass API and Overpass QL (OpenStreetMap Wiki, n.d.-b, n.d.-c), multi-criteria decision making (ICT Research Methods, n.d.).

The terms form a chain: a track has trackpoints, a strategy turns them into segments, segments of different terrain meet at transitions, and paired rows group segments for display.
The specifications contain a longer glossary with the formal definitions.
Two terms are easy to confuse: a waypoint is a named point outside the track, while a trackpoint is part of the recorded line.

### Appendix B: Ontology mapping to a train journey

This appendix maps the domain concepts onto a train journey, so that readers who do not know swimrun can recognise the structure.

Gruber (2008) defines an ontology as follows: "an ontology defines a set of representational primitives with which to model a domain of knowledge or discourse" and "the representational primitives are typically classes (or sets), attributes (or properties), and relationships (or relations among class members)."
The glossary in Appendix A is such a small ontology.
Its classes are Track, Trackpoint, Segment, Terrain and Transition.
Its attributes include segment distance, trackpoint coordinate and confidence.
Its relations include *a track has trackpoints*, *a segment covers trackpoints* and *a segment precedes a segment*.

An ontology mapping relates the concepts of one domain to equivalent concepts in another.
A train journey fits, because it has the same structure: a route that someone records as positions, stretches with different surfaces (open track, bridge, tunnel) and a "next ... in x km" display.
The analogy is my own choice, not a published ontology.
Table 17 shows the mapping and names where it breaks down.

*Table 17*: Mapping of swimrun concepts to a train journey.

| SwimRun concept             | Train journey equivalent                             | Where the analogy breaks                                    |
| --------------------------- | ---------------------------------------------------- | ----------------------------------------------------------- |
| Track                       | The recorded journey from A to B                     | A race course is fixed; a journey is one run of a timetable |
| Trackpoint                  | One position fix of the train                        | None                                                        |
| Waypoint                    | A station or signal on the line                      | Stations come from the timetable, not from the recording    |
| `<sym>` 200 and 201         | Marker for tunnel entrance and exit                  | Symbol codes are specific to Garmin                         |
| Segment                     | A stretch of line with one surface, such as a tunnel | Swim and run alternate by design; tunnels are exceptions    |
| Swim and run                | Tunnel and open track                                | Both domains have two main classes                          |
| Transition                  | A tunnel portal                                      | Athletes change gear at a transition; trains do not         |
| Distance to next transition | "Next station in 3.2 km"                             | A train display counts stations, not surface changes        |
| Waypoint strategy           | Read the timetable and the signal list               | Needs that data to exist                                    |
| Speed strategy              | Notice that the train slows down in a tunnel         | Speed is weak evidence in both domains                      |
| Landscape strategy          | Look up the line on a map to find the tunnel         | Needs an external map                                       |
| Sampling interval and gap   | Check the map every 500 m and miss a 200 m tunnel    | None                                                        |
| Sparse track                | A recording with one ping per minute                 | None                                                        |

The mapping shows the core concept: a classified stretch of a route, with a boundary where the class changes.
The landscape strategy performs the mapping from the track domain to the terrain domain: it maps a trackpoint coordinate to a terrain class through OpenStreetMap.
The mapping also exposes a gap in the train analogy: a train has no equivalent of the paired segment table, because that table only serves athletes who write numbers on a paddle.

The "next transition in x km" on a sports watch is generic.
It applies to any track whose points are classified as water or land, not to one course:

> distance to next transition(p) = length of the track from p to the first trackpoint after p whose terrain differs from the terrain at p.

Only the instance changes per race.

#### Worked instance: SwimRun Rhederlaag

To do: add the Rhederlaag GPX under `test-data/`, run it through the analysis and list the real transitions here, with the distance to the next transition at a few positions.
The instance will use the same classes as above: a course as the track, ordered segments, transitions and distance-to-next values.
