# 23. Summary of a course: count, total and longest, with swims in metres and runs in kilometres

Date: 2026-11-29

## 1. Status

Proposed.

## 2. Context

The [ADR-0007](./0007-compact-segment-table-format.md) decided how the segment table shows distances and rounds them, and gave the table one totals row. A swimrunner who looks at a course wants more than that: the number of swims and runs, the total of each, and the longest swim and the longest run. These are the figures on which people choose a race or a series, and the longest swim says most about whether a course is within reach.

Three questions are open:

1. Where do these figures go?
2. From which numbers are they calculated: the rounded values of the rows or the exact distances?
3. In which unit and notation are they shown?

## 3. Options

### 3.1 Where the summary goes

| Option                           | What it is                                                                        | For                                                         | Against                                                            |
| -------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| A. Rows in the foot of the table | Count, total and longest are rows under the table, in the columns of swim and run | Same columns and units as the rows above; one place to look | The foot is below a long table and can be out of sight             |
| B. A block above the table       | A list with the same figures next to the title of the course                      | Visible at once, without scrolling                          | Repeats units and labels; the figures are apart from their columns |
| C. Both                          | A and B                                                                           | Both advantages                                             | Two places to keep in step                                         |

### 3.2 From which numbers

| Option                     | What it is                                                                     | For                                                    | Against                                                                 |
| -------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------- |
| A. Sum of the rounded rows | Add the numbers that the table shows                                           | The total always equals the column                     | Rounding errors add up: many short swims drift away from the real total |
| B. Round the exact sum     | Add the exact distances, and round the result once with the rule of its column | The total is as close as possible to the real distance | The total can differ from the sum of the visible rows by a few steps    |

## 4. Decision

The summary is three rows in the foot of the table (option A of section 3.1), calculated from the exact distances (option B of section 3.2). A block above the table is not excluded, but it is not part of this decision.

### 4.1 Rows

| Row     | Swim column                        | Run column                            |
| ------- | ---------------------------------- | ------------------------------------- |
| Count   | Number of swim segments            | Number of run segments                |
| Total   | Sum of all swims, in metres        | Sum of all runs, in kilometres        |
| Longest | The longest single swim, in metres | The longest single run, in kilometres |

- A count is a count of segments, not of rows. A row of the table is a pair of a run and a swim (ADR-0007, section 3.1), so the number of rows is not the number of swims.
- Breaks (segments of the type `unclassified`) are not counted and not added to a total or a longest.
- The columns that hold no figure for a row, such as the cumulative distance, the detection and the confidence, show a dash (—), as the empty cells in ADR-0007.

### 4.2 Rounding

The rules of ADR-0007, section 3.2, stay: a swim is rounded to the nearest 50 metres and a run to the nearest 0.1 km, which is 100 metres. They apply to each figure once, after the calculation:

- **Total:** the exact distances are added and the sum is rounded once. The total can therefore differ from the sum of the visible rows. Example: three swims of 330 m are shown as 350 m each, which adds up to 1050 m, and the total is 990 m, shown as 1000 m. The total is the better figure for the distance of the course; the rows are the better figures to write on a paddle.
- **Longest:** the exact longest distance is rounded once. Rounding never changes the order of two numbers, so the longest figure is always equal to the largest figure of that column in the table.
- **Count:** a whole number, nothing to round.

The reasons for 50 m and 0.1 km are those of ADR-0007. Section 4.3 gives the reason for the choice that this ADR keeps: rounded distances over exact ones.

### 4.3 Why round: easy to remember over exact

The table is made to be learned before a race and used on the course, not to be audited. So where the two pull apart, **a distance that is easy to remember wins over a distance that is exact**. Three reasons:

