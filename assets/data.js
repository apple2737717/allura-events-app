/* Allura Events — demo data (all events, hosts and people are fictional) */
window.AE = window.AE || {};

AE.CATEGORIES = [
  {slug:'music',        name:'Music',         emo:'🎸', bg:'linear-gradient(90deg,#eef0ff,#c9d0ff)'},
  {slug:'business',     name:'Business',      emo:'💼', bg:'linear-gradient(90deg,#eef3ff,#c7dcff)'},
  {slug:'concerts',     name:'Concerts',      emo:'🎤', bg:'linear-gradient(90deg,#eef0ff,#d5d0ff)'},
  {slug:'parties',      name:'Parties',       emo:'🥳', bg:'linear-gradient(90deg,#fff3ea,#ffd6bd)'},
  {slug:'food-drinks',  name:'Food & Drinks', emo:'🍹', bg:'linear-gradient(90deg,#fff3ea,#ffd9c4)'},
  {slug:'comedy',       name:'Comedy',        emo:'😂', bg:'linear-gradient(90deg,#fff6e8,#ffe0b0)'},
  {slug:'crafts',       name:'Crafts',        emo:'🎨', bg:'linear-gradient(90deg,#eef7ff,#c8e6ff)'},
  {slug:'festivals',    name:'Festivals',     emo:'🎉', bg:'linear-gradient(90deg,#f4eeff,#dccbff)'},
  {slug:'dance',        name:'Dance',         emo:'💃', bg:'linear-gradient(90deg,#fff0f3,#ffc9d6)'},
];
AE.SCENE = [
  {slug:'all',name:'All Events',emo:'✨'},{slug:'music',name:'Music',emo:'🎸'},{slug:'concerts',name:'Concerts',emo:'🎤'},
  {slug:'parties',name:'Parties',emo:'🪩'},{slug:'comedy',name:'Comedy',emo:'🎭'},{slug:'performances',name:'Performances',emo:'🎪'},
  {slug:'business',name:'Business',emo:'💼'},{slug:'exhibitions',name:'Exhibitions',emo:'🖼️'},{slug:'food-drinks',name:'Food & Drinks',emo:'🍔'},
  {slug:'festivals',name:'Festivals',emo:'🎉'},{slug:'dance',name:'Dance',emo:'💃'},{slug:'crafts',name:'Crafts',emo:'🧶'},
];
/* Every nav entry has its own rule: base categories (cats) and/or title/venue keywords (kw).
   tradeshows:true also lists the city's trade shows from the daily scan on that page. */
