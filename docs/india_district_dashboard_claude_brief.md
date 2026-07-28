# India District-Level Development Dashboard
## Claude-ready brief: indicator catalogue, source map, and design constraints

### Purpose
This document can be uploaded directly to Claude as a requirements brief for designing an India-wide, district-level development dashboard. It prioritises indicators with defensible district coverage and identifies state-level context, programme proxies, and data limitations.

## Ready-to-use instruction for Claude
```text
Use this brief as the requirements document for an India district-level development dashboard.

Design a landscape-format, decision-oriented dashboard that:
1. Organises indicators into Health and Nutrition, Education and Skills, Gender Equity, Economic Security and Livelihoods, Basic Services, and Demography/Social Inclusion.
2. Prioritises direct district estimates. State-only indicators must be displayed as contextual benchmarks, not imputed district values.
3. Shows the source, reference year, geography scope, rural/urban scope, and source type beside every value.
4. Visually distinguishes surveys, assessments, censuses, and administrative/programme systems.
5. Supports an India map, district comparison, trends only where methods are comparable, subgroup breakdowns, and source/caveat tooltips.
6. Does not create a composite ranking unless the methodology, direction, normalisation, weights, missing-data rules, and reference years are explicit.
7. Uses Local Government Directory codes as the current district master and retains source boundary vintages.

Please produce:
- a proposed dashboard information architecture;
- page/module wireframes in text;
- a prioritised MVP indicator list;
- filter and interaction specifications;
- a data model and update pipeline;
- indicator metadata and caveat rules;
- recommended visualisations for each domain;
- a phased implementation plan.
```

## Geography and evidence labels
| Label | Meaning |
|---|---|
| D | Direct district estimate or district administrative total |
| RD | Rural-district estimate or rural programme coverage only |
| S | Reliable official reporting mainly at state/UT level |
| ND | Natural division or a group of adjoining districts |
| P | Administrative/programme proxy, not a population prevalence estimate |
| C11 | District baseline from Census 2011; nationally comparable but dated |

## Indicator catalogue
### 1. Health and nutrition
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Child nutrition | Stunting, wasting, severe wasting, underweight, overweight among children under five | D | NFHS-5 | Headline outcome measures; show survey year and uncertainty where available. |
| Anaemia | Anaemia among children 6-59 months, women 15-49, pregnant women, and men | D | NFHS-5 | Keep age and pregnancy groups separate. |
| Infant feeding | Early breastfeeding, exclusive breastfeeding, complementary feeding, minimum acceptable diet | D | NFHS-5 | Behaviour and feeding-practice indicators, not nutritional outcomes. |
| Maternal care | First-trimester ANC, 4+ ANC visits, IFA use, institutional delivery, skilled attendance, postnatal care | D / P | NFHS-5; HMIS | Use NFHS for population coverage and HMIS for current service reporting. |
| Child health services | Full immunisation, zero-dose/partial immunisation, ORS and zinc, ARI care seeking | D / P | NFHS-5; HMIS | Do not put survey and administrative values on one trend line without explanation. |
| Reproductive health | Modern contraceptive prevalence, unmet need, adolescent pregnancy or motherhood | D | NFHS-5 | Separate spacing and limiting methods where useful. |
| NCD risks | Hypertension, elevated blood glucose, underweight, overweight/obesity, tobacco use | D | NFHS-5 | Screening measures and self-reported behaviours are not diagnosed disease prevalence. |
| Mortality | IMR, neonatal mortality, under-five mortality | S / ND; D-P proxy | SRS; CRS/HMIS | Do not present NFHS as a robust nationwide district IMR source. Label district administrative rates precisely. |
| Maternal mortality | MMR at state level; reported maternal deaths and review completion at district level | S; D-P proxy | SRS; HMIS | District MMR is usually unstable; use rolling reported counts and completeness flags. |
| Health access | Insurance coverage, public-facility use, facility density, service utilisation | D / P | NFHS-5; HMIS; Mission Antyodaya | Facility presence does not imply staffing, functionality, or quality. |

