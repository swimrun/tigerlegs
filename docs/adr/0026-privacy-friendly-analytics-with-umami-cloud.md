# 26. Privacy-friendly analytics with Umami Cloud, stored in the EU

## 1. Status

Accepted on 30 November 2026, option A for now. This record and the guidebook came first, as the privacy principle in the guidebook asks, and the tracker went on the site in the same change. Revisit when a back end runs on our own server.

## 2. Context

The site has no analytics today, so nothing says which pages and features are used. Issue #11 *Add privacy-friendly usage analytics with Umami* asks for page views without cookies, a Do Not Track switch, and an update of the privacy principle in the same commit. It was written for an Umami that runs on our own EU server (ADR-0004), with the script on our own domain.

Umami offers a hosted service, Umami Cloud. At sign-up it asks for a data region, "This is where your data will reside. Once selected this cannot be changed." (observed on 30 November 2026; [screenshot of the sign-up page](../umami-cloud-select-data-region.png)), and the European Union was chosen. The tracker is one script tag with a website ID. The ID is not a secret: it stands in the HTML of every page.

What Umami says about itself is little. Its FAQ states that "Umami's web tracker does not use cookies" and that "GDPR compliance depends on how you configure and use it" (Umami, n.d.-a). It says nothing about IP addresses, localStorage, how visitors are told apart, or where data is stored; the FAQ gives no region. The tracker can be limited to domains, can be switched off when the browser sends Do Not Track, and can leave out the search part of the URL (Umami, n.d.-b).

A browser that loads a script from another server, and sends events to it, connects to that server, and the server therefore receives the IP address of the visitor. That is a property of the network and not of Umami. What Umami keeps of the address is not in the documentation that we read, so this record does not call the data anonymous.

## 3. Options

| Option                        | What it is                                                           | For                                                       | Against                                                                                          |
| ----------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A. Umami Cloud, EU region     | The script comes from `cloud.umami.is`; the data is stored in the EU | Nothing to host, update or repair; cookieless             | A third party receives the IP address of every visitor; a processing agreement has to be checked |
| B. Umami on our own EU server | The script and the data are ours (issue #11 as written)              | No third party; fits "the IP address goes to nobody else" | A server to run, secure and update; the old instance probably does not work                      |
| C. No analytics               | Nothing is measured                                                  | Nothing to explain                                        | No facts about what is used                                                                      |

## 4. Decision

Option A: Umami Cloud in the EU region, with these settings and rules.

- **Only on the production domain:** `data-domains="swimrun.group"`, so that development and forks record nothing.
- **Do Not Track is respected:** `data-do-not-track="true"`.
- **No search part of the URL:** `data-exclude-search="true"`.
- **One place:** the head of `SiteLayout.astro`, so that every page has it, the guidebook and ADR pages too.
- **Nothing about the track:** no trackpoint and no GPX content is ever sent, and no custom event holds one (issue #11).
- **The website ID is in the repository,** because it is public by design.
- **The statements change first:** the privacy principle of the guidebook, the About page in every language, the README and the chat answers that speak about privacy are updated before or in the same commit as the tag.

## 5. Consequences

- The privacy principle gets a line about Umami Cloud, and the promise "no analytics exist" is dropped (guidebook, chapter 5, point 6).
- A third party sees the IP address of every visitor on every page, which is a larger change than the opt-in terrain request to Overpass. The text for the visitor must say so.
- Open, to settle before the tag goes live: what Umami keeps of the IP address (read its source or its privacy policy, not a summary), whether a data processing agreement with Umami Cloud is needed and signed, and whether cookieless analytics needs consent for the visitors that we have (issue #11 lists this as an open point).
- A panel with the figures on the site is possible with a public share URL of Umami, or with its API, which needs a key that cannot sit in a static page; that is for a later issue.
- Revisit when Umami changes its terms or its region, or when option B becomes cheap to run.

## References

- Umami. (n.d.-a). *Frequently asked questions*. Retrieved November 30, 2026, from https://docs.umami.is/docs/faq
- Umami. (n.d.-b). *Tracker configuration*. Retrieved November 30, 2026, from https://docs.umami.is/docs/tracker-configuration
