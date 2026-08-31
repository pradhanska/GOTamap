const { useState, useEffect, useRef, useMemo, useCallback } = React;

/* =========================================================================
   CANVAS & CALIBRATED COORDINATES
   Matching the authentic Known World parchment asset (image_bacc4e3e.jpg)
   ========================================================================= */
const MAP_W = 1600, MAP_H = 1000;

function d(year, month, day){
  const off = [0,31,59,90,120,151,181,212,243,273,304,334];
  return (year-297)*365 + off[month-1] + day;
}
function dLabel(day){
  const off = [0,31,59,90,120,151,181,212,243,273,304,334];
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const year = 297 + Math.floor(day/365);
  let rem = day - Math.floor(day/365)*365;
  let m = 11;
  for(let i=0; i<12; i++){ if(rem < off[i]){ m = i-1; break; } if(i===11) m=11; }
  const dayOfMonth = Math.max(1, Math.round(rem - off[m]));
  return `${names[m]} ${dayOfMonth}, Year ${year}`;
}

const HOUSES = [
  { id:'stark',     name:'House Stark',     seat:'Winterfell',     color:'#7f8b99', sigil:'A grey direwolf on white', territory:[[180,120],[330,120],[330,340],[250,360],[170,300]] },
  { id:'lannister', name:'House Lannister', seat:'Casterly Rock',  color:'#bfa134', sigil:'A gold lion on crimson', territory:[[130,460],[220,460],[225,560],[130,560]] },
  { id:'baratheon', name:'House Baratheon', seat:"King's Landing", color:'#c49323', sigil:'A crowned black stag on gold', territory:[[260,490],[360,490],[350,640],[260,630]] },
  { id:'tyrell',    name:'House Tyrell',    seat:'Highgarden',     color:'#4f7c52', sigil:'A gold rose on green', territory:[[150,570],[260,570],[260,680],[150,680]] },
  { id:'martell',   name:'House Martell',   seat:'Sunspear',       color:'#ba5b2e', sigil:'A gold spear through a red sun', territory:[[210,680],[370,680],[370,760],[210,760]] },
  { id:'arryn',     name:'House Arryn',     seat:'The Eyrie',      color:'#3d7085', sigil:'A white moon-and-falcon on sky blue', territory:[[280,340],[370,340],[370,430],[280,430]] },
  { id:'tully',     name:'House Tully',     seat:'Riverrun',       color:'#386394', sigil:'A silver trout on blue and red', territory:[[200,390],[280,390],[280,480],[200,480]] },
  { id:'greyjoy',   name:'House Greyjoy',   seat:'Pyke',           color:'#41474d', sigil:'A gold kraken on black', territory:[[120,380],[180,380],[180,450],[120,450]] },
  { id:'frey',      name:'House Frey',      seat:'The Twins',      color:'#635173', sigil:'Two grey towers on a bridge', territory:[[230,375],[270,375],[270,410],[230,410]] },
];

const LOCATIONS = {
  thewall:      { x:245, y:122, house:null,        type:'town', name:'The Wall', desc:'A 700-foot colossal fortification of solid ice guarding the northern realm.' },
  castleblack:  { x:268, y:126, house:null,        type:'town', name:'Castle Black', desc:'Headquarters and primary redoubt of the Night\'s Watch along the Wall.' },
  winterfell:   { x:244, y:236, house:'stark',     type:'seat', name:'Winterfell', desc:'Ancestral seat of House Stark and fortress-capital of the North.' },
  moatcailin:   { x:248, y:348, house:null,        type:'town', name:'Moat Cailin', desc:'Ancient choke-point fortress guarding the causeway into the North through the swamps.' },
  thetwins:     { x:248, y:396, house:'frey',      type:'seat', name:'The Twins', desc:'Two heavily fortified towers connected by a bridge spanning the Green Fork.' },
  theeyrie:     { x:312, y:382, house:'arryn',     type:'seat', name:'The Eyrie', desc:'An impenetrable mountain stronghold high in the Vale, seat of House Arryn.' },
  riverrun:     { x:224, y:438, house:'tully',     type:'seat', name:'Riverrun', desc:'Seat of House Tully, fortified at the confluence of the Red Fork and the Tumblestone.' },
  harrenhal:    { x:268, y:456, house:null,        type:'town', name:'Harrenhal', desc:'A colossal blackened ruin of five towers on the shores of the Gods Eye.' },
  pyke:         { x:152, y:420, house:'greyjoy',   type:'seat', name:'Pyke', desc:'Island fortress of the Greyjoys connected by hanging ropes and sea arches.' },
  casterlyrock: { x:162, y:512, house:'lannister', type:'seat', name:'Casterly Rock', desc:'Seat of House Lannister, carved directly out of a golden stone promontory.' },
  kingslanding: { x:294, y:534, house:'baratheon', type:'seat', name:"King's Landing", desc:'Capital of the Seven Kingdoms and seat of the Iron Throne upon Blackwater Bay.' },
  dragonstone:  { x:336, y:516, house:null,        type:'town', name:'Dragonstone', desc:'Volcanic island redoubt sculpted like living dragons, ancestral Targaryen bastion.' },
  highgarden:   { x:208, y:636, house:'tyrell',    type:'seat', name:'Highgarden', desc:'Seat of House Tyrell and capital of the fertile Reach.' },
  storms_end:   { x:312, y:612, house:null,        type:'town', name:"Storm's End", desc:'Ancient stormlands bastion protected by colossal curtain walls and ancient wardings.' },
  sunspear:     { x:284, y:708, house:'martell',   type:'seat', name:'Sunspear', desc:'Palace seat of the Martells on the sun-scorched eastern coast of Dorne.' },
  braavos:      { x:372, y:330, house:null,        type:'town', name:'Braavos', desc:'Wealthiest and most powerful of the Free Cities, home of the Titan and the Iron Bank.' },
  pentos:       { x:398, y:538, house:null,        type:'town', name:'Pentos', desc:'Major trading Free City directly across the Narrow Sea from Westeros.' },
  volantis:     { x:448, y:634, house:null,        type:'town', name:'Volantis', desc:'The oldest and largest of the Free Cities, situated at the mouth of the Rhoyne.' },
  vaesdothrak:  { x:694, y:454, house:null,        type:'town', name:'Vaes Dothrak', desc:'Sacred holy city of the Dothraki beneath the Mother of Mountains.' },
  meereen:      { x:566, y:590, house:null,        type:'town', name:'Meereen', desc:'The greatest of the Slaver Cities on the coast of Slaver\'s Bay, crowned with the Great Pyramid.' },
  astapor:      { x:558, y:660, house:null,        type:'town', name:'Astapor', desc:'City of the Red Temple and birthplace of the Unsullied.' },
  qarth:        { x:708, y:696, house:null,        type:'town', name:'Qarth', desc:'The Queen of Cities, guarding the Jade Gates between the Summer and Jade Seas.' },
};

const BATTLES = [
  { id:'b1', loc:'casterlyrock', name:'Battle of the Golden Tooth', day:d(298,12,5), sides:['lannister','tully'], outcome:'Lannister forces under Ser Stafford win the field.', desc:'An early clash as Tywin Lannister\'s forces push into the Riverlands.' },
  { id:'b2', loc:'riverrun', name:'First Battle of Riverrun', day:d(298,12,15), sides:['lannister','tully'], outcome:'Edmure Tully is defeated; Jaime besieges the castle.', desc:'Jaime Lannister routs Edmure Tully\'s host and lays siege to Riverrun.' },
  { id:'b3', loc:'riverrun', name:'The Whispering Wood', day:d(299,1,1), sides:['stark','lannister'], outcome:'Robb Stark ambushes and captures Jaime Lannister.', desc:'Robb Stark springs a night ambush on Jaime\'s besieging host, capturing him.' },
  { id:'b4', loc:'riverrun', name:'Second Battle of Riverrun', day:d(299,1,2), sides:['stark','lannister'], outcome:'Robb Stark relieves the siege.', desc:'With Jaime captured, Robb\'s forces break the remaining siege of Riverrun.' },
  { id:'b5', loc:'riverrun', name:'Battle of the Green Fork', day:d(299,1,3), sides:['stark','lannister'], outcome:'A costly draw; Roose Bolton\'s host is bloodied.', desc:'A separate Stark host under Roose Bolton clashes with Tywin\'s main army.' },
  { id:'b6', loc:'casterlyrock', name:'Battle of Oxcross', day:d(299,7,10), sides:['stark','lannister'], outcome:'Robb Stark destroys the western Lannister lords\' armies.', desc:'Robb Stark surprises and crushes a Lannister force deep in the Westerlands.' },
  { id:'b7', loc:'storms_end', name:"Siege of Storm's End", day:d(299,8,7), sides:['baratheon','baratheon'], outcome:'The garrison yields and Stannis takes the castle.', desc:'Stannis Baratheon\'s siege of his brother\'s stronghold succeeds.' },
  { id:'b8', loc:'kingslanding', name:'Battle of the Blackwater', day:d(299,9,18), sides:['baratheon','baratheon'], outcome:"Stannis's fleet and army are destroyed; the city holds.", desc:"Stannis Baratheon's assault on King's Landing is broken by wildfire and a Tyrell relief force." },
  { id:'b9', loc:'thetwins', name:'The Red Wedding', day:d(299,12,23), sides:['stark','frey'], outcome:'Robb Stark, Catelyn Stark, and much of their host are killed.', desc:'House Frey and House Bolton betray their Stark guests during a wedding feast.' },
  { id:'b10', loc:'meereen', name:'Battle of Meereen', day:d(300,7,19), sides:['stark','stark'], outcome:'Ongoing as of the latest recorded events.', desc:'A major engagement fought outside the walls of Meereen.' },
];

const EVENTS = [
  { id:'e1', loc:'kingslanding', name:"Jon Arryn's death", day:d(298,2,24), desc:'The Hand of the King dies suddenly, setting the war in motion.' },
  { id:'e2', loc:'winterfell', name:'Robert arrives at Winterfell', day:d(298,5,20), desc:'King Robert Baratheon travels north to name Eddard Stark his new Hand.' },
  { id:'e3', loc:'pentos', name:'Daenerys weds Khal Drogo', day:d(297,12,21), desc:'Daenerys Targaryen is married to the Dothraki Khal Drogo outside Pentos.' },
  { id:'e4', loc:'winterfell', name:'Bran pushed from the tower', day:d(298,6,9), desc:'Bran Stark is thrown from a tower window and left comatose.' },
  { id:'e5', loc:'kingslanding', name:"Ned Stark's execution", day:d(298,12,23), desc:'Eddard Stark is publicly beheaded on Joffrey\'s order.' },
  { id:'e6', loc:'riverrun', name:'Robb crowned King in the North', day:d(299,1,3), desc:'Robb Stark\'s bannermen proclaim him King in the North.' },
  { id:'e7', loc:'storms_end', name:'Renly crowns himself king', day:d(298,12,25), desc:'Renly Baratheon claims the Iron Throne with Tyrell backing.' },
  { id:'e8', loc:'vaesdothrak', name:"Dany's dragons hatch", day:d(299,1,20), desc:'Daenerys Targaryen walks into a pyre and emerges with three living dragons.' },
  { id:'e9', loc:'kingslanding', name:'Tyrion becomes Hand', day:d(299,2,10), desc:'Tyrion Lannister is named acting Hand of the King in his father\'s stead.' },
  { id:'e10', loc:'astapor', name:'Fall of Astapor', day:d(299,4,17), desc:'Daenerys Targaryen sacks the slaver city and frees the Unsullied.' },
  { id:'e11', loc:'winterfell', name:'Fall of Winterfell', day:d(299,8,31), desc:'Theon Greyjoy seizes Winterfell in his father\'s name.' },
  { id:'e12', loc:'kingslanding', name:'The Purple Wedding', day:d(300,1,1), desc:'King Joffrey dies of poison at his own wedding feast.' },
  { id:'e13', loc:'pyke', name:"Balon Greyjoy's death", day:d(299,12,2), desc:'The Lord Reaper of Pyke falls from a rope bridge during a storm.' },
  { id:'e14', loc:'pyke', name:'The Kingsmoot', day:d(300,1,7), desc:'The ironborn choose a new ruler; Euron Greyjoy is crowned.' },
  { id:'e15', loc:'dragonstone', name:'Fall of Dragonstone', day:d(300,5,10), desc:'Loras Tyrell leads the bloody assault that takes Dragonstone.' },
];