1. **Round numbers make a pattern.** A course is remembered as a sequence, and a sequence of 50, 150, 150, 50, 50, 50 is learned in a few seconds, where 47, 163, 148, 52, 38, 55 is not. Example, the last part of Het Rondje Eilanden with the distances as published for that course: swims of 50, 150, 150, 50, 50 and 50 m, and runs of 800 and 900 m, then 100, 150, 300 and 350 m. Recoding a long list into a few familiar groups is how people hold more in memory (Miller, 1956). The exact figures break the groups: two swims of 30 m and 70 m are two different numbers, while rounded they are both 50 m.
2. **Exact distance is not exact time.** Speed in the water and on the land varies with the current, the terrain, the shoes and the paddles, so a distance does not turn into a time with more than a rough precision anyway. A short crossing also costs a roughly fixed amount of transition time, whatever its length (a crossing of 15 m costs relatively much compared with its distance). For planning, the existence of the crossing matters more than its last ten metres. This is the experience of the developer as a swimrunner, for example at the end of the Rhederlaag course; it is not measured.
3. **The error of the rounded rows is small, and it partly cancels.** If the exact distances are spread evenly between two steps, a swim rounded to 50 m is off by between −25 m and +25 m, with an average of 0 and a standard deviation of 50/√12 ≈ 14 m. For *n* swims that are independent of each other, the sum of the rounded rows is off from the exact sum by about 14·√*n* m: about 48 m for 11 swims, which is 3% of a course of 1,500 m. With the same reasoning, 11 runs of 0.1 km steps differ about 0.1 km in total. This is not the law of large numbers, which says that an average converges; it is only the statement that independent errors partly cancel, so the difference between the sum of the rows and the total stays small for a course of ten swims or more.

The reasoning has two limits, and both are accepted:

- **Short courses.** With few swims the errors do not cancel much, and a total can differ visibly from the sum of the rows. This is why the total is calculated from the exact distances (section 4.2), so that the figure of the course is as close as possible to the truth, and only the rows are rounded for memory.
- **Not independent.** If many swims have nearly the same exact length, for example 35 m, all of them round the same way, and the errors add up instead of cancelling. A swim shorter than 25 m rounds to 0 m, which is the extreme case, see section 5.

### 4.4 Units and notation

- **Swims in metres, runs in kilometres**, in every row and for every size. A swim of 2200 m is not shown as 2.2 km, and a run of 800 m is shown as 0.8 km. The two columns are different kinds of distance, and a swimrunner thinks of a swim in metres and of a run in kilometres.
- **The unit is in the column heading** ("Swim (m)", "Run (km)"), not in each cell, so that the cells stay short and can be compared.
- **A run has one decimal**, also when it is whole ("10.0"), so that the column lines up. A swim is a whole number.
- **The notation follows the language of the page**: a decimal comma in Dutch, French and German, a point in English, and no thousands separator, as `localizeNumber` in `src/client/numbers.ts` does for the other distances. The calculation hands over text with a point; the display turns it into the notation of the language.
- **The labels are interface text**, so they are in the data files of the four languages and not in the code (see the rule on interface texts in AGENTS.md).

## 5. Consequences

- `SegmentTotals` holds the number of runs and swims, and the longest run and swim, next to the totals. Everything that makes a `SegmentTotals` has to supply them, such as the empty state of the Extractor and the stories of the component.
- Both renderers of the table, the React component and `renderTable`, show the three rows, with the ids `count-row`, `totals-row` and `longest-row`, so that tests and the browser can find them.
- A test per rule: the count skips breaks, the longest is rounded once, and the total of the rounded rows may differ from the total row. The unit tests of `calculateTotals` cover the first two.
- The difference between the total and the sum of the rows can surprise a reader who adds up the column. Section 4.2 gives the reason, and the guidebook can point to it when this comes up.
- A summary above the table (option B of section 3.1) can be added later without changing the calculation, because it reads the same `SegmentTotals`.
- **Open: short swims.** A swim that is clearly water but shorter than 25 m rounds to 0 m, and `cleanSegments` turns it into a break and joins it with its neighbours (`segment-cleaner.ts`). That removes the crossings that are worth remembering, such as the two short crossings near the end of the Rhederlaag course. The intention is that a short swim with clear evidence of water is kept. What counts as clear evidence (confirmation by the water data of OpenStreetMap, or the agreement of several strategies), and whether such a swim is shown as 50 m, is not decided here; it is issue #157 *Keep a short swim in the table when the evidence for water is clear*, with a test on the tracks of Rhederlaag and Rügen.
- Revisit when a course is shown with a unit that is not metric, or when a race has swims of several kilometres where 50 m is too fine to read.

## References

- Miller, G. A. (1956). The magical number seven, plus or minus two: Some limits on our capacity for processing information. *Psychological Review, 63*(2), 81–97. https://doi.org/10.1037/h0043158
- ADR-0007. (2026, June 15). *Compact segment table format (no empty cells)*. [docs/adr/0007-compact-segment-table-format.md](./0007-compact-segment-table-format.md)