AE.CAT_DEFS = {
  'concerts':     {name:'Concerts',       emo:'🎤', cats:['concerts'], kw:['concert','tribute','gospel','carol','jazz','live music','candlelight','revue']},
  'parties':      {name:'Parties',        emo:'🪩', cats:['parties']},
  'comedy':       {name:'Comedy',         emo:'😂', cats:['comedy']},
  'performances': {name:'Performances',   emo:'🎭', cats:['dance','comedy'], kw:['ballet','cabaret','revue','show','theatre','performance','tribute']},
  'festivals':    {name:'Festivals',      emo:'🎉', cats:['festivals']},
  'exhibitions':  {name:'Exhibitions',    emo:'🖼️', kw:['exhibition','expo','bazaar','market','fair','showcase','gallery','museum'], cats:['crafts'], tradeshows:true},
  'crafts':       {name:'Crafts',         emo:'🎨', cats:['crafts']},
  'dance':        {name:'Dance',          emo:'💃', cats:['dance']},
  'theatre':      {name:'Theatre',        emo:'🎭', kw:['theatre','theater','ballet','cabaret','revue','film','stage','show']},
  'food-drinks':  {name:'Food & Drinks',  emo:'🍹', cats:['food-drinks']},
  'business':     {name:'Business',       emo:'💼', cats:['business'], tradeshows:true},
  'trade-shows':  {name:'Trade Shows',    emo:'🏢', kw:['expo','summit','trade','show'], cats:['business'], tradeshows:true},
  'things-to-do': {name:'Things To Do',   emo:'🗺️', cats:['festivals','crafts','food-drinks'], kw:['walk','tour','market','workshop','class','trip','parade']},
  'holiday-lights':{name:'Holiday Lights',emo:'✨', kw:['lantern','lights','lighting','tree','parade','wonderland','harbor lights','harbour lights','light fest']},
  'christmas':    {name:'Christmas',      emo:'🎄', kw:['christmas','holiday','winter','santa','carol','snow','gingerbread','noel','noël','xmas','festive']},
  'meetups':      {name:'Meetups',        emo:'🤝', kw:['meetup','networking','founders','builders','speed dating','swap','community','breakfast'], cats:['business']},
  'music':        {name:'Music',          emo:'🎸', cats:['music','concerts']},
  'sports':       {name:'Sports',         emo:'⚽', kw:['run','race','marathon','sport','boat','bike','fitness','salsa','dance']},
  'workshops':    {name:'Workshops',      emo:'🛠️', kw:['workshop','class','masterclass','session','studio','pottery','beginner','101','watercolor','tasting']},
  'online':       {name:'Online',         emo:'💻', online:true},
  'kids-family':  {name:'Kids & Family',  emo:'🧸', kw:['family','kids','princess','ball','santa','carnival','fun run','lantern','tree lighting','bazaar']},
};
AE.matchCat = (e, slug) => {
  const own = e.cats || [e.cat];   // an event made on the Create event page can have several categories
  const d = AE.CAT_DEFS[slug]; if (!d || own.includes(slug)) return own.includes(slug);
  if (d.online) return e.city === 'online';
  const t = (e.title + ' ' + e.venue).toLowerCase();
  return (d.cats || []).some(c => own.includes(c)) || (d.kw || []).some(k => t.includes(k));
};
AE.NAV_CATS = [
  {name:'All', slug:''},
  {name:'Entertainment', dd:['concerts','parties','comedy','performances','festivals']},
  {name:'Art & Theatre', dd:['exhibitions','crafts','dance','theatre']},
  {name:'Food & Drinks', slug:'food-drinks'},
  {name:'Business', dd:['business','trade-shows','meetups','workshops']},
  {name:'Things To Do', slug:'things-to-do'},
  {name:'Holiday Lights', slug:'holiday-lights'},
  {name:'Christmas', slug:'christmas'},
  {name:'Trade Shows', slug:'trade-shows'},
  {name:'More', dd:['music','sports','online','kids-family']},
];

AE.CITIES = [
  {slug:'new-york',ll:[40.758,-73.9855],name:'New York',country:'United States',count:31075,emo:'🗽',sky:'linear-gradient(180deg,#f7b267,#f4845f 55%,#3d405b)'},
  {slug:'london',ll:[51.5074,-0.1278],name:'London',country:'United Kingdom',count:28410,emo:'🎡',sky:'linear-gradient(180deg,#8ecae6,#5fa8d3 55%,#264653)'},
  {slug:'toronto',ll:[43.6532,-79.3832],name:'Toronto',country:'Canada',count:12902,emo:'🍁',sky:'linear-gradient(180deg,#a8dadc,#457b9d 60%,#1d3557)'},
  {slug:'chicago',ll:[41.8781,-87.6298],name:'Chicago',country:'United States',count:14388,emo:'🌆',sky:'linear-gradient(180deg,#bde0fe,#a2d2ff 50%,#4a6fa5)'},
  {slug:'philadelphia',ll:[39.9526,-75.1652],name:'Philadelphia',country:'United States',count:7706,emo:'🔔',sky:'linear-gradient(180deg,#ffd6a5,#e76f51)'},
  {slug:'baltimore',ll:[39.2904,-76.6122],name:'Baltimore',country:'United States',count:4450,emo:'⚓',sky:'linear-gradient(180deg,#caf0f8,#0077b6)'},
  {slug:'brooklyn',ll:[40.65,-73.95],name:'Brooklyn',country:'United States',count:5360,emo:'🌉',sky:'linear-gradient(180deg,#ffcad4,#9d4edd)'},
  {slug:'bridgeport',ll:[41.1792,-73.1894],name:'Bridgeport',country:'United States',count:1830,emo:'⛵',sky:'linear-gradient(180deg,#e0fbfc,#3d5a80)'},
  {slug:'los-angeles',ll:[34.0522,-118.2437],name:'Los Angeles',country:'United States',count:22540,emo:'🌴',sky:'linear-gradient(180deg,#ffbe0b,#fb5607)'},
  {slug:'san-francisco',ll:[37.7749,-122.4194],name:'San Francisco',country:'United States',count:11210,emo:'🌁',sky:'linear-gradient(180deg,#ffc8dd,#cdb4db)'},
  {slug:'austin',ll:[30.2672,-97.7431],name:'Austin',country:'United States',count:8120,emo:'🎸',sky:'linear-gradient(180deg,#ffe5b4,#e76f51)'},
  {slug:'miami',ll:[25.7617,-80.1918],name:'Miami',country:'United States',count:9033,emo:'🏖️',sky:'linear-gradient(180deg,#90e0ef,#ff70a6)'},
  {slug:'paris',ll:[48.8566,2.3522],name:'Paris',country:'France',count:17650,emo:'🗼',sky:'linear-gradient(180deg,#fcd5ce,#b5838d)'},
  {slug:'berlin',ll:[52.52,13.405],name:'Berlin',country:'Germany',count:13004,emo:'🐻',sky:'linear-gradient(180deg,#d8e2dc,#6c757d)'},
  {slug:'sydney',ll:[-33.8688,151.2093],name:'Sydney',country:'Australia',count:10220,emo:'🦘',sky:'linear-gradient(180deg,#a0c4ff,#3a86ff)'},
  {slug:'dubai',ll:[25.2048,55.2708],name:'Dubai',country:'United Arab Emirates',count:6380,emo:'🏙️',sky:'linear-gradient(180deg,#ffe8d6,#cb997e)'},
  {slug:'singapore',ll:[1.3521,103.8198],name:'Singapore',country:'Singapore',count:7410,emo:'🦁',sky:'linear-gradient(180deg,#d0f4de,#38a3a5)'},
  {slug:'mumbai',ll:[19.076,72.8777],name:'Mumbai',country:'India',count:11800,emo:'🌊',sky:'linear-gradient(180deg,#ffd166,#ef476f)'},
  {slug:'ahmedabad',ll:[23.0225,72.5714],name:'Ahmedabad',country:'India',count:5120,emo:'🪁',sky:'linear-gradient(180deg,#fff3b0,#e09f3e)'},
  {slug:'online',name:'Online',country:'Worldwide',count:4200,emo:'💻',sky:'linear-gradient(180deg,#cdb4db,#5e60ce)'},
];

