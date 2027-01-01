// All metalwork is vector artwork, so the same crest fits the board and the results header.
export function crest(rank,id){
 const [shine,light,mid,edge,shadow]=rank===3?
  ['#ffecd7','#ffc290','#e18a50','#ad5128','#612b19']:rank===2?
  ['#fff','#e8f6ff','#b3cff1','#789cc6','#425e89']:
  ['#fffbe1','#ffe7a0','#ffc94f','#d98a16','#8b450c'];
 const metal='url(#'+id+'-metal)',rim='url(#'+id+'-rim)';
 const leaves=[[31,96,52],[20,121,38],[17,150,16],[23,179,-8],[39,202,-28],[62,219,-46]]
  .map(([x,y,angle])=>`<g transform="translate(${x} ${y}) rotate(${angle})">
   <path d="M0 16Q-15 4 0-17Q14 1 0 16" fill="${rim}" stroke="${edge}" stroke-width=".7"/>
   <path d="M0 15Q-3 0 0-14Q-11 3 0 15" fill="${shine}" opacity=".42"/></g>`).join('');
 const jewel=rank===3?`<g stroke-linejoin="round">
  <path fill="${metal}" stroke="${shadow}" stroke-width="2" d="M112 5 123 27 148 31 130 49 134 73 112 62 90 73 94 49 76 31 101 27Z"/>
  <path fill="${shine}" d="M112 5V43L101 27ZM76 31 112 43 94 49Z"/>
  <path fill="${edge}" d="M112 43 123 27 148 31ZM112 43 130 49 134 73ZM112 43V62L90 73Z"/>
  <path fill="${rim}" d="M112 43 148 31 130 49ZM112 43 112 62 134 73Z"/>
  <path fill="none" stroke="${light}" stroke-width="1.4" d="M112 5 123 27 148 31 130 49 134 73 112 62 90 73 94 49 76 31 101 27Z"/>
 </g>`:rank===2?`<g stroke="${light}" stroke-width="1.5">
  <path fill="${rim}" d="M75 41 91 22H133L149 41 112 74Z"/>
  <path fill="${mid}" d="M75 41H149M91 22 98 41 112 74 126 41 133 22M98 41 112 22 126 41"/>
  <path fill="${shine}" d="M98 41 112 22 126 41Z"/></g>`:
  `<g fill="${metal}" stroke="${shadow}" stroke-width="1.5" stroke-linejoin="round">
   <path d="M79 59 69 21 97 39 112 9 127 39 155 21 145 59Z"/>
   <path fill="${shine}" stroke="none" opacity=".8" d="M73 26 97 41 112 14 112 19 98 45Z"/>
   <circle cx="69" cy="21" r="6"/><circle cx="112" cy="9" r="7"/><circle cx="155" cy="21" r="6"/>
   <rect x="77" y="57" width="70" height="12" rx="6"/>
   <path d="M112 36 118 44 112 52 106 44Z" fill="#14213e" stroke="${shine}"/>
  </g>`;
 return `<svg viewBox="0 0 224 240" class="race-crest" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="${id}-metal" x2="0" y2="1">
   <stop stop-color="${shine}"/><stop offset=".27" stop-color="${light}"/><stop offset=".63" stop-color="${mid}"/>
   <stop offset=".89" stop-color="${edge}"/><stop offset="1" stop-color="${light}"/>
  </linearGradient>
  <linearGradient id="${id}-rim" x2=".8" y2="1">
   <stop stop-color="${light}"/><stop offset=".23" stop-color="${edge}"/><stop offset=".45" stop-color="${shine}"/>
   <stop offset=".64" stop-color="${mid}"/><stop offset=".88" stop-color="${edge}"/><stop offset="1" stop-color="${light}"/>
  </linearGradient>
  <radialGradient id="${id}-enamel" cx=".46" cy=".25" r=".85">
   <stop stop-color="#304570"/><stop offset="1" stop-color="#080e23"/>
  </radialGradient>
 </defs>
 <g>${leaves}</g><g transform="translate(224) scale(-1 1)">${leaves}</g>
 <circle cx="112" cy="144" r="77" fill="${rim}" stroke="${shadow}" stroke-width="2"/>
 <circle cx="112" cy="144" r="73" fill="${metal}" stroke="${shine}"/>
 <circle cx="112" cy="144" r="68" fill="none" stroke="${shadow}" stroke-width="3.7" stroke-dasharray=".1 9.61" stroke-linecap="round"/>
 <circle cx="112" cy="144" r="62" fill="url(#${id}-enamel)" stroke="${shadow}" stroke-width="2.5"/>
 <circle cx="112" cy="144" r="59" fill="none" stroke="${light}" stroke-width="1.3"/>
 <g fill="${metal}" stroke="${shadow}" stroke-width="1.2" stroke-linejoin="round">
  <path d="M91 179Q88 163 106 147L97 152 91 161Q82 162 78 153L77 149 102 118 100 103Q109 107 116 115C140 121 151 145 146 179Z"/>
  <path d="M115 118Q142 131 140 171Q135 132 115 118" fill="#152444" stroke="none"/>
  <path d="M102 120 80 149 100 128Z" fill="${shine}" stroke="none" opacity=".72"/>
  <circle cx="105" cy="132" r="3.7" stroke="none" fill="#121b31"/><circle cx="83" cy="151" r="2.3" stroke="none" fill="#121b31"/>
  <rect x="86" y="176" width="65" height="9" rx="4.5"/>
 </g>${jewel}
 </svg>`;
}

export function drawPodium(card,rank,playerName){
 const medal=document.createElement('div');
 medal.className='podium-crest';
 medal.innerHTML=crest(rank,'place');
 const title=document.createElement('strong');
 title.className='rank-title';title.textContent='TOP '+rank;
 const line=document.createElement('div');
 line.className='finish-line';
 const name=document.createElement('bdi');
 name.className='rank-name';name.textContent=playerName;
 line.append(name,[' về nhất!',' về nhì!',' về ba!'][rank-1]);
 const footer=document.createElement('div');
 footer.className='rank-footer';
 footer.textContent=['Nhà vô địch đường đua','Á quân đường đua','Huy chương đồng'][rank-1];
 const divider=document.createElement('i');
 divider.className='podium-divider';divider.setAttribute('aria-hidden','true');
 card.append(medal,title,line,divider,footer);
 for(let i=0;i<4;i++){
  const star=document.createElement('i');star.className='podium-star';star.setAttribute('aria-hidden','true');
  card.append(star);
 }
}