### 2. Education and skills
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Grade 3 competency | Language and mathematics achievement/proficiency for Grade 3 | D | PARAKH Rashtriya Sarvekshan 2024 | Best fit for curriculum-linked grade-level competency. |
| Historical learning outcomes | Grade 3, 5, 8, and 10 subject performance | D | NAS archive | Assessment cycles and instruments are not automatically comparable over time. |
| Foundational learning | Grade 3 reading Grade 2 text; subtraction; Grade 5 reading and division | RD | ASER 2024 | Rural household assessment, including children outside school; concept differs from PARAKH. |
| Enrollment | Enrollment by stage, age, sex, social group, and disability; GER/NER where valid | D | UDISE+ | Represents children recorded in recognised schools. |
| Progression | Transition, retention, dropout, completion, and repetition rates | D | UDISE+ | Show education stage, cohort definition, and year. |
| Education equity | Gender parity, girls transition/dropout, SC/ST participation, CWSN enrollment | D | UDISE+ | Pair counts with relevant denominators. |
| Teachers | Pupil-teacher ratio, single-teacher schools, trained teachers, subject-teacher availability | D | UDISE+ | District averages can hide schools with no teacher or no subject teacher. |
| School infrastructure | Functional toilets, drinking water, electricity, handwashing, library, computers, internet, ramps | D | UDISE+ | Keep availability and functionality separate. |
| Early childhood education | Preschool attendance, Anganwadi attendance, school-based pre-primary enrollment | D / RD | NFHS-5; ASER; UDISE+ | UDISE+ alone does not cover all Anganwadi-based provision. |
| Higher education | Colleges and universities, enrollment by institution location, female share, programme mix | D-derivable / S | AISHE | Avoid district GER unless student residence and cross-district commuting are addressed. |

### 3. Gender equity
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Child marriage | Women aged 20-24 married before age 18 | D | NFHS-5 | Strong district outcome; based on a retrospective cohort. |
| Adolescent pregnancy | Women aged 15-19 already mothers or pregnant | D | NFHS-5 | Small district samples may have wide uncertainty. |
| Girls education | Girls enrollment, secondary transition, retention, dropout, and parity | D | UDISE+; AISHE | Secondary progression is usually more informative than primary enrollment. |
| Women labour-force participation | Female LFPR, worker-population ratio, unemployment rate | S; D-C11 baseline | PLFS; Census 2011 | No current nationally representative official district LFPR series. |
| Women in MGNREGA | Share of person-days, women workers, average days, women completing 100 days | D / P | MGNREGA MIS | Programme participation is not overall employment. |
| Women collectives | SHGs, members, households mobilised, bank linkage, community funds | D / RD-P | DAY-NRLM | Measure programme reach, not economic empowerment by itself. |
| Financial inclusion | Female share of deposits/accounts, deposits per adult woman where available | D | RBI DBIE / BSR | Deposits indicate financial depth, not earnings or control of resources. |
| Menstrual health | Women aged 15-24 using hygienic menstrual protection | D | NFHS-5 | Useful dignity, health, and access indicator. |
| Sex composition | Sex ratio, child sex ratio, sex ratio at birth | D / P | NFHS-5; Census; CRS | Use multi-year values and display registered-birth counts for sex ratio at birth. |
| Women safety - optional | Reported crimes against women and case-processing indicators | D / P | NCRB / state police | Reported crime is not prevalence; affected by reporting and registration practices. |

### 4. Economic security and livelihoods
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Economic output | Per-capita District Domestic Product, total DDP, sector shares, growth | D where published | State Directorates of Economics and Statistics | Closest district-wide proxy for average income, but it measures production, not household disposable income. |
| Multidimensional poverty | MPI headcount ratio, intensity, score, and deprivation components | D | NITI Aayog National MPI | Not an annual income-poverty measure. |
| Employment structure | Worker participation, main/marginal workers, cultivators, agricultural labourers, other workers | D / C11 | Census 2011 | Nationally comparable but dated. |
| Rural employment security | Work demanded/received, person-days, days per household, wages, 100-day households, payment timeliness | D / P | MGNREGA MIS | High demand may reflect both programme reach and distress. |
| Banking depth | Deposits per capita, credit per capita, credit-deposit ratio, branches per 100,000 people | D | RBI DBIE / BSR | Align bank-centre data to current district boundaries. |
| Enterprise base | Registered MSMEs per working-age population, sector mix, women-owned units | D / P | Udyam / NDAP | Registration does not cover the entire informal economy. |
| Agricultural structure | Operational holdings, average holding size, marginal/small share, female-operated holdings, irrigation | D | Agriculture Census | District release timing and vintage may vary. |
| Agricultural production | Area, production, yield, crop diversity, irrigated-area share | D | DES Agriculture | Compare similar crops, seasons, and agro-climatic contexts. |
| Social protection | Pension beneficiaries, housing completion, work participation, scheme coverage | D / P | Programme dashboards | Use an independently estimated eligible denominator where possible. |