AE.COUNTRIES = {
  'United States':['New York','Los Angeles','Chicago','Houston','Philadelphia','San Francisco','Austin','Miami','Seattle','Boston','Baltimore','Brooklyn'],
  'United Kingdom':['London','Edinburgh','Glasgow','Manchester','Liverpool','Birmingham','Bristol','Leeds','Brighton'],
  'Canada':['Toronto','Vancouver','Montreal','Calgary','Edmonton','Ottawa','Winnipeg','Victoria','Halifax'],
  'Germany':['Berlin','Hamburg','Munich','Cologne','Frankfurt','Dresden','Stuttgart','Leipzig','Bremen'],
  'France':['Paris','Lyon','Toulouse','Bordeaux','Lille','Strasbourg','Montpellier','Nantes','Marseille'],
  'Ireland':['Dublin','Cork','Galway'],
  'Spain':['Barcelona','Madrid','Valencia','Seville','Malaga','Granada','Bilbao'],
  'India':['Mumbai','New Delhi','Bangalore','Ahmedabad','Pune','Hyderabad','Kolkata','Chennai'],
  'Australia':['Sydney','Melbourne','Brisbane','Perth','Adelaide','Canberra','Hobart'],
  'Netherlands':['Amsterdam','Rotterdam','Utrecht','The Hague','Groningen'],
};
AE.FLAGS = [['🇺🇸','United States'],['🇬🇧','United Kingdom'],['🇨🇦','Canada'],['🇫🇷','France'],['🇩🇪','Germany'],['🇧🇷','Brazil'],['🇳🇱','Netherlands'],['🇦🇺','Australia'],['🇪🇸','Spain'],['🇫🇮','Finland'],['🇦🇹','Austria'],['🇿🇦','South Africa'],['🇮🇳','India'],['🇵🇱','Poland'],['🇳🇿','New Zealand'],['🇨🇭','Switzerland'],['🇳🇴','Norway'],['🇧🇪','Belgium'],['🇮🇹','Italy']];
AE.FOOTER_COUNTRIES = ['Argentina','Australia','Brazil','Belgium','Canada','France','Germany','India','Ireland','Italy','Malaysia','Mexico','Netherlands','South Africa','Spain','Singapore','United Kingdom','United States'];

