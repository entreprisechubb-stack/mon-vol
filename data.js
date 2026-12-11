/* Mon Vol — données embarquées (marchent sans internet)
   Aéroports : code|nom|ville|pays ISO2|lat|lon|fuseau */
window.MV_DATA = (function () {
  const raw = `CDG|Paris-Charles-de-Gaulle|Paris|FR|49.010|2.548|Europe/Paris
ORY|Paris-Orly|Paris|FR|48.723|2.379|Europe/Paris
BVA|Beauvais-Tillé|Beauvais|FR|49.454|2.113|Europe/Paris
NCE|Nice-Côte d'Azur|Nice|FR|43.658|7.216|Europe/Paris
LYS|Lyon-Saint-Exupéry|Lyon|FR|45.726|5.091|Europe/Paris
MRS|Marseille-Provence|Marseille|FR|43.437|5.215|Europe/Paris
TLS|Toulouse-Blagnac|Toulouse|FR|43.629|1.364|Europe/Paris
BOD|Bordeaux-Mérignac|Bordeaux|FR|44.828|-0.716|Europe/Paris
NTE|Nantes-Atlantique|Nantes|FR|47.157|-1.608|Europe/Paris
MLH|EuroAirport Bâle-Mulhouse|Mulhouse|FR|47.590|7.529|Europe/Paris
MPL|Montpellier-Méditerranée|Montpellier|FR|43.576|3.963|Europe/Paris
BIQ|Biarritz-Pays basque|Biarritz|FR|43.468|-1.524|Europe/Paris
SXB|Strasbourg-Entzheim|Strasbourg|FR|48.538|7.628|Europe/Paris
LIL|Lille-Lesquin|Lille|FR|50.562|3.089|Europe/Paris
AJA|Ajaccio-Napoléon-Bonaparte|Ajaccio|FR|41.924|8.802|Europe/Paris
BIA|Bastia-Poretta|Bastia|FR|42.553|9.484|Europe/Paris
RNS|Rennes-Bretagne|Rennes|FR|48.069|-1.735|Europe/Paris
BES|Brest-Bretagne|Brest|FR|48.448|-4.418|Europe/Paris
PUF|Pau-Pyrénées|Pau|FR|43.380|-0.419|Europe/Paris
GNB|Grenoble-Alpes-Isère|Grenoble|FR|45.363|5.329|Europe/Paris
CFE|Clermont-Ferrand|Clermont-Ferrand|FR|45.786|3.169|Europe/Paris
PTP|Pointe-à-Pitre|Pointe-à-Pitre|GP|16.265|-61.532|America/Guadeloupe
FDF|Martinique-Aimé-Césaire|Fort-de-France|MQ|14.591|-61.003|America/Martinique
RUN|La Réunion Roland-Garros|Saint-Denis|RE|-20.887|55.510|Indian/Reunion
CAY|Cayenne-Félix-Éboué|Cayenne|GF|4.819|-52.360|America/Cayenne
PPT|Tahiti-Faa'a|Papeete|PF|-17.554|-149.607|Pacific/Tahiti
NOU|Nouméa-La Tontouta|Nouméa|NC|-22.015|166.213|Pacific/Noumea
DZA|Dzaoudzi-Pamandzi|Mayotte|YT|-12.805|45.281|Indian/Mayotte
SXM|Princess Juliana|Saint-Martin|SX|18.041|-63.109|America/Lower_Princes
LHR|Londres-Heathrow|Londres|GB|51.470|-0.454|Europe/London
LGW|Londres-Gatwick|Londres|GB|51.148|-0.190|Europe/London
STN|Londres-Stansted|Londres|GB|51.885|0.235|Europe/London
MAN|Manchester|Manchester|GB|53.354|-2.275|Europe/London
EDI|Édimbourg|Édimbourg|GB|55.950|-3.373|Europe/London
DUB|Dublin|Dublin|IE|53.421|-6.270|Europe/Dublin
AMS|Amsterdam-Schiphol|Amsterdam|NL|52.310|4.768|Europe/Amsterdam
BRU|Bruxelles-Zaventem|Bruxelles|BE|50.901|4.484|Europe/Brussels
CRL|Bruxelles-Charleroi|Charleroi|BE|50.459|4.453|Europe/Brussels
LUX|Luxembourg-Findel|Luxembourg|LU|49.627|6.211|Europe/Luxembourg
GVA|Genève|Genève|CH|46.238|6.109|Europe/Zurich
ZRH|Zurich|Zurich|CH|47.464|8.549|Europe/Zurich
FRA|Francfort|Francfort|DE|50.033|8.570|Europe/Berlin
MUC|Munich|Munich|DE|48.354|11.786|Europe/Berlin
BER|Berlin-Brandebourg|Berlin|DE|52.366|13.503|Europe/Berlin
DUS|Düsseldorf|Düsseldorf|DE|51.289|6.767|Europe/Berlin
HAM|Hambourg|Hambourg|DE|53.630|9.988|Europe/Berlin
VIE|Vienne-Schwechat|Vienne|AT|48.110|16.570|Europe/Vienna
PRG|Prague-Václav-Havel|Prague|CZ|50.101|14.260|Europe/Prague
WAW|Varsovie-Chopin|Varsovie|PL|52.166|20.967|Europe/Warsaw
KRK|Cracovie|Cracovie|PL|50.078|19.785|Europe/Warsaw
BUD|Budapest|Budapest|HU|47.437|19.256|Europe/Budapest
CPH|Copenhague-Kastrup|Copenhague|DK|55.618|12.656|Europe/Copenhagen
OSL|Oslo-Gardermoen|Oslo|NO|60.194|11.100|Europe/Oslo
ARN|Stockholm-Arlanda|Stockholm|SE|59.652|17.919|Europe/Stockholm
HEL|Helsinki-Vantaa|Helsinki|FI|60.317|24.963|Europe/Helsinki
RIX|Riga|Riga|LV|56.924|23.971|Europe/Riga
TLL|Tallinn|Tallinn|EE|59.413|24.833|Europe/Tallinn
VNO|Vilnius|Vilnius|LT|54.634|25.286|Europe/Vilnius
KEF|Keflavík|Reykjavik|IS|63.985|-22.606|Atlantic/Reykjavik
MAD|Madrid-Barajas|Madrid|ES|40.472|-3.561|Europe/Madrid
BCN|Barcelone-El Prat|Barcelone|ES|41.297|2.078|Europe/Madrid
AGP|Malaga|Malaga|ES|36.675|-4.499|Europe/Madrid
PMI|Palma de Majorque|Palma|ES|39.552|2.739|Europe/Madrid
ALC|Alicante|Alicante|ES|38.282|-0.558|Europe/Madrid
VLC|Valence|Valence (Espagne)|ES|39.489|-0.482|Europe/Madrid
SVQ|Séville|Séville|ES|37.418|-5.893|Europe/Madrid
IBZ|Ibiza|Ibiza|ES|38.873|1.373|Europe/Madrid
TFS|Tenerife Sud|Tenerife|ES|28.044|-16.573|Atlantic/Canary
LPA|Gran Canaria|Las Palmas|ES|27.932|-15.387|Atlantic/Canary
LIS|Lisbonne-Humberto-Delgado|Lisbonne|PT|38.774|-9.134|Europe/Lisbon
OPO|Porto|Porto|PT|41.248|-8.681|Europe/Lisbon
FAO|Faro|Faro|PT|37.014|-7.966|Europe/Lisbon
FNC|Madère|Funchal|PT|32.698|-16.775|Atlantic/Madeira
PDL|Ponta Delgada|Açores|PT|37.742|-25.698|Atlantic/Azores
FCO|Rome-Fiumicino|Rome|IT|41.800|12.239|Europe/Rome
MXP|Milan-Malpensa|Milan|IT|45.630|8.723|Europe/Rome
LIN|Milan-Linate|Milan|IT|45.445|9.277|Europe/Rome
VCE|Venise-Marco-Polo|Venise|IT|45.505|12.352|Europe/Rome
NAP|Naples|Naples|IT|40.886|14.291|Europe/Rome
CTA|Catane|Catane|IT|37.467|15.066|Europe/Rome
BLQ|Bologne|Bologne|IT|44.535|11.289|Europe/Rome
ATH|Athènes|Athènes|GR|37.936|23.947|Europe/Athens
HER|Héraklion|Crète|GR|35.340|25.180|Europe/Athens
JTR|Santorin|Santorin|GR|36.399|25.479|Europe/Athens
IST|Istanbul|Istanbul|TR|41.262|28.742|Europe/Istanbul
SAW|Istanbul-Sabiha-Gökçen|Istanbul|TR|40.898|29.309|Europe/Istanbul
AYT|Antalya|Antalya|TR|36.898|30.800|Europe/Istanbul
OTP|Bucarest-Otopeni|Bucarest|RO|44.571|26.085|Europe/Bucharest
SOF|Sofia|Sofia|BG|42.697|23.411|Europe/Sofia
BEG|Belgrade|Belgrade|RS|44.818|20.309|Europe/Belgrade
ZAG|Zagreb|Zagreb|HR|45.743|16.069|Europe/Zagreb
SPU|Split|Split|HR|43.539|16.298|Europe/Zagreb
DBV|Dubrovnik|Dubrovnik|HR|42.561|18.268|Europe/Zagreb
MLA|Malte|La Valette|MT|35.857|14.477|Europe/Malta
LCA|Larnaca|Larnaca|CY|34.875|33.625|Asia/Nicosia
ALG|Alger-Houari-Boumédiène|Alger|DZ|36.691|3.215|Africa/Algiers
ORN|Oran-Ahmed-Ben-Bella|Oran|DZ|35.624|-0.621|Africa/Algiers
CZL|Constantine|Constantine|DZ|36.276|6.620|Africa/Algiers
TUN|Tunis-Carthage|Tunis|TN|36.851|10.227|Africa/Tunis
DJE|Djerba-Zarzis|Djerba|TN|33.875|10.776|Africa/Tunis
MIR|Monastir|Monastir|TN|35.758|10.755|Africa/Tunis
CMN|Casablanca-Mohammed-V|Casablanca|MA|33.367|-7.590|Africa/Casablanca
RAK|Marrakech-Ménara|Marrakech|MA|31.607|-8.036|Africa/Casablanca
AGA|Agadir-Al Massira|Agadir|MA|30.325|-9.413|Africa/Casablanca
FEZ|Fès-Saïss|Fès|MA|33.927|-4.978|Africa/Casablanca
TNG|Tanger-Ibn-Battouta|Tanger|MA|35.727|-5.917|Africa/Casablanca
RBA|Rabat-Salé|Rabat|MA|34.051|-6.752|Africa/Casablanca
CAI|Le Caire|Le Caire|EG|30.122|31.406|Africa/Cairo
HRG|Hurghada|Hurghada|EG|27.178|33.799|Africa/Cairo
SSH|Charm el-Cheikh|Charm el-Cheikh|EG|27.977|34.395|Africa/Cairo
DSS|Dakar-Blaise-Diagne|Dakar|SN|14.670|-17.073|Africa/Dakar
ABJ|Abidjan-Félix-Houphouët-Boigny|Abidjan|CI|5.261|-3.926|Africa/Abidjan
BKO|Bamako-Sénou|Bamako|ML|12.534|-7.950|Africa/Bamako
OUA|Ouagadougou|Ouagadougou|BF|12.353|-1.512|Africa/Ouagadougou
NIM|Niamey|Niamey|NE|13.482|2.184|Africa/Niamey
CKY|Conakry|Conakry|GN|9.577|-13.612|Africa/Conakry
LFW|Lomé|Lomé|TG|6.166|1.255|Africa/Lome
COO|Cotonou|Cotonou|BJ|6.357|2.384|Africa/Porto-Novo
DLA|Douala|Douala|CM|4.006|9.719|Africa/Douala
NSI|Yaoundé-Nsimalen|Yaoundé|CM|3.722|11.553|Africa/Douala
LBV|Libreville|Libreville|GA|0.459|9.412|Africa/Libreville
BZV|Brazzaville-Maya-Maya|Brazzaville|CG|-4.252|15.253|Africa/Brazzaville
FIH|Kinshasa-N'djili|Kinshasa|CD|-4.386|15.445|Africa/Kinshasa
NDJ|N'Djamena|N'Djamena|TD|12.134|15.034|Africa/Ndjamena
LOS|Lagos|Lagos|NG|6.577|3.321|Africa/Lagos
ACC|Accra|Accra|GH|5.605|-0.167|Africa/Accra
ADD|Addis-Abeba-Bole|Addis-Abeba|ET|8.978|38.799|Africa/Addis_Ababa
DJI|Djibouti|Djibouti|DJ|11.547|43.159|Africa/Djibouti
NBO|Nairobi-Jomo-Kenyatta|Nairobi|KE|-1.319|36.928|Africa/Nairobi
JNB|Johannesburg|Johannesburg|ZA|-26.134|28.242|Africa/Johannesburg
CPT|Le Cap|Le Cap|ZA|-33.965|18.602|Africa/Johannesburg
TNR|Antananarivo-Ivato|Antananarivo|MG|-18.797|47.479|Indian/Antananarivo
MRU|Maurice|Port-Louis|MU|-20.430|57.683|Indian/Mauritius
SEZ|Seychelles|Mahé|SC|-4.674|55.522|Indian/Mahe
DXB|Dubaï|Dubaï|AE|25.253|55.365|Asia/Dubai
AUH|Abou Dabi|Abou Dabi|AE|24.433|54.651|Asia/Dubai
DOH|Doha-Hamad|Doha|QA|25.273|51.608|Asia/Qatar
BAH|Bahreïn|Manama|BH|26.271|50.634|Asia/Bahrain
KWI|Koweït|Koweït|KW|29.227|47.969|Asia/Kuwait
MCT|Mascate|Mascate|OM|23.593|58.284|Asia/Muscat
RUH|Riyad-Roi-Khaled|Riyad|SA|24.958|46.699|Asia/Riyadh
JED|Djeddah-Roi-Abdelaziz|Djeddah|SA|21.680|39.157|Asia/Riyadh
MED|Médine|Médine|SA|24.553|39.705|Asia/Riyadh
TLV|Tel-Aviv-Ben-Gourion|Tel-Aviv|IL|32.011|34.887|Asia/Jerusalem
AMM|Amman-Reine-Alia|Amman|JO|31.723|35.993|Asia/Amman
BEY|Beyrouth-Rafic-Hariri|Beyrouth|LB|33.821|35.488|Asia/Beirut
DEL|Delhi-Indira-Gandhi|Delhi|IN|28.556|77.100|Asia/Kolkata
BOM|Bombay|Bombay|IN|19.089|72.868|Asia/Kolkata
BLR|Bangalore|Bangalore|IN|13.199|77.706|Asia/Kolkata
MLE|Malé|Maldives|MV|4.192|73.529|Indian/Maldives
CMB|Colombo|Colombo|LK|7.180|79.884|Asia/Colombo
KTM|Katmandou|Katmandou|NP|27.697|85.359|Asia/Kathmandu
BKK|Bangkok-Suvarnabhumi|Bangkok|TH|13.690|100.750|Asia/Bangkok
HKT|Phuket|Phuket|TH|8.113|98.317|Asia/Bangkok
SIN|Singapour-Changi|Singapour|SG|1.364|103.991|Asia/Singapore
KUL|Kuala Lumpur|Kuala Lumpur|MY|2.746|101.710|Asia/Kuala_Lumpur
CGK|Jakarta-Soekarno-Hatta|Jakarta|ID|-6.126|106.656|Asia/Jakarta
DPS|Bali-Denpasar|Bali|ID|-8.748|115.167|Asia/Makassar
SGN|Hô Chi Minh-Ville|Hô Chi Minh-Ville|VN|10.819|106.652|Asia/Ho_Chi_Minh
HAN|Hanoï-Nôi Bài|Hanoï|VN|21.221|105.807|Asia/Ho_Chi_Minh
MNL|Manille|Manille|PH|14.509|121.020|Asia/Manila
HKG|Hong Kong|Hong Kong|HK|22.308|113.918|Asia/Hong_Kong
PEK|Pékin-Capitale|Pékin|CN|40.080|116.585|Asia/Shanghai
PKX|Pékin-Daxing|Pékin|CN|39.509|116.411|Asia/Shanghai
PVG|Shanghai-Pudong|Shanghai|CN|31.144|121.808|Asia/Shanghai
CAN|Canton-Baiyun|Canton|CN|23.392|113.299|Asia/Shanghai
TPE|Taipei-Taoyuan|Taipei|TW|25.078|121.233|Asia/Taipei
ICN|Séoul-Incheon|Séoul|KR|37.460|126.441|Asia/Seoul
NRT|Tokyo-Narita|Tokyo|JP|35.772|140.393|Asia/Tokyo
HND|Tokyo-Haneda|Tokyo|JP|35.549|139.780|Asia/Tokyo
KIX|Osaka-Kansai|Osaka|JP|34.427|135.244|Asia/Tokyo
SYD|Sydney|Sydney|AU|-33.940|151.175|Australia/Sydney
MEL|Melbourne|Melbourne|AU|-37.670|144.843|Australia/Melbourne
BNE|Brisbane|Brisbane|AU|-27.384|153.117|Australia/Brisbane
PER|Perth|Perth|AU|-31.940|115.967|Australia/Perth
AKL|Auckland|Auckland|NZ|-37.008|174.792|Pacific/Auckland
JFK|New York-JFK|New York|US|40.640|-73.779|America/New_York
EWR|Newark|New York|US|40.690|-74.175|America/New_York
BOS|Boston-Logan|Boston|US|42.366|-71.010|America/New_York
IAD|Washington-Dulles|Washington|US|38.953|-77.456|America/New_York
MIA|Miami|Miami|US|25.795|-80.287|America/New_York
MCO|Orlando|Orlando|US|28.429|-81.309|America/New_York
ATL|Atlanta|Atlanta|US|33.637|-84.428|America/New_York
ORD|Chicago-O'Hare|Chicago|US|41.979|-87.905|America/Chicago
DFW|Dallas-Fort Worth|Dallas|US|32.900|-97.040|America/Chicago
IAH|Houston|Houston|US|29.990|-95.337|America/Chicago
DEN|Denver|Denver|US|39.856|-104.674|America/Denver
LAS|Las Vegas|Las Vegas|US|36.084|-115.154|America/Los_Angeles
LAX|Los Angeles|Los Angeles|US|33.942|-118.409|America/Los_Angeles
SFO|San Francisco|San Francisco|US|37.619|-122.375|America/Los_Angeles
SEA|Seattle-Tacoma|Seattle|US|47.450|-122.309|America/Los_Angeles
HNL|Honolulu|Honolulu|US|21.319|-157.922|Pacific/Honolulu
YUL|Montréal-Trudeau|Montréal|CA|45.470|-73.741|America/Toronto
YQB|Québec-Lesage|Québec|CA|46.791|-71.393|America/Toronto
YYZ|Toronto-Pearson|Toronto|CA|43.677|-79.630|America/Toronto
YVR|Vancouver|Vancouver|CA|49.195|-123.180|America/Vancouver
MEX|Mexico|Mexico|MX|19.436|-99.072|America/Mexico_City
CUN|Cancún|Cancún|MX|21.037|-86.877|America/Cancun
HAV|La Havane|La Havane|CU|22.989|-82.409|America/Havana
PUJ|Punta Cana|Punta Cana|DO|18.567|-68.363|America/Santo_Domingo
SDQ|Saint-Domingue|Saint-Domingue|DO|18.430|-69.669|America/Santo_Domingo
PAP|Port-au-Prince|Port-au-Prince|HT|18.580|-72.293|America/Port-au-Prince
PTY|Panama-Tocumen|Panama|PA|9.071|-79.383|America/Panama
SJO|San José|San José|CR|9.994|-84.209|America/Costa_Rica
BOG|Bogotá-El Dorado|Bogotá|CO|4.702|-74.147|America/Bogota
LIM|Lima|Lima|PE|-12.022|-77.114|America/Lima
GRU|São Paulo-Guarulhos|São Paulo|BR|-23.432|-46.469|America/Sao_Paulo
GIG|Rio de Janeiro-Galeão|Rio de Janeiro|BR|-22.810|-43.251|America/Sao_Paulo
EZE|Buenos Aires-Ezeiza|Buenos Aires|AR|-34.822|-58.536|America/Argentina/Buenos_Aires
SCL|Santiago du Chili|Santiago|CL|-33.393|-70.786|America/Santiago`;

  const airports = raw.split('\n').map(l => {
    const [code, nom, ville, cc, lat, lon, tz] = l.split('|');
    return { code, nom, ville, cc, lat: +lat, lon: +lon, tz };
  });

  // Codes pays ISO3 -> ISO2 (pour afficher les noms de pays en français)
  const iso = {};
  ('AFG:AF ALB:AL DZA:DZ AGO:AO ARG:AR ARM:AM AUS:AU AUT:AT AZE:AZ BHS:BS BGD:BD BLR:BY BEL:BE BLZ:BZ BEN:BJ BTN:BT BOL:BO BIH:BA BWA:BW BRA:BR BRN:BN BGR:BG BFA:BF BDI:BI KHM:KH CMR:CM CAN:CA CAF:CF TCD:TD CHL:CL CHN:CN COL:CO COG:CG COD:CD CRI:CR CIV:CI HRV:HR CUB:CU CYP:CY CZE:CZ DNK:DK DJI:DJ DOM:DO ECU:EC EGY:EG SLV:SV GNQ:GQ ERI:ER EST:EE ETH:ET FLK:FK FJI:FJ FIN:FI FRA:FR GUF:GF ATF:TF GAB:GA GMB:GM GEO:GE DEU:DE GHA:GH GRC:GR GRL:GL GTM:GT GIN:GN GNB:GW GUY:GY HTI:HT HND:HN HUN:HU ISL:IS IND:IN IDN:ID IRN:IR IRQ:IQ IRL:IE ISR:IL ITA:IT JAM:JM JPN:JP JOR:JO KAZ:KZ KEN:KE PRK:KP KOR:KR KWT:KW KGZ:KG LAO:LA LVA:LV LBN:LB LSO:LS LBR:LR LBY:LY LTU:LT LUX:LU MKD:MK MDG:MG MWI:MW MYS:MY MLI:ML MRT:MR MEX:MX MDA:MD MNG:MN MNE:ME MAR:MA MOZ:MZ MMR:MM NAM:NA NPL:NP NLD:NL NCL:NC NZL:NZ NIC:NI NER:NE NGA:NG NOR:NO OMN:OM PAK:PK PSE:PS PAN:PA PNG:PG PRY:PY PER:PE PHL:PH POL:PL PRT:PT PRI:PR QAT:QA ROU:RO RUS:RU RWA:RW SAU:SA SEN:SN SRB:RS SLE:SL SVK:SK SVN:SI SLB:SB SOM:SO ZAF:ZA SSD:SS ESP:ES LKA:LK SDN:SD SUR:SR SWZ:SZ SWE:SE CHE:CH SYR:SY TWN:TW TJK:TJ TZA:TZ THA:TH TLS:TL TGO:TG TTO:TT TUN:TN TUR:TR TKM:TM UGA:UG UKR:UA ARE:AE GBR:GB USA:US URY:UY UZB:UZ VUT:VU VEN:VE VNM:VN ESH:EH YEM:YE ZMB:ZM ZWE:ZW ATA:AQ KOS:XK')
    .split(' ').forEach(p => { const [a, b] = p.split(':'); iso[a] = b; });

  return { airports, iso };
})();