### 5. Basic services, housing, and connectivity
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Household living conditions | Improved water, sanitation, electricity, clean cooking fuel, housing quality | D | NFHS-5 | Survey-based population coverage. |
| Rural tap water | Households with tap connections; schools/Anganwadis with tap water; water-quality tests | RD / P | Jal Jeevan Mission | Connection coverage is not the same as regular, safe water availability. |
| Rural sanitation | ODF Plus status, solid/liquid waste management, community sanitation assets | RD / P | SBM-G | Administrative status; retain verification fields. |
| Rural housing | Targets, sanctioned and completed PMAY-G houses, completion rate and time | RD / P | PMAY-G | Programme delivery, not total housing need. |
| Connectivity | All-weather roads, transport, broadband, common service centres, banks, post offices | RD / P | Mission Antyodaya | Rural-village coverage only. |
| Service presence | Villages with schools, Anganwadis, subcentres, PHCs, markets, PDS and veterinary facilities | RD / P | Mission Antyodaya | Complement presence with functionality, staffing, and distance. |
| Civil registration | Birth/death registration, registered births/deaths, completeness | D / P | NFHS-5; CRS | Do not calculate mortality rates without assessing registration completeness. |

### 6. Demography and social inclusion
| Indicator family | Candidate indicators | Geo. | Preferred source | Key caveat |
|---|---|---|---|---|
| Population structure | Population, density, rural-urban share, children, working-age population, age structure | D / C11 | Census 2011 | Use as a structural baseline unless a transparent projection method is applied. |
| Literacy and attainment | Overall/female literacy, secondary completion, higher education attainment | D / C11 | Census 2011; NFHS-5 | Literacy and current enrollment are different concepts. |
| SC/ST inclusion | Population share and education/health gaps where sample sizes allow | D | Census; UDISE+; NFHS-5 | Publish subgroup outcomes only where precision and disclosure rules permit. |
| Disability inclusion | Persons with disabilities, CWSN enrollment, accessible schools | D | Census; UDISE+; NFHS-5 | Definitions differ across sources. |
| Migration and work status | In/out migration, reason for migration, main/marginal work status | D / C11 | Census 2011 | Useful for typologies but dated for current migration flows. |

## Indicators requiring special treatment
| Concept | Required treatment |
|---|---|
| District IMR | Use official SRS at state/UT or natural-division level. At district level, separately label administrative reported infant deaths per 1,000 reported/registered live births and show completeness. |
| District MMR | Do not rank districts on annual MMR. Use state SRS MMR plus district maternal-death counts, review coverage, and multi-year rolling values. |
| FLN | Keep ASER basic-skills results separate from PARAKH curriculum-linked competency. Do not create a combined learning score. |
| Women LFPR | Show PLFS at state/UT level. At district level use Census 2011 as a baseline and current programme proxies such as MGNREGA and SHG participation. |
| Average income | Use per-capita DDP where state DES publishes it, labelled economic output per resident. Complement with MPI, banking, enterprise, and MGNREGA indicators. |
| College enrollment | Show enrollment in institutions located in the district and institution density. Avoid district GER unless student residence is known. |
| Census variables | Label all Census-derived indicators as 2011 baselines and do not silently present them as current. |
| District boundaries | Use LGD codes as the current master and retain original source district names, codes, and boundary vintages. |

## Recommended MVP: approximately 30-35 headline indicators
| Domain | Headline indicators |
|---|---|
| Health and nutrition | Stunting; wasting; child anaemia; women anaemia; 4+ ANC; institutional delivery; full immunisation; modern contraceptive prevalence |
| Education | Grade 3 language; Grade 3 mathematics; ASER reading; ASER arithmetic; secondary enrollment; transition; dropout; PTR; functional girls toilets; school internet |
| Gender equity | Child marriage; adolescent pregnancy; girls secondary transition; women share of MGNREGA person-days; SHG household coverage; female deposit share; state female LFPR |
| Economic security | Per-capita DDP; MPI headcount; MPI intensity; MGNREGA average days; deposits per capita; credit-deposit ratio; MSME density |
| Basic services | Improved sanitation; clean cooking fuel; rural tap-water coverage; electricity; PMAY-G completion; rural connectivity |