/* palette pairs for generated cover art */
AE.PALETTES = [
  ['#0f2027','#2c5364','#f7c873'],['#3a1c71','#d76d77','#ffaf7b'],['#134e5e','#71b280','#fff'],['#1d2b64','#f8cdda','#fff'],
  ['#42275a','#734b6d','#ffd56b'],['#c31432','#240b36','#ffe066'],['#0b486b','#f56217','#fff'],['#000428','#004e92','#9be7ff'],
  ['#5a3f37','#2c7744','#ffe8a3'],['#8e0e00','#1f1c18','#ffd700'],['#4b134f','#c94b4b','#fff'],['#2b5876','#4e4376','#fbd3e9'],
];

/* fictional events: [title, catSlug, citySlug, venue, dayOffset, time, price, interested, flags] */
const RAW = [
  ['Winter Lantern Walk','festivals','new-york','Hudson Riverside Park',5,'04:00 PM',0,135,'pick'],
  ['Midnight Jazz on the Pier','music','new-york','Pier 17 Rooftop',3,'09:00 PM',35,412,'pick'],
  ['Brooklyn Makers Holiday Bazaar','crafts','brooklyn','Industry City Hall B',6,'11:00 AM',0,289,''],
  ['Laugh Lab: Stand-up Showcase','comedy','new-york','The Basement Stage',1,'08:00 PM',20,667,'featured'],
  ['Neon Nights Rooftop Party','parties','new-york','Skyline Social Club',4,'10:00 PM',25,1365,'featured'],
  ['Founders & Coffee Breakfast','business','new-york','Midtown Collective',2,'08:30 AM',0,96,''],
  ['Salsa Under the Stars','dance','miami','Bayfront Plaza',7,'07:30 PM',15,233,'pick'],
  ['Street Food Carnival','food-drinks','chicago','Navy Yard Grounds',8,'12:00 PM',10,872,''],
  ['Soulful Holiday Revue','concerts','chicago','Lakeside Theater',13,'04:00 PM',45,232,'pick'],
  ['Harbor Lights Boat Parade','festivals','baltimore','Inner Harbor Promenade',13,'05:30 PM',0,462,''],
  ['Snowline Day Trip Bus','festivals','bridgeport','Seaside Park & Ride',20,'08:00 AM',109,383,''],
  ['Princess Winter Ball','festivals','philadelphia','The Arts Hub',19,'10:30 AM',6,111,'pick off'],
  ['Golden Hour Brunch Cabaret','food-drinks','brooklyn','Tapas & Tunes',6,'12:00 PM',10,88,'pick'],
  ['Retro Rock Tribute Night','concerts','miami','Coastal Auditorium',11,'07:00 PM',38,156,'pick'],
  ['Fashion Fusion Week S02','festivals','new-york','Bloom Venue Hall',5,'12:00 PM',15,125,'pick'],
  ['DevSummit 2026','business','ahmedabad','City Convention Centre',5,'08:00 AM',9,974,''],
  ['Holiday Market Village','festivals','philadelphia','City Hall Plaza',0,'12:00 PM',0,1090,'more27'],
  ['Run for Every Child – Fun Run','festivals','ahmedabad','Riverfront Track',6,'06:30 AM',6,455,'featured'],
  ['Golden Gate Comedy Night','comedy','san-francisco','The Function Room',0,'07:00 PM',20,667,'featured more49'],
  ['Harbour City Pub Crawl','parties','singapore','Clarke Quay',2,'07:00 PM',20,1365,'featured more499'],
  ['Future Tech Expo 2026','business','dubai','World Trade Centre',7,'09:30 AM',0,6,''],
  ['Open Studio Pottery Session','crafts','london','Dassett Clay Works',0,'09:00 AM',12,192,'featured more261'],
  ['Techno Fiesta Open Air','parties','paris','Parc de la Villette',5,'08:00 PM',0,310,''],
  ['Carols in the Park','concerts','sydney','Como Gardens',13,'07:30 PM',0,520,''],
  ['Sunday Pottery for Beginners','crafts','london','Dassett Clay Works',6,'09:00 AM',30,62,'more5'],
  ['Local Brands Winter Fair','festivals','berlin','Kulturbrauerei',12,'12:00 PM',0,247,''],
  ['International Boat Show','business','singapore','Marina Promenade',3,'02:00 PM',0,830,''],
  ['Acoustic Sessions Vol. 9','music','toronto','The Lantern Room',4,'08:00 PM',18,140,''],
  ['Gospel Christmas Celebration','concerts','new-york','Mount Hope Church',5,'10:00 AM',0,358,'more6'],
  ['Latin Fridays at the Lounge','parties','new-york','Club Chantelle',4,'10:00 PM',15,207,'trending more2'],
  ['Reggaeton & The City','parties','new-york','Hotel Lumiere',5,'10:00 PM',20,190,'more2'],
  ['Speed Dating: 30s & 40s','parties','new-york','Tavern 29',6,'04:30 PM',38,144,''],
  ['Whisky Tasting Masterclass','food-drinks','new-york','Barrel House Midtown',9,'07:00 PM',55,98,''],
  ['Ballet: The Snow Garden','dance','london','Royal Riverside Theatre',8,'07:30 PM',42,1203,'pick'],
  ['AI Builders Meetup','business','san-francisco','Mission Hub',3,'06:00 PM',0,512,''],
  ['Chili Cook-off Championship','food-drinks','austin','Zilker Lawn',10,'11:00 AM',12,340,''],
  ['Indie Film Night & Q&A','festivals','los-angeles','Echo Cinema',2,'08:00 PM',14,210,''],
  ['Candlelight: Vivaldi Four Seasons','concerts','london','St. Martin Hall',4,'08:30 PM',30,2140,'pick'],
  ['Watercolor & Wine Workshop','crafts','chicago','Easel Bar',3,'06:30 PM',45,87,''],
  ['Online: Event Marketing 101','business','online','Live on Zoom',2,'05:00 PM',0,640,''],
  ['Online: Guided Meditation Circle','festivals','online','Live Stream',1,'07:00 AM',0,315,''],
  ['Bollywood Beats Night','dance','mumbai','Bandra Social',5,'09:00 PM',8,990,'featured'],
  ['Toronto Winter Light Fest','festivals','toronto','Distillery District',7,'05:00 PM',0,1420,'pick'],
  ['Comedy After Dark','comedy','chicago','Second Floor Stage',2,'09:30 PM',22,305,''],
  ['Philly Food Truck Friday','food-drinks','philadelphia','Spruce Street Lot',4,'05:00 PM',0,277,''],
  ['Harbor Blues & BBQ','music','baltimore','Fells Point Pavilion',9,'03:00 PM',25,180,''],
  ['Brooklyn Vinyl Swap','music','brooklyn','Record Loft',2,'01:00 PM',0,120,''],
  ['Bridgeport Tree Lighting','festivals','bridgeport','McLevy Green',3,'05:00 PM',0,402,'pick'],
];
const HOSTS = ['The Seven Thirty Theatre','Lantern Collective','Northside Events Co.','Brightside Promotions','Urban Gather','City Pulse Live','Harbor & Co.','Moonlight Productions'];
const CUR = {'United States':'USD','United Kingdom':'GBP','Canada':'CAD','India':'INR','Singapore':'SGD','France':'EUR','Germany':'EUR','Australia':'AUD','United Arab Emirates':'AED','Worldwide':'USD'};
const today = new Date(); today.setHours(0,0,0,0);

