# Launch Tigerlegs app

Hieronder eerste opzet tekst. We gaan hme nu over twee weken verdelen, zodat ik nog wat kan doorontwikkelen aan de app, en het 2e deel van de blogpost.

---

# TigerLegs staat online. Wie wil ’m proberen?

*Een eerste bèta om SwimRun-parcoursen samen te bekijken, je race voor te bereiden en straks ook onderweg te zien hoe ver je nog moet.*

**Bart van der Wal**

Je krijgt van je swimrunmaatje een GPX doorgestuurd. ‘Deze doen?’ Twintig kilometer, staat erbij. Mooie route. Maar hoeveel daarvan zwemmen we? Waar zit de langste oversteek? En hebben we vóór die zwem nog een stuk waarop we rustig wat kunnen eten, of moeten we daar eerder aan denken?

Dat zijn de vragen die ik zelf heb als ik een parcours bekijk. Dus heb ik iets gebouwd. Het heet **TigerLegs** en de eerste publieke bèta staat online.

https://swimrun.group/tigerlegs/

## Wat voor SwimRun is dit?

Het idee achter TigerLegs is dat je een parcours met iemand kunt delen en samen kunt bekijken waar je gaat lopen en zwemmen. In de bèta open je een GPX-bestand en krijg je een kaart met daarnaast de afstanden per onderdeel. Zwemmen in meters, lopen in kilometers. Klik op een afstand en je ziet welk stuk van het parcours erbij hoort. Je kunt een wedstrijdroute gebruiken, maar ook een opname van een rondje dat je zelf hebt gedaan en aan iemand wilt laten zien.

Een parcours wil ik ook in één regel aan iemand kunnen omschrijven. Hoeveel swims en runs zijn het? Hoeveel kilometer in totaal, en hoe is die afstand verdeeld over zwemmen en lopen? En dan zijn er nog twee getallen die ik zelf altijd zoek: **de langste swim en de langste run**. Een kilometer zwemmen verdeeld over vijf oversteekjes voelt heel anders dan één keer een kilometer. Die twee langste stukken wil ik daarom ook in het overzicht opnemen.

De volgorde doet er trouwens net zo goed toe. Als de langste zwem pas na twee uur komt, wil ik weten wat ervoor zit. Een lekker lang loopstuk? Dan kunnen we daar misschien wat eten en drinken. Drie korte wissels achter elkaar? Dan zoek ik liever een ander moment voor die gel. Ik heb meestal al genoeg gedoe met m’n paddles. 😉

## Hoe ik aan een tijger kwam

Deze blog begon met Sander en mij op weg naar het WK Ötillö. Inmiddels schrijven Lex, Ailsa, Robert en Frank ook mee. En voor wie mij vooral kent van Het Rondje Eilanden: ik ben ook docent hbo-ICT en softwaredeveloper. In deze nieuwe *age of AI* leek het me wel aardig om die bezigheden eens bij elkaar te brengen en iets te bouwen dat ik zelf zou willen gebruiken.

In juni begon ik aan een project dat heel fantasievol `gpx-to-swimrun-segments` heette. In juli kwam tijdens een brainstorm met ChatGPT het idee erbij om ook iets voor Garmin te maken. Eind oktober kreeg het project z’n huidige naam. **TigerLegs** is een knipoog naar Team Groot Rondje Eilanden, oftewel TGRE. Tijgers kunnen trouwens behoorlijk goed zwemmen. En voor wie van vergezochte afkortingen houdt, staat TIGERLegs ook nog voor *Terrain-Informed Gpx Extractor: LEts Go Swimrun!*

De code staat sinds kort open source op GitHub. Ik heb ook een fork op mijn eigen account. In het Guidebook staat meer over hoe het begon en hoe het werkt.

- Project: https://github.com/swimrun/tigerlegs
- Mijn fork: https://github.com/bartvanderwal/tigerlegs
- Guidebook: https://swimrun.group/tigerlegs/guidebook.html

## Skull Island ligt er elke keer anders bij

Tegen het einde van de SwimRun in de Rhederlaag ligt een schiereiland dat ik altijd *Skull Island* noem. Van bovenaf lijken de twee meertjes net de oogkassen van een schedel. Na een langere aanzwem kom je aan op de punt. Dan loop je een stukje, maak je een korte oversteek, loop je over een strookje land en hup, weer het water in.

Op de totale afstand stellen die twee oversteekjes weinig voor. Maar als je ze bij het uitlezen van de GPX weg afrondt, lijkt het op de kaart ineens alsof je daar gewoon een eindje doorloopt. Terwijl je juist twee keer het water in gaat, met dat kleine strandje ertussen. Dat is voor mij precies het stukje dat je na afloop nog aan iemand vertelt.