## Source register and links
| Source | Coverage | Geo. | Type / frequency | Official link |
|---|---|---|---|---|
| NFHS-5 | Health, nutrition, gender, household services | D | 2019-21 survey | https://www.data.gov.in/catalog/national-family-health-survey-5-nfhs-5-india-districts-factsheet-data-provisional |
| HMIS | Health service delivery and reported events | D / P | Monthly/annual administrative data | https://hmis.mohfw.gov.in/ |
| Sample Registration System | IMR, NMR, U5MR, MMR and vital statistics | S / ND | Official mortality estimates | https://censusindia.gov.in/census.website/en/data/srsstat |
| Civil Registration System | Registered births, deaths, and civil registration | D / P | Continuous administrative system | https://crsorgi.gov.in/ |
| UDISE+ | Enrollment, progression, teachers, school infrastructure | D | Annual administrative census | https://udiseplus.gov.in/ |
| ASER 2024 | Rural enrollment and foundational reading/arithmetic | RD | Household assessment | https://asercentre.org/aser-2024/ |
| PARAKH PRS 2024 | Grade 3, 6, and 9 curriculum-linked competency | D | School-based assessment | https://parakh.ncert.gov.in/prs-reports-2024 |
| NAS archive | Historical school learning outcomes | D | Assessment archive | https://ncert.nic.in/NAS.php?ln=en |
| AISHE | Higher-education institutions, enrollment, programmes, faculty | D-derivable / S | Annual institutional survey | https://aishe.gov.in/ |
| PLFS | LFPR, worker-population ratio, unemployment | S | Official labour-force survey | https://esankhyiki.mospi.gov.in/catalogue-main/catalogue?product=PLFS |
| NITI National MPI | Multidimensional poverty and deprivation components | D | NFHS-based analytical release | https://www.niti.gov.in/node/875 |
| Census Population Finder | Demography, literacy, work, social groups, migration | D / C11 | 2011 census baseline | https://censusindia.gov.in/census.website/en/data/population-finder |
| MGNREGA MIS | Rural employment demand, person-days, wages, women participation | D / P | Current programme MIS | https://mnregaweb4.dord.gov.in/netnrega/nrega_ataglance/At_a_glance.aspx |
| DAY-NRLM | SHGs, households mobilised, bank linkage, community funds | D / RD-P | Current programme MIS | https://nrlm.gov.in/ |
| RBI DBIE / BSR | Deposits, credit, branches, district banking indicators | D | Banking administrative statistics | https://data.rbi.org.in/ |
| Agriculture Census | Operational holdings, size, irrigation, gender of holder | D | Periodic census | https://agcensus.da.gov.in/DatabaseHome.aspx |
| DES Agriculture | Crop area, production, and yield | D | Annual administrative statistics | https://data.desagri.gov.in/website/apy-query-report-crop-season-web |
| Jal Jeevan Mission | Rural household tap connections and water programme data | RD / P | Live programme MIS | https://jaljeevanmission.gov.in/ |
| SBM-G | Rural sanitation and ODF Plus | RD / P | Programme dashboard | https://sbm.gov.in/SBMGDashboard/DistrictDashboard.aspx |
| PMAY-G | Rural housing sanctions and completions | RD / P | Programme dashboard | https://pmayg.nic.in/ |
| Mission Antyodaya | Rural infrastructure and service presence | RD / P | Village-level administrative survey | https://missionantyodaya.dord.gov.in/ |
| NDAP | Cross-source data discovery and integration | Varies | Aggregator; link back to primary source | https://ndap.niti.gov.in/ |
| Local Government Directory | Current district codes and boundary master | D | Geographic reference system | https://lgdirectory.gov.in/ |

## Recommended dashboard architecture
- **National overview:** Map, domain scorecards, distribution, state benchmark, last-updated and source mix.
- **District profile:** One district across all domains, peer comparison, strengths/gaps, source and year timeline.
- **Domain modules:** Health; education; gender; economic security; basic services; demography and inclusion.
- **Equity view:** Sex, rural/urban, social group, disability, and age breakdowns where source precision permits.
- **Systems view:** Administrative service delivery, facilities, staffing, programme coverage, and reporting completeness.
- **Data quality view:** Coverage, missingness, boundary mismatch, survey confidence, administrative completeness, and update status.

## Core filters and interactions
- State/UT, district, rural/urban scope, year/reference period, domain, indicator, sex, social group, age group, and source type.
- Map selection, peer district comparison, state benchmark, percentile distribution, download, and a source/caveat panel.
- Trend charts only when the indicator definition, instrument, geography, and denominator are comparable across periods.
- No default league table combining mixed years or mixed evidence types.

## Minimum data model
```text
indicator_id
indicator_name
domain
district_lgd_code
source_district_name
source_district_code
state_lgd_code
value
unit
numerator
denominator
reference_period
source_name
source_url
source_type
geography_scope
rural_urban_scope
boundary_version
standard_error_or_ci
reporting_completeness
last_updated
```

## Data quality rules
- Show the reference year beside every value.
- Distinguish surveys, learning assessments, censuses, and administrative/programme systems visually.
- Preserve numerator and denominator wherever available.
- Store standard errors or confidence intervals for survey estimates.
- Store reporting completeness for administrative data and never treat missing reports as zero.
- Label rural-only sources and do not imply complete district coverage.
- Use LGD district codes as the current geographic master and retain source boundary vintages.
- Link every indicator card to the primary departmental source; use NDAP mainly for discovery and integration.

> **Central design principle:** Periodic surveys are best for population outcomes; administrative systems are best for current service delivery and programme execution. Display both, but never treat them as interchangeable.