AE.EVENTS = RAW.map((r,i)=>{
  const [title,cat,city,venue,off,time,price,interested,flags] = r;
  const c = AE.CITIES.find(x=>x.slug===city);
  const d = new Date(today); d.setDate(d.getDate()+off);
  const more = (flags.match(/more(\d+)/)||[])[1];
  return {
    id: String(1000+i), title, cat, city, cityName:c.name, country:c.country, venue, date:d, time,
    price, currency: CUR[c.country]||'USD', interested,
    pick: flags.includes('pick'), featured: flags.includes('featured'), trending: flags.includes('trending'),
    off: flags.includes('off') ? 15 : 0, more: more?+more:0,
    host: HOSTS[i%HOSTS.length], pal: AE.PALETTES[i%AE.PALETTES.length],
    emo: (AE.CATEGORIES.find(x=>x.slug===cat)||{emo:'🎉'}).emo,
    address: venue+', '+c.name+', '+c.country,
  };
});

AE.MOMENTS = [
  {name:'Fiona Tamura',ev:'Dragon Run 2.0',loc:'Temi',h:170,pal:2},
  {quote:'Could not be happier! Three amazing musicians putting out such a warm sound.',name:'Angie Wilbur',ev:'Blues Night'},
  {name:'Sam Ghosh',ev:'City Marathon 2026',loc:'Red Road',h:130,pal:7},
  {name:'Ayaan Chettri',ev:'Dragon Run 2.0',loc:'Temi',h:150,pal:0},
  {name:'Joyce Mahoney',ev:'Christmas Regatta',loc:'North Harbor',h:180,pal:5},
  {name:'Heidi',ev:'Tree Lighting Ceremony',loc:'Edmonds, WA',h:120,pal:3},
  {quote:'So much fun running with everyone, the energy was unreal!',name:'Ganesh K.',ev:'Dragon Run 2.0'},
  {name:'Gail Jansen',ev:'Deck the Halls',loc:'Memorial Park',h:160,pal:9},
  {name:'Chantal Chester',ev:'Santa Is Coming to Town',loc:'Town Centre',h:200,pal:10},
  {name:'Shalu Dev',ev:'Cloud Community Day',loc:'Vastrapur',h:140,pal:1},
  {name:'Anne Cooke',ev:'Small Business Saturday',loc:'Historic District',h:170,pal:8},
  {quote:'It’s a great moment! Would absolutely go again next year.',name:'Josue P.',ev:'Gospel Choir Noël'},
  {name:'Afi Mekonnen',ev:'Business & Investment Forum',loc:'City Hall',h:150,pal:4},
  {name:'Tia’s Thai Table',ev:'Thai Night at the Chapel',loc:'Warwickshire',h:130,pal:6},
  {name:'Raj Seth',ev:'Garden Lights, Holiday Nights',loc:'Piedmont Ave',h:190,pal:11},
  {quote:'Jennifer is a great instructor, broke down the painting step by step.',name:'L. Medford',ev:'Pumpkin Paint Class'},
  {name:'Deepen Rai',ev:'Dragon Run 2.0',loc:'Temi',h:160,pal:2},
  {name:'Dawn Coombs',ev:'Christmas Fair',loc:'Heaton',h:140,pal:5},
];