Bij Het Rondje Eilanden ligt de route inmiddels vrij duidelijk vast. In de Rhederlaag hangt het er soms vanaf hoe dicht de begroeiing is. Op de schetsen onderaan zie je twee loopvarianten. Bij **a** loop je over het schiereiland, bij **b** blijf je dichter bij de oever. Bij hoogwater kan die oever deels onder water staan. Het water in de Rhederlaag beweegt mee met de IJssel. En tijdens het broedseizoen, grofweg van april tot half juni, laat ik de eilanden sowieso met rust en kies ik een andere route.

Als ik je zo’n GPX stuur, wil ik dus ook kunnen zeggen: *dit is de variant die wij toen deden*. Dat is meteen een mooie test voor TigerLegs. Een parcoursbestand heeft soms markeringen bij de instap en uitstap. Een horloge-opname heeft vaak tijdstippen, dus daar kan de app ook naar snelheid kijken. En als je terreindata aanzet, kan TigerLegs meewegen waar volgens OpenStreetMap water ligt. Juist bij die korte zwems ben ik benieuwd hoeveel daarvan in de praktijk overeind blijft.

Misschien is dit ook waarom ik SwimRun zo leuk vind. Bij triathlon denk ik al snel aan een boei, een pylon en een tijd die ik de volgende keer wil verbeteren. Bij SwimRun denk ik eerder aan dat ene stuk waar je samen het water uit kwam en je maatje zei: ‘Volgens mij moeten we dáár weer erin.’ Je doet een wedstrijd en ondertussen beleef je met z’n tweeën een verhaal.

De organisatoren van de Noorse **Rockman Swimrun** hebben daar in de Lysefjord zelfs een soort sprookje van gemaakt. Ze vertellen over hun parcours alsof je in de voetsporen van Rockman treedt en zelf het volgende hoofdstuk van zijn legende meemaakt. In de Rhederlaag moeten we het voorlopig doen met twee meertjes en mijn nogal vrije interpretatie van een schedel. Maar je snapt het idee.

https://www.rockmanswimrun.com/rockman-info

## Hoe ver nog tot het water?

Tijdens een wedstrijd wil ik soms gewoon even op mijn pols kijken. Hoe ver is het nog tot de volgende wissel? En hoe lang is de zwem die eraan komt? Dat is het idee achter de **Garmin-app** waar ik nu aan werk. Vooral handig als de afstanden op m’n paddle alweer half zijn weggeveegd.

**Heb je een Garmin en wil je straks testen? Laat hieronder even weten welk model je hebt.** Ik zoek juist mensen met verschillende horloges. Later wil ik ook kijken wat er mogelijk is met Apple Watch, Coros en andere merken waar je als ontwikkelaar iets voor kunt maken.

Als de Garmin-app goed werkt, wil ik kijken of ik er op termijn een betaalde app van kan maken. Daarmee hoop ik een deel van de hostingkosten terug te verdienen en verder te bouwen aan bijvoorbeeld swimrunprofielen op de website. Op de site zit ook al een eenvoudige chat, ROAARRS, want dat schijnt tegenwoordig verplicht te zijn. 😉 En ik werk aan een functie waarmee je een trainingsweek kunt samenstellen. Die twee zijn allebei nog in ontwikkeling.

## Wie heeft er een GPX voor me?

**Probeer de bèta** met het voorbeeld van de Rhederlaag of met een wedstrijdparcours of trainingsrondje dat je goed kent. Ik ben vooral benieuwd naar bestanden waarvan je zelf weet waar de wissels zitten. Maakt TigerLegs van twee zwemmetjes één lange zwem? Zet hij een wissel op de verkeerde plek? Of mist hij precies het korte oversteekje dat jouw rondje zo leuk maakt?

https://swimrun.group/tigerlegs/

Laat het me weten in de reacties of meld het via GitHub Issues. Je mag me het GPX-bestand ook rechtstreeks sturen. Met ‘bij die tweede steiger gingen we erin en bij dat strandje kwamen we eruit’ kan ik al een heel eind komen.

https://github.com/swimrun/tigerlegs/issues

En als je gewoon een mooi rondje hebt waarvan je denkt *dit moeten jullie eens samen doen*, stuur dat vooral ook.

Bart

---

<!-- Plaats hier de Skull Island-schatkaart. -->

*Skull Island, Rhederlaag. Na de lange aanzwem volgt loopvariant a of b. Dan twee korte oversteekjes, met een stukje land ertussen.*

<!-- Plaats hier de Tiger Island-illustratie met ROAARRS. -->

*Tiger Island. Dezelfde meertjes, maar nu kijkt ROAARRS terug.*



**Heb je een
![alt text](image.png)
Bron: Google maps: https://www.google.nl/maps/@52.0050237,6.0541169,924m/data=!3m1!1e3?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D

![alt text](image-1.png)

Bron: https://www.hetrondjeeilanden.nl/wedstrijd/parcours/


Initiele Skull variant voor onderaan de blog post:

![alt text](image-2.png)


Tiger variant als alternatief voor erbij:

![alt text](image-3.png)

Tijgerskull variant:
![alt text](image-4.png)