const CHARACTERS = [
  { id:'ned', name:'Eddard Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'kingslanding',day:d(298,8,28)}, {loc:'kingslanding',day:d(298,12,23)} ] },
  { id:'cat', name:'Catelyn Stark', house:'tully', color:'#3f6fa0',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,6,30)}, {loc:'theeyrie',day:d(298,10,21)}, {loc:'riverrun',day:d(298,12,17)}, {loc:'riverrun',day:d(299,1,3)}, {loc:'thetwins',day:d(299,12,23)} ] },
  { id:'robb', name:'Robb Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,9,12)}, {loc:'moatcailin',day:d(298,12,17)}, {loc:'riverrun',day:d(299,1,2)}, {loc:'riverrun',day:d(299,1,3)}, {loc:'casterlyrock',day:d(299,7,10)}, {loc:'thetwins',day:d(299,12,23)} ] },
  { id:'jon', name:'Jon Snow', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,5,20)}, {loc:'castleblack',day:d(298,7,10)}, {loc:'castleblack',day:d(299,2,9)}, {loc:'castleblack',day:d(300,4,11)} ] },
  { id:'arya', name:'Arya Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,11,16)}, {loc:'harrenhal',day:d(299,4,3)}, {loc:'braavos',day:d(300,3,1)} ] },
  { id:'sansa', name:'Sansa Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,5,20)}, {loc:'theeyrie',day:d(300,1,10)} ] },
  { id:'bran', name:'Bran Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'winterfell',day:d(298,9,16)}, {loc:'winterfell',day:d(299,8,31)} ] },
  { id:'tyrion', name:'Tyrion Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'winterfell',day:d(298,5,20)}, {loc:'kingslanding',day:d(298,10,12)}, {loc:'kingslanding',day:d(299,2,10)}, {loc:'kingslanding',day:d(299,9,18)}, {loc:'pentos',day:d(300,2,1)} ] },
  { id:'jaime', name:'Jaime Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'riverrun',day:d(298,12,15)}, {loc:'riverrun',day:d(299,1,1)}, {loc:'kingslanding',day:d(300,1,3)} ] },
  { id:'cersei', name:'Cersei Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'kingslanding',day:d(298,5,20)}, {loc:'kingslanding',day:d(300,1,24)} ] },
  { id:'dany', name:'Daenerys Targaryen', house:null, color:'#c96a3a',
    path:[ {loc:'pentos',day:d(297,4,22)}, {loc:'vaesdothrak',day:d(298,6,9)}, {loc:'astapor',day:d(299,4,17)}, {loc:'meereen',day:d(299,9,7)}, {loc:'meereen',day:d(300,7,19)} ] },
  { id:'stannis', name:'Stannis Baratheon', house:'baratheon', color:'#d4a017',
    path:[ {loc:'dragonstone',day:d(298,12,25)}, {loc:'storms_end',day:d(299,8,7)}, {loc:'kingslanding',day:d(299,9,18)}, {loc:'castleblack',day:d(299,11,9)} ] },
  { id:'renly', name:'Renly Baratheon', house:'baratheon', color:'#d4a017',
    path:[ {loc:'kingslanding',day:d(298,10,28)}, {loc:'highgarden',day:d(298,12,25)}, {loc:'storms_end',day:d(299,7,14)}, {loc:'storms_end',day:d(299,7,15)} ] },
  { id:'theon', name:'Theon Greyjoy', house:'greyjoy', color:'#3a3f45',
    path:[ {loc:'winterfell',day:d(299,3,25)}, {loc:'pyke',day:d(299,3,25)}, {loc:'winterfell',day:d(299,8,31)}, {loc:'winterfell',day:d(299,9,30)} ] },
];

const MIN_DAY = d(297,4,22), MAX_DAY = d(300,7,19);

/* =========================================================================
   AUTHENTIC PARCHMENT MAP BUILDER
   ========================================================================= */
function buildMapSVG(){
  let svg = `<svg width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}" xmlns="http://www.w3.org/2000/svg" style="background:#0d0905;">`;
  svg += `<defs>
    <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
      <stop offset="60%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.45"/>
    </radialGradient>
    <filter id="ink-bleed" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="0" stdDeviation="0.8" flood-color="#3b2b1e" flood-opacity="0.6"/>
    </filter>
  </defs>`;

  // 1. Authentic high-resolution parchment map background
  svg += `<image href="image_bacc4e3e.jpg" x="0" y="0" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="xMidYMid slice"/>`;

  // 2. Dynamic House Territory Washes (subtle hand-drawn watercolor overlays)
  svg += `<g id="territories">`;
  HOUSES.forEach(h => {
    const pts = h.territory.map(p=>p.join(',')).join(' ');
    svg += `<polygon class="zone" data-house="${h.id}" points="${pts}" fill="${h.color}" fill-opacity="0.12" stroke="${h.color}" stroke-width="1.8" stroke-opacity="0.6" stroke-dasharray="4 2"/>`;
  });
  svg += `</g>`;

  // 3. Subtle antique vignette & border
  svg += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#vignette)" pointer-events="none"/>`;
  svg += `<rect x="12" y="12" width="${MAP_W-24}" height="${MAP_H-24}" fill="none" stroke="#483321" stroke-width="3" opacity="0.6" pointer-events="none"/>`;

  // Dynamic layers for markers & character paths
  svg += `<g id="paths"></g><g id="markers"></g>`;
  svg += `</svg>`;
  return svg;
}

/* =========================================================================
   HERO / PARALLAX HEADER
   ========================================================================= */
function Hero({ onEnter }){
  const [offset, setOffset] = useState(0);
  useEffect(()=>{
    const onScroll = () => setOffset(window.scrollY);
    window.addEventListener('scroll', onScroll, {passive:true});
    return ()=> window.removeEventListener('scroll', onScroll);
  },[]);

  return (
    <>
      <section id="hero">
        <div className="layer layer-sky" style={{transform:`translateY(${offset*0.14}px)`}}/>
        <div className="layer layer-stars" style={{transform:`translateY(${offset*0.28}px)`}}/>
        <div className="layer layer-hills" style={{transform:`translateY(${offset*0.48}px)`}}>
          <svg viewBox="0 0 1200 300" preserveAspectRatio="none">
            <path d="M0,300 L0,180 Q200,100 400,170 Q600,80 800,160 Q1000,90 1200,170 L1200,300 Z" fill="#140e09"/>
          </svg>
        </div>
        <div id="hero-content" style={{transform:`translateY(${offset*0.2}px)`, opacity:Math.max(0,1-offset/420)}}>
          <div id="hero-kicker">Interactive Chronicle & Lore Map</div>
          <h1 id="hero-title">The Known World</h1>
          <p id="hero-sub">
            Follow great houses, armies, and wanderers across authentic parchment — scrub
            the chronology to any point in the saga and watch the world react.
          </p>
          <button id="hero-cta" onClick={onEnter}>Open the Chronicle ↓</button>
        </div>
        <div id="hero-scrolldown">Scroll</div>
      </section>

      <section id="feature-strip">
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Authentic Cartography</h3>
          <p>Hand-aged parchment rendering with period typography and heraldic markers.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Spoiler-Safe Timeline</h3>
          <p>Scrub back and forth to any date — no future events or movements are revealed.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Character Trajectories</h3>
          <p>Track character paths dynamically as they journey across Westeros and Essos.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Heraldic Clustering</h3>
          <p>Characters converging in one fortress automatically cluster into clean seals.</p>
        </div>
      </section>
    </>
  );
}

/* =========================================================================
   MAP APP LOGIC
   ========================================================================= */
function characterStateAt(ch, progress){
  let stops = ch.path.filter(s => s.day <= progress);
  if(stops.length === 0) return null;
  const idx = ch.path.indexOf(stops[stops.length-1]);
  return { loc: stops[stops.length-1].loc, stopIndex: idx };
}

function MapApp(){
  const mapSVG = useMemo(buildMapSVG, []);
  const canvasRef = useRef(null);
  const mapwrapRef = useRef(null);
  const markersGRef = useRef(null);
  const pathsGRef = useRef(null);
  const svgElRef = useRef(null);

  const [currentDay, setCurrentDay] = useState(MIN_DAY);
  const [activeLayers, setActiveLayers] = useState(new Set(['houses','battles','characters','paths']));
  const [activeHouses, setActiveHouses] = useState(new Set(HOUSES.map(h=>h.id)));
  const [activeChars, setActiveChars] = useState(new Set());
  const [playing, setPlaying] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoData, setInfoData] = useState(null);
  const [searchQ, setSearchQ] = useState('');

  const transformRef = useRef({scale:1.0, panX:-40, panY:-20});
  const dragRef = useRef({dragging:false, lastX:0, lastY:0});

  const applyTransform = useCallback(()=>{
    const t = transformRef.current;
    if(canvasRef.current) canvasRef.current.style.transform = `translate(${t.panX}px,${t.panY}px) scale(${t.scale})`;
  },[]);

  useEffect(()=>{
    if(!canvasRef.current) return;
    canvasRef.current.innerHTML = mapSVG;
    svgElRef.current = canvasRef.current.querySelector('svg');
    markersGRef.current = svgElRef.current.querySelector('#markers');
    pathsGRef.current = svgElRef.current.querySelector('#paths');
    applyTransform();
    renderAll();
  },[]);

  function zoomAt(clientX, clientY, factor){
    const rect = mapwrapRef.current.getBoundingClientRect();
    const t = transformRef.current;
    const mx = clientX-rect.left, my = clientY-rect.top;
    const newScale = Math.min(3.2, Math.max(0.4, t.scale*factor));
    t.panX = mx - (mx-t.panX)*(newScale/t.scale);
    t.panY = my - (my-t.panY)*(newScale/t.scale);
    t.scale = newScale;
    applyTransform();
  }

  useEffect(()=>{
    const el = mapwrapRef.current;
    if(!el) return;
    function onDown(e){
      const point = e.touches ? e.touches[0] : e;
      if(point.target && point.target.closest && point.target.closest('.marker')) return;
      dragRef.current = {dragging:true, lastX:point.clientX, lastY:point.clientY};
      el.classList.add('dragging');
    }
    function onMove(e){
      if(!dragRef.current.dragging) return;
      const point = e.touches ? e.touches[0] : e;
      const t = transformRef.current;
      t.panX += (point.clientX - dragRef.current.lastX);
      t.panY += (point.clientY - dragRef.current.lastY);
      dragRef.current.lastX = point.clientX;
      dragRef.current.lastY = point.clientY;
      applyTransform();
    }
    function onUp(){ dragRef.current.dragging = false; el.classList.remove('dragging'); }
    function onWheel(e){
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 0.9);
    }
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    el.addEventListener('touchstart', onDown, {passive:true});
    window.addEventListener('touchmove', onMove, {passive:true});
    window.addEventListener('touchend', onUp);
    el.addEventListener('wheel', onWheel, {passive:false});
    return ()=>{
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      el.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  },[]);

  function visibleBattles(){ return BATTLES.filter(b=> b.day <= currentDay); }
  function visibleEvents(){ return EVENTS.filter(e=> e.day <= currentDay); }

  /* Vintage Parchment Marker Generators */
  function markerSVG(x,y,kind,label,type,id,color){
    const colors = { red:'#9b2a18', green:'#3b663e', gold:'#9a752e', gray:'#544332' };
    const fill = color || colors[kind];
    const isSeat = type === 'seat';
    const isBattle = type === 'battle';
    const r = isSeat ? 7 : isBattle ? 6 : 5;

    return `<g class="marker" data-type="${type}" data-id="${id}">
      ${isSeat ? `<circle cx="${x}" cy="${y}" r="${r+5}" stroke="${fill}" fill="none" stroke-width="1.6" stroke-dasharray="3 2" opacity="0.8"/>` : ''}
      <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#2e1f13" stroke-width="1.8"/>
      <circle cx="${x}" cy="${y}" r="2" fill="#ede0ca"/>
      <text x="${x+r+6}" y="${y+4}" font-family="'Cinzel', Georgia, serif" font-weight="600" font-size="11" fill="#2d1f14" paint-order="stroke" stroke="#f2e8d3" stroke-width="3.5">${label}</text>
    </g>`;
  }

  function charMarkerSVG(x,y,ch){
    return `<g class="marker" data-type="character" data-id="${ch.id}">
      <circle cx="${x}" cy="${y-18}" r="5.5" fill="${ch.color}" stroke="#2e1f13" stroke-width="1.5"/>
      <text x="${x+9}" y="${y-14}" font-family="'IM Fell English', Georgia, serif" font-style="italic" font-size="12" fill="#2d1f14" paint-order="stroke" stroke="#f2e8d3" stroke-width="3">${ch.name}</text>
    </g>`;
  }

  function clusterMarkerSVG(x,y,chars,locId){
    const n = chars.length;
    return `<g class="marker" data-type="cluster" data-id="${locId}">
      <circle cx="${x}" cy="${y-20}" r="8.5" fill="#9a752e" stroke="#2e1f13" stroke-width="1.5"/>
      <text x="${x}" y="${y-17}" text-anchor="middle" fill="#fcf6ec" font-family="'Cinzel', Georgia, serif" font-weight="700" font-size="9.5">${n}</text>
      <text x="${x+13}" y="${y-16}" font-family="'IM Fell English', Georgia, serif" font-style="italic" font-size="12" fill="#2d1f14" paint-order="stroke" stroke="#f2e8d3" stroke-width="3">${n} figures present</text>
    </g>`;
  }

  function renderMarkers(){
    if(!markersGRef.current) return;
    markersGRef.current.innerHTML = '';
    let html = '';

    if(activeLayers.has('battles')){
      visibleBattles().forEach(b=>{
        if(!(activeHouses.has(b.sides[0]) || activeHouses.has(b.sides[1]))) return;
        const loc = LOCATIONS[b.loc];
        if(loc) html += markerSVG(loc.x, loc.y-14, 'red', b.name, 'battle', b.id);
      });
    }

    if(activeLayers.has('events')){
      visibleEvents().forEach(e=>{
        const loc = LOCATIONS[e.loc];
        if(loc) html += markerSVG(loc.x+14, loc.y+14, 'green', e.name, 'event', e.id);
      });
    }

    if(activeLayers.has('houses')){
      HOUSES.forEach(h=>{
        if(!activeHouses.has(h.id)) return;
        const locKey = Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===h.id);
        if(locKey && LOCATIONS[locKey]){
          html += markerSVG(LOCATIONS[locKey].x, LOCATIONS[locKey].y, 'gold', LOCATIONS[locKey].name, 'seat', h.id, h.color);
        }
      });
      Object.keys(LOCATIONS).filter(k=>!LOCATIONS[k].house).forEach(k=>{
        const loc = LOCATIONS[k];
        html += markerSVG(loc.x, loc.y, 'gray', loc.name, 'town', k);
      });
    }

    if(activeLayers.has('characters')){
      const clusters = {};
      CHARACTERS.forEach(ch=>{
        if(activeChars.size>0 && !activeChars.has(ch.id)) return;
        const state = characterStateAt(ch, currentDay);
        if(!state || !LOCATIONS[state.loc]) return;
        (clusters[state.loc] = clusters[state.loc] || []).push(ch);
      });
      Object.entries(clusters).forEach(([locId, chars])=>{
        const loc = LOCATIONS[locId];
        if(loc) html += chars.length===1 ? charMarkerSVG(loc.x, loc.y, chars[0]) : clusterMarkerSVG(loc.x, loc.y, chars, locId);
      });
    }

    markersGRef.current.innerHTML = html;
    markersGRef.current.querySelectorAll('.marker').forEach(el=>{
      el.style.cursor = 'pointer';
      el.addEventListener('click', ()=> handleOpenInfo(el.dataset.type, el.dataset.id));
    });
  }

  function renderPaths(){
    if(!pathsGRef.current) return;
    if(!activeLayers.has('paths')){ pathsGRef.current.innerHTML=''; return; }
    const charsToShow = activeChars.size>0 ? CHARACTERS.filter(c=>activeChars.has(c.id)) : [];
    let html = '';
    charsToShow.forEach(ch=>{
      const stops = ch.path.filter(s=>s.day<=currentDay);
      if(stops.length < 2) return;
      let dstr = '';
      stops.forEach((s,i)=>{
        const loc = LOCATIONS[s.loc];
        if(!loc) return;
        dstr += (i===0?'M':'L') + `${loc.x} ${loc.y-26} `;
      });
      html += `<path d="${dstr}" fill="none" stroke="${ch.color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 4" opacity="0.85"/>`;
      stops.forEach((s,i)=>{
        const loc = LOCATIONS[s.loc];
        if(!loc) return;
        const isCurrent = i===stops.length-1;
        html += `<circle cx="${loc.x}" cy="${loc.y-26}" r="${isCurrent?5:3}" fill="${ch.color}" stroke="${isCurrent?'#d8aa48':'#2e1f13'}" stroke-width="${isCurrent?2:1}"/>`;
      });
    });
    pathsGRef.current.innerHTML = html;
  }

  function renderLayerVisibility(){
    if(!svgElRef.current) return;
    svgElRef.current.querySelectorAll('[data-house]').forEach(el=>{
      const h = el.getAttribute('data-house');
      const show = activeLayers.has('houses') && activeHouses.has(h);
      el.style.opacity = show ? 1 : 0.04;
    });
  }

  function renderAll(){ renderMarkers(); renderPaths(); renderLayerVisibility(); }
  useEffect(renderAll, [currentDay, activeLayers, activeHouses, activeChars]);

  useEffect(()=>{
    if(!playing) return;
    const t = setInterval(()=>{
      setCurrentDay(prev=>{
        if(prev>=MAX_DAY){ setPlaying(false); return prev; }
        return Math.min(MAX_DAY, prev+4);
      });
    }, 450);
    return ()=> clearInterval(t);
  },[playing]);

  function nearestTag(){
    const all = [...BATTLES, ...EVENTS].filter(x=>x.day<=currentDay).sort((a,b)=>b.day-a.day);
    return all.length ? all[0].name : 'The story has not yet begun';
  }
  function latestTickerItem(){
    const battles = visibleBattles(), events = visibleEvents();
    const candidates = [battles[battles.length-1], events[events.length-1]].filter(Boolean);
    if(!candidates.length) return null;
    return candidates.sort((a,b)=>b.day-a.day)[0];
  }

  function toggleSet(setter, id){
    setter(prev=>{
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleOpenInfo(type, id){
    setInfoData({ type, id });
    setInfoOpen(true);
    if(type!=='character' && type!=='cluster'){
      let loc = null;
      if(type==='seat') loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===id)];
      else if(type==='town') loc = LOCATIONS[id];
      else if(type==='battle') loc = LOCATIONS[BATTLES.find(b=>b.id===id).loc];
      else if(type==='event') loc = LOCATIONS[EVENTS.find(e=>e.id===id).loc];
      if(loc) focusOn(loc);
    }
  }

  function focusOn(loc){
    const rect = mapwrapRef.current.getBoundingClientRect();
    const t = transformRef.current;
    t.scale = 1.35;
    t.panX = rect.width/2 - loc.x*t.scale;
    t.panY = rect.height/2 - loc.y*t.scale;
    applyTransform();
  }

  function allSearchable(){
    const items = [];
    HOUSES.forEach(h=>items.push({label:h.name,sub:'House',type:'seat',id:h.id}));
    CHARACTERS.forEach(c=>items.push({label:c.name,sub:'Character',type:'character',id:c.id}));
    BATTLES.forEach(b=>items.push({label:b.name,sub:'Battle',type:'battle',id:b.id}));
    EVENTS.forEach(e=>items.push({label:e.name,sub:'Event',type:'event',id:e.id}));
    Object.entries(LOCATIONS).forEach(([k,l])=>items.push({label:l.name,sub:'Location',type: l.type==='seat'?'seat':'town', id: l.house||k}));
    return items;
  }
  const searchMatches = searchQ.trim() ? allSearchable().filter(i=>i.label.toLowerCase().includes(searchQ.toLowerCase())).slice(0,8) : [];

  function renderInfoContent(){
    if(!infoData) return null;
    const { type, id } = infoData;
    let kicker='', title='', meta='', body='', extra=null;

    if(type==='seat'){
      const h = HOUSES.find(x=>x.id===id);
      const locKey = Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===id);
      const loc = LOCATIONS[locKey];
      kicker='Great House Seat'; title=h.name; meta=loc.name;
      body = <>{loc.desc}<br/><br/><strong style={{color:'var(--gold)'}}>Sigil:</strong> {h.sigil}</>;
      const members = CHARACTERS.filter(c=>c.house===id);
      extra = <>
        <div className="stat-row"><span>Seat of Power</span><span>{loc.name}</span></div>
        <div className="stat-row"><span>Active Figures</span><span>{members.length}</span></div>
      </>;
    } else if(type==='town'){
      const loc = LOCATIONS[id];
      kicker='Historic Location'; title=loc.name; body=loc.desc;
    } else if(type==='cluster'){
      const loc = LOCATIONS[id];
      const here = CHARACTERS.filter(ch=>{
        if(activeChars.size>0 && !activeChars.has(ch.id)) return false;
        const state = characterStateAt(ch, currentDay);
        return state && state.loc===id;
      });
      kicker='Convergence'; title=loc.name; meta=`${here.length} figures currently present`;
      body = `As of ${dLabel(currentDay)}, the following figures are present at ${loc.name}:`;
      extra = here.map(ch=>{
        const state = characterStateAt(ch, currentDay);
        const stopDate = ch.path[state.stopIndex].day;
        const houseName = HOUSES.find(h=>h.id===ch.house)?.name || 'Unaligned';
        return (
          <div key={ch.id} className="stat-row" style={{cursor:'pointer'}} onClick={()=>handleOpenInfo('character', ch.id)}>
            <span><span style={{display:'inline-block',width:8,height:8,borderRadius:'50%',background:ch.color,marginRight:8}}/>{ch.name}</span>
            <span>{houseName.replace('House ','')} · since {dLabel(stopDate)}</span>
          </div>
        );
      });
    } else if(type==='battle'){
      const b = BATTLES.find(x=>x.id===id);
      const loc = LOCATIONS[b.loc];
      kicker='Engagement / Siege'; title=b.name; meta=`${dLabel(b.day)} · ${loc.name}`; body=b.desc;
      extra = <>
        <div className="stat-row"><span>Opposing Sides</span><span>{b.sides.map(s=>HOUSES.find(h=>h.id===s)?.name).join(' vs ')}</span></div>
        <div className="stat-row"><span>Outcome</span><span>{b.outcome}</span></div>
      </>;
    } else if(type==='event'){
      const e = EVENTS.find(x=>x.id===id);
      const loc = LOCATIONS[e.loc];
      kicker='Key Event'; title=e.name; meta=`${dLabel(e.day)} · ${loc.name}`; body=e.desc;
    } else if(type==='character'){
      const ch = CHARACTERS.find(x=>x.id===id);
      const state = characterStateAt(ch, currentDay);
      const loc = state ? LOCATIONS[state.loc] : null;
      kicker='Chronicle Figure'; title=ch.name;
      meta = HOUSES.find(h=>h.id===ch.house)?.name || 'Unaligned';
      body = loc ? <>Currently at <strong style={{color:'var(--gold)'}}>{loc.name}</strong> as of this point in the saga.</> : 'Not yet introduced in the story.';
      const stopsShown = ch.path.filter(s=>s.day<=currentDay);
      extra = <>
        <div className="stat-row"><span>Destinations Visited</span><span>{stopsShown.length}</span></div>
        {stopsShown.map((s,i)=>(
          <div key={i} className="stat-row"><span>{dLabel(s.day)}</span><span>{LOCATIONS[s.loc].name}</span></div>
        ))}
      </>;
    }

    return (
      <div id="infopanel-content">
        <button id="infopanel-close" onClick={()=>setInfoOpen(false)}>✕</button>
        <div id="infopanel-kicker">{kicker}</div>
        <div id="infopanel-title">{title}</div>
        {meta && <div id="infopanel-meta">{meta}</div>}
        <div id="infopanel-body">{body}</div>
        {extra}
      </div>
    );
  }

  return (
    <div id="app">
      <div id="topbar">
        <button id="hamburger" onClick={()=>setSidebarOpen(o=>!o)}>☰</button>
        <div id="brand">Chronicle Map<span>A Song of Ice and Fire lore tracker</span></div>
        <div id="search-wrap">
          <input placeholder="Search characters, strongholds, battles…" value={searchQ} onChange={e=>setSearchQ(e.target.value)}/>
          {searchMatches.length>0 && (
            <div id="search-results">
              {searchMatches.map((m,i)=>(
                <div key={i} className="sres" onClick={()=>{
                  setSearchQ('');
                  handleOpenInfo(m.type, m.id);
                  let loc=null;
                  if(m.type==='seat') loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===m.id)];
                  else if(m.type==='town') loc = LOCATIONS[m.id];
                  else if(m.type==='character'){ const ch=CHARACTERS.find(c=>c.id===m.id); const st=characterStateAt(ch,currentDay); loc=st?LOCATIONS[st.loc]:null; }
                  else if(m.type==='battle') loc = LOCATIONS[BATTLES.find(b=>b.id===m.id).loc];
                  else if(m.type==='event') loc = LOCATIONS[EVENTS.find(e=>e.id===m.id).loc];
                  if(loc) focusOn(loc);
                }}>{m.label}<small>{m.sub}</small></div>
              ))}
            </div>
          )}
        </div>
        <div id="topbar-right">
          <span className="badge">{dLabel(currentDay)}</span>
        </div>
      </div>

      <div id="sidebar-backdrop" className={sidebarOpen?'open':''} onClick={()=>setSidebarOpen(false)}/>
      <div id="sidebar" className={sidebarOpen?'open':''}>
        <div className="section">
          <div className="section-title">Timeline Progress <small onClick={()=>setCurrentDay(MIN_DAY)}>reset</small></div>
          <div id="timeline-box">
            <div id="timeline-label">{dLabel(currentDay)}</div>
            <div id="timeline-sub">{nearestTag()}</div>
            <input type="range" id="timeline-slider" min={MIN_DAY} max={MAX_DAY} value={currentDay} onChange={e=>setCurrentDay(parseInt(e.target.value))}/>
            <div id="timeline-controls">
              <button className="tbtn" onClick={()=>setCurrentDay(MIN_DAY)}>⏮</button>
              <button className="tbtn" onClick={()=>setCurrentDay(p=>Math.max(MIN_DAY,p-7))}>◀</button>
              <button className="tbtn" id="play-btn" onClick={()=>setPlaying(p=>!p)}>{playing?'⏸ Pause':'▶ Play'}</button>
              <button className="tbtn" onClick={()=>setCurrentDay(p=>Math.min(MAX_DAY,p+7))}>▶</button>
              <button className="tbtn" onClick={()=>setCurrentDay(MAX_DAY)}>⏭</button>
            </div>
          </div>
        </div>

        <div className="section">
          <div className="section-title">Track Layers</div>
          {[
            ['houses','House Territories','var(--gold)'],
            ['battles','Battles & Sieges','var(--red)'],
            ['characters','Character Positions','var(--blue)'],
            ['paths','Character Paths','var(--purple)'],
            ['events','Key Events','var(--green)'],
          ].map(([key,label,color])=>(
            <div key={key} className={`filter-row ${activeLayers.has(key)?'active':''}`} onClick={()=>toggleSet(setActiveLayers, key)}>
              <span className="dot" style={{background:color}}/>{label}
            </div>
          ))}
        </div>

        <div className="section">
          <div className="section-title">Great Houses</div>
          {HOUSES.map(h=>(
            <div key={h.id} className={`filter-row ${activeHouses.has(h.id)?'active':''}`} onClick={()=>toggleSet(setActiveHouses, h.id)}>
              <span className="dot" style={{background:h.color}}/>{h.name}
              <span className="count">{CHARACTERS.filter(c=>c.house===h.id).length}</span>
            </div>
          ))}
        </div>

        <div className="section">
          <div className="section-title">Follow Characters</div>
          {CHARACTERS.map(ch=>{
            const houseName = HOUSES.find(h=>h.id===ch.house)?.name.replace('House ','') || 'Unaligned';
            return (
              <div key={ch.id} className={`char-row ${activeChars.has(ch.id)?'active':''}`} onClick={()=>toggleSet(setActiveChars, ch.id)}>
                <span className="swatch" style={{background:ch.color}}/>{ch.name}
                <span className="house-tag">{houseName}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div id="mapwrap" ref={mapwrapRef}>
        <div id="mapcanvas" ref={canvasRef}></div>

        <div id="ticker">
          <div id="ticker-title">Active In-World Chronicle</div>
          <div id="ticker-body">
            {(() => {
              const latest = latestTickerItem();
              if(!latest) return <span style={{color:'var(--ink-faint)',fontStyle:'italic',fontSize:13}}>The story has not yet begun.</span>;
              const locName = LOCATIONS[latest.loc]?.name || '';
              return <>{latest.name} <span className="loc">— {locName}</span><br/>
                <span style={{fontSize:12,color:'var(--ink-dim)'}}>{latest.desc}</span></>;
            })()}
          </div>
        </div>

        <div id="legend">
          <div><span className="sw" style={{background:'var(--gold)'}}/>Seat of Power</div>
          <div><span className="sw" style={{background:'var(--red)'}}/>Battle / Siege</div>
          <div><span className="sw" style={{background:'var(--blue)'}}/>Character Position</div>
          <div><span className="sw" style={{background:'var(--green)'}}/>Historic Event</div>
        </div>

        <div id="zoom-controls">
          <button onClick={()=>{const r=mapwrapRef.current.getBoundingClientRect(); zoomAt(r.left+r.width/2, r.top+r.height/2, 1.25);}}>+</button>
          <button onClick={()=>{transformRef.current={scale:1.0, panX:-40, panY:-20}; applyTransform();}}>⤾</button>
          <button onClick={()=>{const r=mapwrapRef.current.getBoundingClientRect(); zoomAt(r.left+r.width/2, r.top+r.height/2, 0.8);}}>−</button>
        </div>

        <div id="infopanel" className={infoOpen?'open':''}>
          {renderInfoContent()}
        </div>
      </div>
    </div>
  );
}

function Root(){
  const appRef = useRef(null);
  return (
    <>
      <Hero onEnter={()=> appRef.current.scrollIntoView({behavior:'smooth'})} />
      <div ref={appRef}><MapApp/></div>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root/>);const { useState, useEffect, useRef, useMemo, useCallback } = React;

/* =========================================================================
   DATA — same chronology-derived dataset as before. Edit freely.
   ========================================================================= */
const MAP_W = 1600, MAP_H = 1000;

function d(year, month, day){
  const off = [0,31,59,90,120,151,181,212,243,273,304,334];
  return (year-297)*365 + off[month-1] + day;
}
function dLabel(day){
  const off = [0,31,59,90,120,151,181,212,243,273,304,334];
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const year = 297 + Math.floor(day/365);
  let rem = day - Math.floor(day/365)*365;
  let m = 11;
  for(let i=0;i<12;i++){ if(rem < off[i]){ m = i-1; break; } if(i===11) m=11; }
  const dayOfMonth = Math.max(1, Math.round(rem - off[m]));
  return `${names[m]} ${dayOfMonth}, Year ${year}`;
}

const HOUSES = [
  { id:'stark',      name:'House Stark',      seat:'Winterfell',    color:'#8a9199', sigil:'A grey direwolf on white', territory:[[300,90],[520,70],[600,160],[560,300],[420,340],[300,260]] },
  { id:'lannister',  name:'House Lannister',  seat:'Casterly Rock', color:'#c9a13b', sigil:'A gold lion on crimson', territory:[[210,470],[360,440],[410,540],[330,610],[210,570]] },
  { id:'baratheon',  name:'House Baratheon',  seat:"King's Landing",color:'#d4a017', sigil:'A crowned black stag on gold', territory:[[520,480],[650,470],[690,540],[610,580],[520,560]] },
  { id:'tyrell',     name:'House Tyrell',     seat:'Highgarden',    color:'#5c8a5f', sigil:'A gold rose on green', territory:[[360,610],[520,560],[560,650],[460,720],[360,690]] },
  { id:'martell',    name:'House Martell',    seat:'Sunspear',      color:'#c96a3a', sigil:'A gold spear through a red sun', territory:[[420,750],[600,700],[680,780],[560,860],[420,830]] },
  { id:'arryn',      name:'House Arryn',      seat:'The Eyrie',     color:'#4d7a8c', sigil:'A white moon-and-falcon on sky blue', territory:[[600,260],[700,240],[730,340],[650,380],[590,340]] },
  { id:'tully',      name:'House Tully',      seat:'Riverrun',      color:'#3f6fa0', sigil:'A silver trout on blue and red', territory:[[420,340],[560,300],[600,400],[480,460],[400,420]] },
  { id:'greyjoy',    name:'House Greyjoy',    seat:'Pyke',          color:'#3a3f45', sigil:'A gold kraken on black', territory:[[150,380],[230,360],[240,440],[170,450]] },
  { id:'frey',       name:'House Frey',       seat:'The Twins',     color:'#6a5a7a', sigil:'Two grey towers on a bridge', territory:[[500,320],[560,320],[560,360],[500,360]] },
];

const LOCATIONS = {
  winterfell:{ x:410, y:180, house:'stark', type:'seat', name:'Winterfell', desc:'Seat of House Stark, capital of the North.' },
  thewall:{ x:440, y:40, house:null, type:'town', name:'The Wall', desc:'A vast fortification along the northern border, manned by the Night\'s Watch.' },
  castleblack:{ x:470, y:55, house:null, type:'town', name:'Castle Black', desc:'Headquarters of the Night\'s Watch.' },
  kingslanding:{ x:600, y:520, house:'baratheon', type:'seat', name:"King's Landing", desc:'The capital of the Seven Kingdoms, seat of the Iron Throne.' },
  casterlyrock:{ x:270, y:520, house:'lannister', type:'seat', name:'Casterly Rock', desc:'Seat of House Lannister, the richest family in the realm.' },
  highgarden:{ x:430, y:650, house:'tyrell', type:'seat', name:'Highgarden', desc:'Seat of House Tyrell in the Reach.' },
  sunspear:{ x:520, y:800, house:'martell', type:'seat', name:'Sunspear', desc:'Seat of House Martell in Dorne.' },
  theeyrie:{ x:660, y:300, house:'arryn', type:'seat', name:'The Eyrie', desc:'A mountaintop castle in the Vale, seat of House Arryn.' },
  riverrun:{ x:480, y:380, house:'tully', type:'seat', name:'Riverrun', desc:'Seat of House Tully in the Riverlands.' },
  pyke:{ x:190, y:400, house:'greyjoy', type:'seat', name:'Pyke', desc:'Seat of House Greyjoy in the Iron Islands.' },
  thetwins:{ x:530, y:340, house:'frey', type:'seat', name:'The Twins', desc:'A river crossing fortress held by House Frey.' },
  dragonstone:{ x:730, y:540, house:null, type:'town', name:'Dragonstone', desc:'An island fortress in Blackwater Bay, ancestral seat of House Targaryen.' },
  storms_end:{ x:640, y:640, house:null, type:'town', name:"Storm's End", desc:'A stormlands stronghold said never to have fallen to siege.' },
  moatcailin:{ x:380, y:448, house:null, type:'town', name:'Moat Cailin', desc:'A ruined fortress guarding the causeway into the North.' },
  harrenhal:{ x:560, y:420, house:null, type:'town', name:'Harrenhal', desc:'A vast ruined castle in the Riverlands, said to be cursed.' },
  braavos:{ x:1080, y:180, house:null, type:'town', name:'Braavos', desc:'A powerful free city, home to the Iron Bank.' },
  pentos:{ x:990, y:290, house:null, type:'town', name:'Pentos', desc:'A free city across the narrow sea from Westeros.' },
  meereen:{ x:1360, y:480, house:null, type:'town', name:'Meereen', desc:'One of the great slaver cities of Slaver\'s Bay.' },
  astapor:{ x:1290, y:530, house:null, type:'town', name:'Astapor', desc:'A slaver city known for training the Unsullied.' },
  volantis:{ x:1140, y:460, house:null, type:'town', name:'Volantis', desc:'The oldest and largest of the free cities.' },
  vaesdothrak:{ x:1240, y:220, house:null, type:'town', name:'Vaes Dothrak', desc:'The sacred city of the Dothraki horselords.' },
  qarth:{ x:1550, y:500, house:null, type:'town', name:'Qarth', desc:'A wealthy trading city at the edge of the known world.' },
};

const BATTLES = [
  { id:'b1', loc:'casterlyrock', name:'Battle of the Golden Tooth', day:d(298,12,5), sides:['lannister','tully'], outcome:'Lannister forces under Ser Stafford win the field.', desc:'An early clash as Tywin Lannister\'s forces push into the Riverlands.' },
  { id:'b2', loc:'riverrun', name:'First Battle of Riverrun', day:d(298,12,15), sides:['lannister','tully'], outcome:'Edmure Tully is defeated; Jaime besieges the castle.', desc:'Jaime Lannister routs Edmure Tully\'s host and lays siege to Riverrun.' },
  { id:'b3', loc:'riverrun', name:'The Whispering Wood', day:d(299,1,1), sides:['stark','lannister'], outcome:'Robb Stark ambushes and captures Jaime Lannister.', desc:'Robb Stark springs a night ambush on Jaime\'s besieging host, capturing him.' },
  { id:'b4', loc:'riverrun', name:'Second Battle of Riverrun', day:d(299,1,2), sides:['stark','lannister'], outcome:'Robb Stark relieves the siege.', desc:'With Jaime captured, Robb\'s forces break the remaining siege of Riverrun.' },
  { id:'b5', loc:'riverrun', name:'Battle of the Green Fork', day:d(299,1,3), sides:['stark','lannister'], outcome:'A costly draw; Roose Bolton\'s host is bloodied.', desc:'A separate Stark host under Roose Bolton clashes with Tywin\'s main army.' },
  { id:'b6', loc:'casterlyrock', name:'Battle of Oxcross', day:d(299,7,10), sides:['stark','lannister'], outcome:'Robb Stark destroys the western Lannister lords\' armies.', desc:'Robb Stark surprises and crushes a Lannister force deep in the Westerlands.' },
  { id:'b7', loc:'storms_end', name:"Siege of Storm's End", day:d(299,8,7), sides:['baratheon','baratheon'], outcome:'The garrison yields and Stannis takes the castle.', desc:'Stannis Baratheon\'s long siege of his brother\'s former stronghold finally succeeds.' },
  { id:'b8', loc:'kingslanding', name:'Battle of the Blackwater', day:d(299,9,18), sides:['baratheon','baratheon'], outcome:"Stannis's fleet and army are destroyed; the city holds.", desc:"Stannis Baratheon's assault on King's Landing is broken by wildfire and a Tyrell relief force." },
  { id:'b9', loc:'thetwins', name:'The Red Wedding', day:d(299,12,23), sides:['stark','frey'], outcome:'Robb Stark, Catelyn Stark, and much of their host are killed.', desc:'House Frey and House Bolton turn on their Stark guests during a wedding feast.' },
  { id:'b10', loc:'meereen', name:'Battle of Meereen', day:d(300,7,19), sides:['stark','stark'], outcome:'Ongoing as of the latest recorded events.', desc:'A major engagement fought outside the walls of Meereen.' },
];

const EVENTS = [
  { id:'e1', loc:'kingslanding', name:"Jon Arryn's death", day:d(298,2,24), desc:'The Hand of the King dies suddenly, setting the plot in motion.' },
  { id:'e2', loc:'winterfell', name:'Robert arrives at Winterfell', day:d(298,5,20), desc:'King Robert Baratheon travels north to name Eddard Stark his new Hand.' },
  { id:'e3', loc:'pentos', name:'Daenerys weds Khal Drogo', day:d(297,12,21), desc:'Daenerys Targaryen is married to the Dothraki Khal Drogo outside Pentos.' },
  { id:'e4', loc:'winterfell', name:'Bran pushed from the tower', day:d(298,6,9), desc:'Bran Stark is thrown from a tower window and left comatose.' },
  { id:'e5', loc:'kingslanding', name:"Ned Stark's execution", day:d(298,12,23), desc:'Eddard Stark is publicly beheaded on Joffrey\'s order.' },
  { id:'e6', loc:'riverrun', name:'Robb crowned King in the North', day:d(299,1,3), desc:'Robb Stark\'s bannermen proclaim him King in the North.' },
  { id:'e7', loc:'storms_end', name:'Renly crowns himself king', day:d(298,12,25), desc:'Renly Baratheon claims the Iron Throne with the Tyrells\' backing.' },
  { id:'e8', loc:'vaesdothrak', name:"Dany's dragons hatch", day:d(299,1,20), desc:'Daenerys Targaryen walks into a funeral pyre and emerges with three living dragons.' },
  { id:'e9', loc:'kingslanding', name:'Tyrion becomes Hand', day:d(299,2,10), desc:'Tyrion Lannister is named acting Hand of the King in his father\'s stead.' },
  { id:'e10', loc:'astapor', name:'Fall of Astapor', day:d(299,4,17), desc:'Daenerys Targaryen takes the slaver city and frees the Unsullied.' },
  { id:'e11', loc:'winterfell', name:'Fall of Winterfell', day:d(299,8,31), desc:'Theon Greyjoy seizes Winterfell in his father\'s name.' },
  { id:'e12', loc:'kingslanding', name:'The Purple Wedding', day:d(300,1,1), desc:'King Joffrey dies of poison at his own wedding feast.' },
  { id:'e13', loc:'pyke', name:"Balon Greyjoy's death", day:d(299,12,2), desc:'The Lord Reaper of Pyke falls from a bridge in a storm.' },
  { id:'e14', loc:'pyke', name:'The Kingsmoot', day:d(300,1,7), desc:'The ironborn convene to choose a new ruler; Euron Greyjoy is crowned.' },
  { id:'e15', loc:'dragonstone', name:'Fall of Dragonstone', day:d(300,5,10), desc:'Loras Tyrell leads the assault that takes Dragonstone from its garrison.' },
];

const CHARACTERS = [
  { id:'ned', name:'Eddard Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'kingslanding',day:d(298,8,28)}, {loc:'kingslanding',day:d(298,12,23)} ] },
  { id:'cat', name:'Catelyn Stark', house:'tully', color:'#3f6fa0',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,6,30)}, {loc:'theeyrie',day:d(298,10,21)}, {loc:'riverrun',day:d(298,12,17)}, {loc:'riverrun',day:d(299,1,3)}, {loc:'thetwins',day:d(299,12,23)} ] },
  { id:'robb', name:'Robb Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,9,12)}, {loc:'moatcailin',day:d(298,12,17)}, {loc:'riverrun',day:d(299,1,2)}, {loc:'riverrun',day:d(299,1,3)}, {loc:'casterlyrock',day:d(299,7,10)}, {loc:'thetwins',day:d(299,12,23)} ] },
  { id:'jon', name:'Jon Snow', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,5,20)}, {loc:'castleblack',day:d(298,7,10)}, {loc:'castleblack',day:d(299,2,9)}, {loc:'castleblack',day:d(300,4,11)} ] },
  { id:'arya', name:'Arya Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,11,16)}, {loc:'harrenhal',day:d(299,4,3)}, {loc:'braavos',day:d(300,3,1)} ] },
  { id:'sansa', name:'Sansa Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,30)}, {loc:'kingslanding',day:d(298,5,20)}, {loc:'theeyrie',day:d(300,1,10)} ] },
  { id:'bran', name:'Bran Stark', house:'stark', color:'#8a9199',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'winterfell',day:d(298,9,16)}, {loc:'winterfell',day:d(299,8,31)} ] },
  { id:'tyrion', name:'Tyrion Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'winterfell',day:d(298,5,20)}, {loc:'kingslanding',day:d(298,10,12)}, {loc:'kingslanding',day:d(299,2,10)}, {loc:'kingslanding',day:d(299,9,18)}, {loc:'pentos',day:d(300,2,1)} ] },
  { id:'jaime', name:'Jaime Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'winterfell',day:d(298,3,22)}, {loc:'riverrun',day:d(298,12,15)}, {loc:'riverrun',day:d(299,1,1)}, {loc:'kingslanding',day:d(300,1,3)} ] },
  { id:'cersei', name:'Cersei Lannister', house:'lannister', color:'#c9a13b',
    path:[ {loc:'kingslanding',day:d(298,5,20)}, {loc:'kingslanding',day:d(300,1,24)} ] },
  { id:'dany', name:'Daenerys Targaryen', house:null, color:'#c96a3a',
    path:[ {loc:'pentos',day:d(297,4,22)}, {loc:'vaesdothrak',day:d(298,6,9)}, {loc:'astapor',day:d(299,4,17)}, {loc:'meereen',day:d(299,9,7)}, {loc:'meereen',day:d(300,7,19)} ] },
  { id:'stannis', name:'Stannis Baratheon', house:'baratheon', color:'#d4a017',
    path:[ {loc:'dragonstone',day:d(298,12,25)}, {loc:'storms_end',day:d(299,8,7)}, {loc:'kingslanding',day:d(299,9,18)}, {loc:'castleblack',day:d(299,11,9)} ] },
  { id:'renly', name:'Renly Baratheon', house:'baratheon', color:'#d4a017',
    path:[ {loc:'kingslanding',day:d(298,10,28)}, {loc:'highgarden',day:d(298,12,25)}, {loc:'storms_end',day:d(299,7,14)}, {loc:'storms_end',day:d(299,7,15)} ] },
  { id:'theon', name:'Theon Greyjoy', house:'greyjoy', color:'#3a3f45',
    path:[ {loc:'winterfell',day:d(299,3,25)}, {loc:'pyke',day:d(299,3,25)}, {loc:'winterfell',day:d(299,8,31)}, {loc:'winterfell',day:d(299,9,30)} ] },
];

const MIN_DAY = d(297,4,22), MAX_DAY = d(300,7,19);

/* =========================================================================
   MAP SVG — original illustration, built once
   ========================================================================= */
function buildMapSVG(){
  let svg = `<svg width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<defs>
    <filter id="paper" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="3" seed="7" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.42  0 0 0 0 0.24  0 0 0 0.06 0"/>
    </filter>
    <filter id="landtex" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="4" seed="12" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0 0.08  0 0 0 0.10 0"/>
    </filter>
    <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
      <stop offset="60%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.35"/>
    </radialGradient>
    <pattern id="waves" width="34" height="18" patternUnits="userSpaceOnUse">
      <path d="M0 9 Q8.5 2 17 9 T34 9" fill="none" stroke="#4a6b6e" stroke-width="1" opacity="0.35"/>
    </pattern>
  </defs>`;
  svg += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="#3d5a56"/>`;
  svg += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#waves)"/>`;

  const westeros = "M320,15 C255,10 205,40 195,82 C186,120 218,138 208,172 C198,206 148,215 142,255 C137,292 186,308 190,345 C194,380 158,388 146,418 C137,440 150,458 172,462 C183,464 190,452 200,448 C218,440 226,458 220,480 C213,505 175,505 170,535 C165,568 205,575 208,610 C211,648 170,655 178,695 C185,730 245,742 262,778 C278,812 300,845 335,858 C365,868 390,845 415,838 C445,829 465,850 495,838 C528,824 520,782 548,764 C578,745 610,762 632,738 C655,712 632,678 655,655 C680,630 715,642 722,605 C728,572 695,558 695,522 C695,488 730,472 726,436 C722,398 680,388 680,350 C680,312 712,298 700,262 C688,225 645,218 622,188 C598,157 605,120 568,102 C528,82 500,125 462,120 C425,115 420,72 320,15 Z";
  const dorne = "M415,838 C445,858 490,875 530,878 C575,880 615,862 645,832 C670,806 685,770 695,732 C698,760 690,795 668,825 C640,862 590,882 540,880 C485,878 445,862 415,838 Z";
  const essosMain = "M900,120 C980,90 1080,95 1160,130 C1250,168 1330,150 1420,190 C1500,225 1560,270 1580,330 C1595,375 1560,400 1520,395 C1480,390 1470,430 1500,460 C1530,490 1520,530 1480,540 C1440,550 1450,590 1420,610 C1385,632 1360,600 1330,610 C1300,620 1310,660 1275,670 C1240,680 1220,650 1190,655 C1155,660 1150,700 1110,695 C1070,690 1075,650 1040,640 C1000,628 985,660 950,645 C915,630 925,595 900,575 C870,552 850,565 840,530 C830,495 870,485 865,450 C860,415 815,410 815,370 C815,330 860,320 855,280 C850,240 900,235 895,195 C890,155 855,150 900,120 Z";
  const ironislands = "M110,335 C140,325 178,330 195,358 C210,384 195,412 168,422 C140,432 108,416 98,390 C90,368 88,346 110,335 Z";

  svg += `<g id="landmasses">`;
  [westeros, dorne, essosMain, ironislands].forEach(path=>{
    svg += `<path d="${path}" fill="#c9a86a" stroke="#5a4325" stroke-width="2.5"/>`;
    svg += `<path d="${path}" fill="url(#landtex)"/>`;
    svg += `<path d="${path}" fill="none" stroke="#7a6238" stroke-width="1" opacity="0.6"/>`;
  });
  svg += `</g>`;

  svg += `<g id="territory-labels-placeholder"></g>`; // filled by React per-frame instead

  function mountains(points){
    let s='<g stroke="#5a4325" stroke-width="1.2" fill="#e3d3a6" opacity="0.85">';
    for(let i=0;i<points.length-1;i++){
      const [x1,y1]=points[i], [x2,y2]=points[i+1];
      const steps = Math.max(2, Math.round(Math.hypot(x2-x1,y2-y1)/22));
      for(let j=0;j<steps;j++){
        const t=j/steps, x=x1+(x2-x1)*t, y=y1+(y2-y1)*t;
        s+=`<path d="M${x-9},${y+8} L${x},${y-11} L${x+9},${y+8} Z"/>`;
      }
    }
    return s+'</g>';
  }
  svg += mountains([[430,60],[470,50],[500,80]]);
  svg += mountains([[600,260],[660,280],[690,330]]);
  svg += mountains([[300,470],[340,510],[330,560]]);
  svg += mountains([[1050,150],[1130,170],[1200,155]]);
  svg += mountains([[1350,300],[1420,330],[1450,380]]);

  function forest(cx,cy,n){
    let s='<g fill="#4f6b3f" opacity="0.65">';
    for(let i=0;i<n;i++){
      const x=cx+(Math.sin(i*47.3)*40), y=cy+(Math.cos(i*31.7)*30);
      s+=`<path d="M${x},${y-9} L${x-6},${y+5} L${x+6},${y+5} Z"/>`;
    }
    return s+'</g>';
  }
  svg += forest(400,220,10);
  svg += forest(430,600,12);
  svg += forest(500,720,8);
  svg += forest(1150,420,10);

  svg += `<g id="territories">`;
  HOUSES.forEach(h=>{
    const pts = h.territory.map(p=>p.join(',')).join(' ');
    svg += `<polygon class="zone" data-house="${h.id}" points="${pts}" fill="${h.color}" fill-opacity="0.16" stroke="${h.color}" stroke-width="1.5" stroke-opacity="0.55"/>`;
  });
  svg += `</g>`;

  svg += `<g id="territory-labels">`;
  HOUSES.forEach(h=>{
    const cx = h.territory.reduce((s,p)=>s+p[0],0)/h.territory.length;
    const cy = h.territory.reduce((s,p)=>s+p[1],0)/h.territory.length;
    svg += `<text class="zone-label" data-house="${h.id}" x="${cx}" y="${cy-70}" text-anchor="middle">${h.name}</text>`;
  });
  svg += `</g>`;

  svg += `<g stroke="#3d5449" stroke-width="1.2" fill="none" opacity="0.55">
    <path d="M120,150 Q110,120 130,95 Q140,110 135,130 Q150,115 155,90 Q160,115 145,140 Q160,135 170,115 Q168,145 145,155 Q130,160 120,150 Z" fill="#3d5449" fill-opacity="0.25"/>
  </g>`;
  function ship(x,y,sc){
    return `<g transform="translate(${x},${y}) scale(${sc})" stroke="#3a2c1a" stroke-width="1.3" fill="none" opacity="0.65">
      <path d="M-14,10 Q0,18 14,10 L10,16 Q0,20 -10,16 Z" fill="#8a6f45" fill-opacity="0.4"/>
      <line x1="0" y1="10" x2="0" y2="-16"/>
      <path d="M0,-16 L11,-4 L0,-2 Z" fill="#e9d9ad" fill-opacity="0.5"/>
    </g>`;
  }
  svg += ship(850,150,1.1) + ship(1030,600,0.9) + ship(230,700,1) + ship(600,80,0.8);

  const cx2=1520, cy2=680, r2=38;
  svg += `<g stroke="#5a4325" fill="none" stroke-width="1" opacity="0.6">
    <circle cx="${cx2}" cy="${cy2}" r="${r2}"/>
    <path d="M${cx2},${cy2-r2} L${cx2},${cy2+r2} M${cx2-r2},${cy2} L${cx2+r2},${cy2}"/>
  </g>`;

  const cx=1480, cy=90, r=55;
  svg += `<g stroke="#5a4325" fill="none" stroke-width="1.2" opacity="0.8">
    <circle cx="${cx}" cy="${cy}" r="${r}"/>
    <circle cx="${cx}" cy="${cy}" r="${r-10}"/>
    <path d="M${cx},${cy-r} L${cx},${cy+r} M${cx-r},${cy} L${cx+r},${cy} M${cx-r*0.7},${cy-r*0.7} L${cx+r*0.7},${cy+r*0.7} M${cx-r*0.7},${cy+r*0.7} L${cx+r*0.7},${cy-r*0.7}"/>
  </g>
  <g fill="#5a4325"><path d="M${cx},${cy-r-14} L${cx-7},${cy-r+4} L${cx+7},${cy-r+4} Z"/></g>`;

  svg += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" filter="url(#paper)" opacity="0.5"/>`;
  svg += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#vignette)"/>`;
  svg += `<rect x="10" y="10" width="${MAP_W-20}" height="${MAP_H-20}" fill="none" stroke="#5a4325" stroke-width="5"/>`;
  svg += `<rect x="20" y="20" width="${MAP_W-40}" height="${MAP_H-40}" fill="none" stroke="#5a4325" stroke-width="1.5"/>`;
  svg += `<g id="markers"></g><g id="paths"></g>`;
  svg += `</svg>`;
  return svg;
}

/* =========================================================================
   HERO — parallax landing section
   ========================================================================= */
function Hero({ onEnter }){
  const [offset, setOffset] = useState(0);
  useEffect(()=>{
    const onScroll = ()=> setOffset(window.scrollY);
    window.addEventListener('scroll', onScroll, {passive:true});
    return ()=> window.removeEventListener('scroll', onScroll);
  },[]);
  return (
    <>
      <section id="hero">
        <div className="layer layer-sky" style={{transform:`translateY(${offset*0.15}px)`}}/>
        <div className="layer layer-stars" style={{transform:`translateY(${offset*0.3}px)`}}/>
        <div className="layer layer-hills" style={{transform:`translateY(${offset*0.5}px)`}}>
          <svg viewBox="0 0 1200 300" preserveAspectRatio="none">
            <path d="M0,300 L0,180 Q200,100 400,170 Q600,80 800,160 Q1000,90 1200,170 L1200,300 Z" fill="#141d19"/>
          </svg>
        </div>
        <div id="hero-content" style={{transform:`translateY(${offset*0.2}px)`, opacity:Math.max(0,1-offset/400)}}>
          <div id="hero-kicker">Fan-made story tracker</div>
          <h1 id="hero-title">Chronicle Map</h1>
          <p id="hero-sub">
            Follow every house, character, and battle across a living map — scrub
            the timeline to any point in the story and watch the world react.
          </p>
          <button id="hero-cta" onClick={onEnter}>Open the map ↓</button>
        </div>
        <div id="hero-scrolldown">Scroll</div>
      </section>
      <section id="feature-strip">
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Track by feature</h3>
          <p>Toggle houses, battles, characters, and key events independently.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Spoiler-safe timeline</h3>
          <p>Scrub to any in-world date — nothing later is ever shown.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Character paths</h3>
          <p>Watch routes animate across the map as the story unfolds.</p>
        </div>
        <div className="feature">
          <div className="ficon">◆</div>
          <h3>Smart clustering</h3>
          <p>Characters sharing a location group into one clean, clickable marker.</p>
        </div>
      </section>
    </>
  );
}

/* =========================================================================
   MAP APP
   ========================================================================= */
function progressValue(item){ return item.day; }
function characterStateAt(ch, progress){
  let stops = ch.path.filter(s=> s.day <= progress);
  if(stops.length===0) return null;
  const idx = ch.path.indexOf(stops[stops.length-1]);
  return { loc: stops[stops.length-1].loc, stopIndex: idx };
}

function MapApp(){
  const mapSVG = useMemo(buildMapSVG, []);
  const canvasRef = useRef(null);
  const mapwrapRef = useRef(null);
  const markersGRef = useRef(null);
  const pathsGRef = useRef(null);
  const svgElRef = useRef(null);

  const [currentDay, setCurrentDay] = useState(MIN_DAY);
  const [activeLayers, setActiveLayers] = useState(new Set(['houses','battles','characters','paths']));
  const [activeHouses, setActiveHouses] = useState(new Set(HOUSES.map(h=>h.id)));
  const [activeChars, setActiveChars] = useState(new Set());
  const [playing, setPlaying] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoData, setInfoData] = useState(null);
  const [searchQ, setSearchQ] = useState('');

  const transformRef = useRef({scale:0.52, panX:-30, panY:-10});
  const dragRef = useRef({dragging:false, lastX:0, lastY:0});

  const applyTransform = useCallback(()=>{
    const t = transformRef.current;
    if(canvasRef.current) canvasRef.current.style.transform = `translate(${t.panX}px,${t.panY}px) scale(${t.scale})`;
  },[]);

  useEffect(()=>{
    if(!canvasRef.current) return;
    canvasRef.current.innerHTML = mapSVG;
    svgElRef.current = canvasRef.current.querySelector('svg');
    markersGRef.current = svgElRef.current.querySelector('#markers');
    pathsGRef.current = svgElRef.current.querySelector('#paths');
    applyTransform();
    renderAll();
    // eslint-disable-next-line
  },[]);

  function zoomAt(clientX, clientY, factor){
    const rect = mapwrapRef.current.getBoundingClientRect();
    const t = transformRef.current;
    const mx = clientX-rect.left, my = clientY-rect.top;
    const newScale = Math.min(2.5, Math.max(0.25, t.scale*factor));
    t.panX = mx - (mx-t.panX)*(newScale/t.scale);
    t.panY = my - (my-t.panY)*(newScale/t.scale);
    t.scale = newScale;
    applyTransform();
  }

  useEffect(()=>{
    const el = mapwrapRef.current;
    if(!el) return;
    function onDown(e){
      const point = e.touches ? e.touches[0] : e;
      if(point.target && point.target.closest && point.target.closest('.marker')) return;
      dragRef.current = {dragging:true, lastX:point.clientX, lastY:point.clientY};
      el.classList.add('dragging');
    }
    function onMove(e){
      if(!dragRef.current.dragging) return;
      const point = e.touches ? e.touches[0] : e;
      const t = transformRef.current;
      t.panX += (point.clientX - dragRef.current.lastX);
      t.panY += (point.clientY - dragRef.current.lastY);
      dragRef.current.lastX = point.clientX;
      dragRef.current.lastY = point.clientY;
      applyTransform();
    }
    function onUp(){ dragRef.current.dragging=false; el.classList.remove('dragging'); }
    function onWheel(e){
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.08 : 0.92);
    }
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    el.addEventListener('touchstart', onDown, {passive:true});
    window.addEventListener('touchmove', onMove, {passive:true});
    window.addEventListener('touchend', onUp);
    el.addEventListener('wheel', onWheel, {passive:false});
    return ()=>{
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      el.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  },[]);

  function visibleBattles(){ return BATTLES.filter(b=> b.day <= currentDay); }
  function visibleEvents(){ return EVENTS.filter(e=> e.day <= currentDay); }

  function markerSVG(x,y,kind,label,type,id,color){
    const colors = {red:'var(--red)', green:'var(--green)', gold:'var(--gold)', gray:'#6b7a70'};
    const r = type==='seat'? 8 : type==='battle'?7:6;
    const fill = color || colors[kind];
    return `<g class="marker" data-type="${type}" data-id="${id}">
      ${type==='seat'?`<circle class="ring" cx="${x}" cy="${y}" r="${r+6}" stroke="${fill}" fill="none" stroke-width="1.5" opacity="0.5"/>`:''}
      <circle class="core" cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#0a0f0c" stroke-width="1.5"/>
      <text x="${x+r+6}" y="${y+4}" font-family="Trebuchet MS, sans-serif" font-size="11" font-weight="600" fill="#241a0d" paint-order="stroke" stroke="#f4e8c4" stroke-width="3">${label}</text>
    </g>`;
  }
  function charMarkerSVG(x,y,ch){
    return `<g class="marker" data-type="character" data-id="${ch.id}">
      <rect x="${x+7}" y="${y-34}" width="${Math.max(30,ch.name.length*6.2)}" height="14" rx="4" fill="#f4e8c4" opacity="0.82"/>
      <circle class="core" cx="${x}" cy="${y-26}" r="6" fill="${ch.color}" stroke="#0a0f0c" stroke-width="1.5"/>
      <text x="${x+10}" y="${y-22}" font-family="Iowan Old Style, Georgia, serif" font-style="italic" font-size="11.5" fill="#241a0d" paint-order="stroke" stroke="#f4e8c4" stroke-width="3">${ch.name}</text>
    </g>`;
  }
  function clusterMarkerSVG(x,y,chars,locId){
    const n = chars.length;
    return `<g class="marker" data-type="cluster" data-id="${locId}">
      <rect x="${x+14}" y="${y-34}" width="130" height="14" rx="4" fill="#f4e8c4" opacity="0.9"/>
      <circle class="core" cx="${x}" cy="${y-26}" r="9" fill="var(--gold)" stroke="#0a0f0c" stroke-width="1.5"/>
      <text x="${x}" y="${y-23}" text-anchor="middle" fill="#161109" font-weight="700" font-size="10">${n}</text>
      <text x="${x+18}" y="${y-22}" font-family="Iowan Old Style, Georgia, serif" font-style="italic" font-size="11.5" fill="#241a0d" paint-order="stroke" stroke="#f4e8c4" stroke-width="3">${n} characters here</text>
    </g>`;
  }

  function renderMarkers(){
    if(!markersGRef.current) return;
    markersGRef.current.innerHTML = '';
    let html = '';
    if(activeLayers.has('battles')){
      visibleBattles().forEach(b=>{
        if(!(activeHouses.has(b.sides[0])||activeHouses.has(b.sides[1]))) return;
        const loc = LOCATIONS[b.loc];
        html += markerSVG(loc.x, loc.y-18, 'red', b.name, 'battle', b.id);
      });
    }
    if(activeLayers.has('events')){
      visibleEvents().forEach(e=>{
        const loc = LOCATIONS[e.loc];
        html += markerSVG(loc.x+18, loc.y+18, 'green', e.name, 'event', e.id);
      });
    }
    if(activeLayers.has('houses')){
      HOUSES.forEach(h=>{
        if(!activeHouses.has(h.id)) return;
        const loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===h.id)];
        if(loc) html += markerSVG(loc.x, loc.y, 'gold', loc.name, 'seat', h.id, h.color);
      });
      Object.keys(LOCATIONS).filter(k=>!LOCATIONS[k].house).forEach(k=>{
        const loc = LOCATIONS[k];
        html += markerSVG(loc.x, loc.y, 'gray', loc.name, 'town', k);
      });
    }
    if(activeLayers.has('characters')){
      const clusters = {};
      CHARACTERS.forEach(ch=>{
        if(activeChars.size>0 && !activeChars.has(ch.id)) return;
        const state = characterStateAt(ch, currentDay);
        if(!state) return;
        (clusters[state.loc] = clusters[state.loc] || []).push(ch);
      });
      Object.entries(clusters).forEach(([locId, chars])=>{
        const loc = LOCATIONS[locId];
        html += chars.length===1 ? charMarkerSVG(loc.x, loc.y, chars[0]) : clusterMarkerSVG(loc.x, loc.y, chars, locId);
      });
    }
    markersGRef.current.innerHTML = html;
    markersGRef.current.querySelectorAll('.marker').forEach(el=>{
      el.style.cursor = 'pointer';
      el.addEventListener('click', ()=> handleOpenInfo(el.dataset.type, el.dataset.id));
    });
  }

  function renderPaths(){
    if(!pathsGRef.current) return;
    if(!activeLayers.has('paths')){ pathsGRef.current.innerHTML=''; return; }
    const charsToShow = activeChars.size>0 ? CHARACTERS.filter(c=>activeChars.has(c.id)) : [];
    let html = '';
    charsToShow.forEach(ch=>{
      const stops = ch.path.filter(s=>s.day<=currentDay);
      if(stops.length<2) return;
      let dstr = '';
      stops.forEach((s,i)=>{
        const loc = LOCATIONS[s.loc];
        dstr += (i===0?'M':'L') + `${loc.x} ${loc.y-40} `;
      });
      html += `<path d="${dstr}" fill="none" stroke="${ch.color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.85"/>`;
      stops.forEach((s,i)=>{
        const loc = LOCATIONS[s.loc];
        const isCurrent = i===stops.length-1;
        html += `<circle cx="${loc.x}" cy="${loc.y-40}" r="${isCurrent?6:4}" fill="${ch.color}" stroke="${isCurrent?'var(--gold)':'#0a0f0c'}" stroke-width="${isCurrent?2.5:1.5}"/>`;
      });
    });
    pathsGRef.current.innerHTML = html;
  }

  function renderLayerVisibility(){
    if(!svgElRef.current) return;
    svgElRef.current.querySelectorAll('[data-house]').forEach(el=>{
      const h = el.getAttribute('data-house');
      const show = activeLayers.has('houses') && activeHouses.has(h);
      el.style.opacity = show ? 1 : 0.08;
    });
  }

  function renderAll(){ renderMarkers(); renderPaths(); renderLayerVisibility(); }
  useEffect(renderAll, [currentDay, activeLayers, activeHouses, activeChars]);

  useEffect(()=>{
    if(!playing) return;
    const t = setInterval(()=>{
      setCurrentDay(prev=>{
        if(prev>=MAX_DAY){ setPlaying(false); return prev; }
        return Math.min(MAX_DAY, prev+5);
      });
    }, 500);
    return ()=> clearInterval(t);
  },[playing]);

  function nearestTag(){
    const all = [...BATTLES, ...EVENTS].filter(x=>x.day<=currentDay).sort((a,b)=>b.day-a.day);
    return all.length ? all[0].name : 'The story has not yet begun';
  }
  function latestTickerItem(){
    const battles = visibleBattles(), events = visibleEvents();
    const candidates = [battles[battles.length-1], events[events.length-1]].filter(Boolean);
    if(!candidates.length) return null;
    return candidates.sort((a,b)=>b.day-a.day)[0];
  }

  function toggleSet(setter, id){
    setter(prev=>{
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleOpenInfo(type, id){
    let payload = { type, id };
    setInfoData(payload);
    setInfoOpen(true);
    if(type!=='character' && type!=='cluster'){
      let loc = null;
      if(type==='seat') loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===id)];
      else if(type==='town') loc = LOCATIONS[id];
      else if(type==='battle') loc = LOCATIONS[BATTLES.find(b=>b.id===id).loc];
      else if(type==='event') loc = LOCATIONS[EVENTS.find(e=>e.id===id).loc];
      if(loc) focusOn(loc);
    }
  }

  function focusOn(loc){
    const rect = mapwrapRef.current.getBoundingClientRect();
    const t = transformRef.current;
    t.scale = 1.1;
    t.panX = rect.width/2 - loc.x*t.scale;
    t.panY = rect.height/2 - loc.y*t.scale;
    applyTransform();
  }

  function allSearchable(){
    const items = [];
    HOUSES.forEach(h=>items.push({label:h.name,sub:'House',type:'seat',id:h.id}));
    CHARACTERS.forEach(c=>items.push({label:c.name,sub:'Character',type:'character',id:c.id}));
    BATTLES.forEach(b=>items.push({label:b.name,sub:'Battle',type:'battle',id:b.id}));
    EVENTS.forEach(e=>items.push({label:e.name,sub:'Event',type:'event',id:e.id}));
    Object.entries(LOCATIONS).forEach(([k,l])=>items.push({label:l.name,sub:'Location',type: l.type==='seat'?'seat':'town', id: l.house||k}));
    return items;
  }
  const searchMatches = searchQ.trim() ? allSearchable().filter(i=>i.label.toLowerCase().includes(searchQ.toLowerCase())).slice(0,8) : [];

  function renderInfoContent(){
    if(!infoData) return null;
    const { type, id } = infoData;
    let kicker='', title='', meta='', body='', extra=null;
    if(type==='seat'){
      const h = HOUSES.find(x=>x.id===id);
      const loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===id)];
      kicker='House seat'; title=h.name; meta=loc.name;
      body = <>{loc.desc}<br/><br/><strong style={{color:'var(--ink)'}}>Sigil:</strong> {h.sigil}</>;
      const members = CHARACTERS.filter(c=>c.house===id);
      extra = <>
        <div className="stat-row"><span>Seat</span><span>{loc.name}</span></div>
        <div className="stat-row"><span>Tracked characters</span><span>{members.length}</span></div>
      </>;
    } else if(type==='town'){
      const loc = LOCATIONS[id];
      kicker='Location'; title=loc.name; body=loc.desc;
    } else if(type==='cluster'){
      const loc = LOCATIONS[id];
      const here = CHARACTERS.filter(ch=>{
        if(activeChars.size>0 && !activeChars.has(ch.id)) return false;
        const state = characterStateAt(ch, currentDay);
        return state && state.loc===id;
      });
      kicker='Multiple characters here'; title=loc.name; meta=`${here.length} characters currently here`;
      body = `As of ${dLabel(currentDay)}, everyone below is at ${loc.name}. Click a name for their full path.`;
      extra = here.map(ch=>{
        const state = characterStateAt(ch, currentDay);
        const stopDate = ch.path[state.stopIndex].day;
        const houseName = HOUSES.find(h=>h.id===ch.house)?.name || 'Unaligned';
        return (
          <div key={ch.id} className="stat-row" style={{cursor:'pointer'}} onClick={()=>handleOpenInfo('character', ch.id)}>
            <span><span style={{display:'inline-block',width:8,height:8,borderRadius:'50%',background:ch.color,marginRight:6}}/>{ch.name}</span>
            <span>{houseName.replace('House ','')} · since {dLabel(stopDate)}</span>
          </div>
        );
      });
    } else if(type==='battle'){
      const b = BATTLES.find(x=>x.id===id);
      const loc = LOCATIONS[b.loc];
      kicker='Battle'; title=b.name; meta=`${dLabel(b.day)} · ${loc.name}`; body=b.desc;
      extra = <>
        <div className="stat-row"><span>Sides</span><span>{b.sides.map(s=>HOUSES.find(h=>h.id===s)?.name).join(' vs ')}</span></div>
        <div className="stat-row"><span>Outcome</span><span>{b.outcome}</span></div>
      </>;
    } else if(type==='event'){
      const e = EVENTS.find(x=>x.id===id);
      const loc = LOCATIONS[e.loc];
      kicker='Key event'; title=e.name; meta=`${dLabel(e.day)} · ${loc.name}`; body=e.desc;
    } else if(type==='character'){
      const ch = CHARACTERS.find(x=>x.id===id);
      const state = characterStateAt(ch, currentDay);
      const loc = state ? LOCATIONS[state.loc] : null;
      kicker='Character'; title=ch.name;
      meta = HOUSES.find(h=>h.id===ch.house)?.name || 'Unaligned';
      body = loc ? <>Currently at <strong style={{color:'var(--ink)'}}>{loc.name}</strong>, as of this point in the story.</> : 'Not yet introduced.';
      const stopsShown = ch.path.filter(s=>s.day<=currentDay);
      extra = <>
        <div className="stat-row"><span>Locations visited</span><span>{stopsShown.length}</span></div>
        {stopsShown.map((s,i)=>(
          <div key={i} className="stat-row"><span>{dLabel(s.day)}</span><span>{LOCATIONS[s.loc].name}</span></div>
        ))}
      </>;
    }
    return (
      <div id="infopanel-content">
        <button id="infopanel-close" onClick={()=>setInfoOpen(false)}>✕</button>
        <div id="infopanel-kicker">{kicker}</div>
        <div id="infopanel-title">{title}</div>
        {meta && <div id="infopanel-meta">{meta}</div>}
        <div id="infopanel-body">{body}</div>
        {extra}
      </div>
    );
  }

  return (
    <div id="app">
      <div id="topbar">
        <button id="hamburger" onClick={()=>setSidebarOpen(o=>!o)}>☰</button>
        <div id="brand">Chronicle Map<span>fan tracker — sample chronology</span></div>
        <div id="search-wrap">
          <input placeholder="Search characters, places, houses…" value={searchQ}
            onChange={e=>setSearchQ(e.target.value)} />
          {searchMatches.length>0 && (
            <div id="search-results">
              {searchMatches.map((m,i)=>(
                <div key={i} className="sres" onClick={()=>{
                  setSearchQ('');
                  handleOpenInfo(m.type, m.id);
                  let loc=null;
                  if(m.type==='seat') loc = LOCATIONS[Object.keys(LOCATIONS).find(k=>LOCATIONS[k].house===m.id)];
                  else if(m.type==='town') loc = LOCATIONS[m.id];
                  else if(m.type==='character'){ const ch=CHARACTERS.find(c=>c.id===m.id); const st=characterStateAt(ch,currentDay); loc= st?LOCATIONS[st.loc]:null; }
                  else if(m.type==='battle') loc = LOCATIONS[BATTLES.find(b=>b.id===m.id).loc];
                  else if(m.type==='event') loc = LOCATIONS[EVENTS.find(e=>e.id===m.id).loc];
                  if(loc) focusOn(loc);
                }}>{m.label}<small>{m.sub}</small></div>
              ))}
            </div>
          )}
        </div>
        <div id="topbar-right">
          <span className="badge">{dLabel(currentDay)}</span>
        </div>
      </div>

      <div id="sidebar-backdrop" className={sidebarOpen?'open':''} onClick={()=>setSidebarOpen(false)}/>
      <div id="sidebar" className={sidebarOpen?'open':''}>
        <div className="section">
          <div className="section-title">Story progress <small onClick={()=>setCurrentDay(MIN_DAY)}>reset</small></div>
          <div id="timeline-box">
            <div id="timeline-label">{dLabel(currentDay)}</div>
            <div id="timeline-sub">{nearestTag()}</div>
            <input type="range" id="timeline-slider" min={MIN_DAY} max={MAX_DAY} value={currentDay}
              onChange={e=>setCurrentDay(parseInt(e.target.value))} />
            <div id="timeline-controls">
              <button className="tbtn" onClick={()=>setCurrentDay(MIN_DAY)}>⏮</button>
              <button className="tbtn" onClick={()=>setCurrentDay(p=>Math.max(MIN_DAY,p-7))}>◀</button>
              <button className="tbtn" id="play-btn" onClick={()=>setPlaying(p=>!p)}>{playing?'⏸ Pause':'▶ Play'}</button>
              <button className="tbtn" onClick={()=>setCurrentDay(p=>Math.min(MAX_DAY,p+7))}>▶</button>
              <button className="tbtn" onClick={()=>setCurrentDay(MAX_DAY)}>⏭</button>
            </div>
          </div>
        </div>

        <div className="section">
          <div className="section-title">Track by feature</div>
          {[
            ['houses','House territories','var(--gold)'],
            ['battles','Battles & sieges','var(--red)'],
            ['characters','Character locations','var(--blue)'],
            ['paths','Character paths','var(--purple)'],
            ['events','Other key events','var(--green)'],
          ].map(([key,label,color])=>(
            <div key={key} className={`filter-row ${activeLayers.has(key)?'active':''}`}
              onClick={()=>toggleSet(setActiveLayers, key)}>
              <span className="dot" style={{background:color}}/>{label}
            </div>
          ))}
        </div>

        <div className="section">
          <div className="section-title">Houses</div>
          {HOUSES.map(h=>(
            <div key={h.id} className={`filter-row ${activeHouses.has(h.id)?'active':''}`}
              onClick={()=>toggleSet(setActiveHouses, h.id)}>
              <span className="dot" style={{background:h.color}}/>{h.name}
              <span className="count">{CHARACTERS.filter(c=>c.house===h.id).length}</span>
            </div>
          ))}
        </div>

        <div className="section">
          <div className="section-title">Follow characters</div>
          {CHARACTERS.map(ch=>{
            const houseName = HOUSES.find(h=>h.id===ch.house)?.name.replace('House ','') || 'Unaligned';
            return (
              <div key={ch.id} className={`char-row ${activeChars.has(ch.id)?'active':''}`}
                onClick={()=>toggleSet(setActiveChars, ch.id)}>
                <span className="swatch" style={{background:ch.color}}/>{ch.name}
                <span className="house-tag">{houseName}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div id="mapwrap" ref={mapwrapRef}>
        <div id="mapcanvas" ref={canvasRef}></div>

        <div id="ticker">
          <div id="ticker-title">Currently, up to this point in the story</div>
          <div id="ticker-body">
            {(() => {
              const latest = latestTickerItem();
              if(!latest) return <span style={{color:'var(--ink-faint)',fontStyle:'italic',fontFamily:'var(--font-body)',fontSize:12.5}}>The story has not yet begun.</span>;
              const locName = LOCATIONS[latest.loc]?.name || '';
              return <>{latest.name} <span className="loc">— {locName}</span><br/>
                <span style={{fontSize:11.5,color:'var(--ink-faint)',fontFamily:'var(--font-body)'}}>{latest.desc}</span></>;
            })()}
          </div>
        </div>

        <div id="legend">
          <div><span className="sw" style={{background:'var(--gold)'}}/>Capital / seat</div>
          <div><span className="sw" style={{background:'var(--red)'}}/>Battle site</div>
          <div><span className="sw" style={{background:'var(--blue)'}}/>Character location</div>
          <div><span className="sw" style={{background:'var(--green)'}}/>Other event</div>
        </div>

        <div id="zoom-controls">
          <button onClick={()=>{const r=mapwrapRef.current.getBoundingClientRect(); zoomAt(r.left+r.width/2, r.top+r.height/2, 1.2);}}>+</button>
          <button onClick={()=>{transformRef.current={scale:0.52,panX:-30,panY:-10}; applyTransform();}}>⤾</button>
          <button onClick={()=>{const r=mapwrapRef.current.getBoundingClientRect(); zoomAt(r.left+r.width/2, r.top+r.height/2, 0.83);}}>−</button>
        </div>

        <div id="welcome-note" style={{position:'absolute',bottom:14,left:'50%',transform:'translateX(-50%)',fontSize:11,color:'var(--ink-faint)',background:'rgba(22,31,26,.85)',padding:'6px 14px',borderRadius:20,border:'1px solid var(--line)',pointerEvents:'none'}}>
          Drag to pan · scroll or +/− to zoom · tap any marker for details
        </div>

        <div id="infopanel" className={infoOpen?'open':''}>
          {renderInfoContent()}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   ROOT
   ========================================================================= */
function Root(){
  const appRef = useRef(null);
  return (
    <>
      <Hero onEnter={()=> appRef.current.scrollIntoView({behavior:'smooth'})} />
      <div ref={appRef}><MapApp/></div>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root/>);
