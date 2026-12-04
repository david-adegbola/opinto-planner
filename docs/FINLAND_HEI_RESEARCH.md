# Finnish Higher Education Ecosystem Research & Integration Matrix

- **Last Updated:** 2026-12-04
- **Scope:** All **35 core Finnish Higher Education Institutions** (13 Research Universities + 22 Universities of Applied Sciences / *Ammattikorkeakoulut*) plus national cross-institutional infrastructures (**RIPA**, **Opin.fi / Digivisio 2030**, **FITech**).

---

## 1. Platform Landscape Across Finland

Finnish higher education institutions do **not** run a single uniform software stack, but they cluster cleanly into **four modular integration adapter families**:

| Adapter Family | Primary Systems | Real-World Student Data Integration | Public / Institutional API Reality |
|---|---|---|---|
| **A. Peppi + Lukkarikone** (`peppi_lukkarikone`) | Peppi Consortium SIS + Lukkarikone timetables | Live personal `.ics` subscription URL (`lukkarit.<domain>.fi` → Calendar Admin → Copy iCal link) + Moodle `.ics` | Peppi Open Data REST APIs require institution-specific API keys (not open to anonymous third-party apps). Live `.ics` subscription feeds work universally for every student without Haka SSO scraping. |
| **B. Funidata Sisu** (`sisu_calendar`) | Sisu SIS + Sisu Study Calendar / MyCourses / Moodle | Live `.ics` export from Sisu Study Calendar (`sisu.<domain>.fi`) and/or MyCourses/Moodle calendar subscription | Sisu/Kori curriculum structures exist, and some universities (e.g., Aalto `apigw.aalto.fi`) offer gated developer API gateways requiring institutional registration/keys. Personal `.ics` feeds work immediately for all Sisu students. |
| **C. TimeEdit** (`timeedit`) | TimeEdit scheduling (paired with Sisu or Peppi) | Live `.ics` subscription URL via TimeEdit → *Subscribe* → Copy iCal URL (e.g., LUT `eLUT`, LAB `eLAB`) | Public schedule search exists in TimeEdit UI; `.ics` subscription URLs are the standard, officially supported sync interface. |
| **D. LMS & National Cross-Study** (`moodle`, `generic_ics`, future `ripa` / `opin_fi`) | Moodle / eLearn / Itslearning / Canvas + RIPA / Opin.fi | Moodle `.ics` deadline feeds, uploaded `.ics` files, manual entry, and multi-institution feed combining | **RIPA** (Cross-Institutional Study Service) and **Opin.fi** (Digivisio 2030) use authenticated institution-to-institution APIs (Suomi.fi Palveluväylä / X-Road). Students combining courses across Finnish HEIs can connect `.ics` feeds from multiple institutions into one unified timetable today. |

---

## 2. Research Universities (13 Yliopistot)

| ID | Institution | Sector | Primary SIS | Timetable Platform | Primary Cities / Campuses |
|---|---|---|---|---|---|
| `helsinki` | University of Helsinki (HY) | University | Sisu | Sisu Calendar / Moodle | Helsinki (City Centre, Kumpula, Meilahti, Viikki) |
| `aalto` | Aalto University | University | Sisu | Sisu Calendar / MyCourses | Espoo (Otaniemi), Mikkeli |
| `tuni` | Tampere University (TAU) | University | Sisu | Sisu Calendar / TUNI Pakki | Tampere (City Centre, Hervanta, Kauppi), Pori |
| `utu` | University of Turku (UTU) | University | Peppi | Lukkarikone | Turku, Rauma, Pori |
| `oulu` | University of Oulu | University | Peppi | Lukkarikone | Oulu (Linnanmaa, Kontinkangas) |
| `jyu` | University of Jyväskylä (JYU) | University | Sisu | Sisu Calendar / Moodle | Jyväskylä (Seminaarinmäki, Mattilanniemi, Ylistönrinne) |
| `uef` | University of Eastern Finland (UEF) | University | Peppi | Lukkarikone | Joensuu, Kuopio |
| `lut` | LUT University | University | Sisu | TimeEdit | Lappeenranta, Lahti |
| `abo` | Åbo Akademi University | University | Peppi | Peppi / Studie.abo.fi | Turku, Vaasa |
| `hanken` | Hanken School of Economics | University | Sisu | Sisu Calendar / Moodle | Helsinki, Vaasa |
| `uwasa` | University of Vaasa | University | Peppi | Lukkarikone | Vaasa (Palosaari) |
| `ulapland` | University of Lapland | University | Peppi | Lukkarikone | Rovaniemi |
| `uniarts` | University of the Arts Helsinki | University | Peppi | Peppi / Lukkarikone | Helsinki (Töölö, Sörnäinen), Kuopio, Seinäjoki |