/* homepage reviews — PLACEHOLDER people and quotes; photos are free Unsplash images (images.unsplash.com/photo-<id>).
   Replace with real attendee reviews and photos before relying on them. */
AE.REVIEWS = {
  featured:{img:'1775314054195-85f31de0c944',alt:'Busy exhibition hall with booths and attendees',quote:'We found three new suppliers in one afternoon. Having every show in one calendar made planning our whole season easy.',name:'Dana K.',ev:'Packaging & Processing Expo'},
  photos:[
    {img:'1761195689615-9469b65dac01',alt:'Visitors talking with exhibitors at a booth',name:'Afi Mekonnen',ev:'Business & Investment Forum'},
    {img:'1572299250382-3f08d3645b2b',alt:'Cars on display at an indoor auto show',name:'Raj Seth',ev:'International Auto Show'},
    {img:'1560439513-74b037a25d84',alt:'Speaker on stage at a conference',name:'Shalu Dev',ev:'Cloud Community Day'},
    {img:'1761195696518-6384573549ea',alt:'Crowd moving between exhibition booths',name:'Anne Cooke',ev:'Small Business Expo'}
  ],
  quotes:[
    {quote:'Every expo in our industry in one list. I stopped juggling five newsletters.',name:'Marcus O.',ev:'Retail Tech Summit'},
    {quote:'Added the show to my calendar in one click and got a reminder the week before.',name:'Priya S.',ev:'Medical Devices Expo'},
    {quote:'Could not be happier! Three amazing musicians putting out such a warm sound.',name:'Angie Wilbur',ev:'Blues Night'},
    {quote:'So much fun running with everyone, the energy was unreal!',name:'Ganesh K.',ev:'Dragon Run 2.0'}
  ]
};

AE.FAQ = (city)=>[
  ['Which are the most trending events happening in '+city+' today?','Check "What\'s on in '+city+'" — use the search bar at the top to filter by category, date and price.'],
  ['What are the best things to do in '+city+' this weekend?','Choose "This weekend" in the date filter of the search bar at the top to see concerts, parties, markets and family activities happening Friday to Sunday.'],
  ['How can I list my event on Allura Events?','Click "Create Event" in the top bar. Listing is free for standard events and your event goes live instantly.'],
  ['Are there free events in '+city+'?','Yes! Use the price filter on any listing page and choose "Free" to see only free events.'],
  ['How do I get notified about new events?','Sign in and tap "I\'m Interested" on events you like, or subscribe to weekly updates from the footer.'],
];