---

## 3. Universities of Applied Sciences (22 Ammattikorkeakoulut / UAS)

| ID | Institution | Primary SIS | Timetable Platform | Primary Cities / Campuses |
|---|---|---|---|---|
| `metropolia` | Metropolia UAS | Peppi | Lukkarikone | Helsinki (Myllypuro, Arabia), Espoo (Karamalmi), Vantaa (Myyrmäki) |
| `haaga-helia` | Haaga-Helia UAS | Peppi | Lukkarikone | Helsinki (Pasila, Haaga, Malmi), Porvoo, Vierumäki |
| `laurea` | Laurea UAS | Peppi | Lukkarikone | Vantaa (Tikkurila), Espoo (Leppävaara, Otaniemi), Hyvinkää, Lohja, Porvoo |
| `tamk` | Tampere UAS (TAMK) | Peppi / TUNI | Lukkarikone / TUNI | Tampere (Kuntokatu, Mediapolis) |
| `turkuamk` | Turku UAS | Peppi | Lukkarikone | Turku (Kupittaa, Linnankatu), Salo |
| `oamk` | Oulu UAS (Oamk) | Peppi | Lukkarikone | Oulu (Linnanmaa, Kontinkangas) |
| `jamk` | Jamk UAS | Peppi | Lukkarikone | Jyväskylä (Main Campus, Dynamo, Lutakko), Saarijärvi |
| `lab` | LAB UAS | Sisu | TimeEdit | Lahti (Niemi), Lappeenranta (Skinnarila) |
| `savonia` | Savonia UAS | Peppi | Lukkarikone | Kuopio (Microkatu), Iisalmi, Varkaus |
| `karelia` | Karelia UAS | Peppi | Lukkarikone | Joensuu (Tikkarinne, Wärtsilä) |
| `xamk` | South-Eastern Finland UAS (Xamk) | Peppi | Lukkarikone | Kouvola, Kotka, Mikkeli, Savonlinna |
| `hamk` | Häme UAS (HAMK) | Peppi | Lukkarikone | Hämeenlinna, Riihimäki, Valkeakoski, Forssa, Mustiala |
| `samk` | Satakunta UAS (SAMK) | Peppi | Lukkarikone | Pori, Rauma, Kankaanpää, Huittinen |
| `seamk` | Seinäjoki UAS (SeAMK) | Peppi | Lukkarikone | Seinäjoki (Frami) |
| `centria` | Centria UAS | Peppi | Lukkarikone | Kokkola, Ylivieska, Pietarsaari |
| `lapinamk` | Lapland UAS | Peppi | Lukkarikone | Rovaniemi, Kemi, Tornio |
| `diak` | Diaconia UAS (Diak) | Peppi | Lukkarikone | Helsinki (Kalasatama), Oulu, Pori, Pieksämäki |
| `humak` | Humak UAS | Peppi | Lukkarikone | Helsinki, Turku, Jyväskylä, Kuopio |
| `arcada` | Arcada UAS | Sisu | Sisu Calendar | Helsinki (Arabianranta) |
| `novia` | Novia UAS | Peppi | Lukkarikone | Vaasa, Turku, Raasepori, Pietarsaari |
| `vamk` | Vaasa UAS (VAMK) | Peppi | Lukkarikone | Vaasa (Palosaari) |
| `kamk` | Kajaani UAS (KAMK) | Peppi | Lukkarikone | Kajaani |

---

## 4. Architectural Implications
1. **One Core Engine:** Course management, `Europe/Helsinki` timetable rendering, deterministic conflict detection, travel-time checks, compromise recommendations, and scenario comparisons are **100% institution-agnostic**.
2. **Modular Connector Adapters:** Institution-specific parsing (course code patterns, room/building extraction, `.ics` quirks, and future REST APIs) lives exclusively behind `InstitutionDataAdapter` implementations in `packages/uef-connectors`.
3. **Cross-Institutional Study (RIPA / FITech / Opin.fi):** Every course optionally carries its own `institutionId` (and every student can subscribe to `.ics` feeds from multiple Finnish institutions). The travel-time engine evaluates transitions across **different buildings, different campuses in the same metro area (e.g., Helsinki ↔ Espoo Otaniemi), and different Finnish cities (e.g., Joensuu ↔ Kuopio, Helsinki ↔ Tampere)**.
4. **Strict Data Provenance:** Never fabricate API endpoints, attendance policies, or recordings for any institution. All institution-specific `.ics` feeds preserve `source_type` and `last_synced_at`.
