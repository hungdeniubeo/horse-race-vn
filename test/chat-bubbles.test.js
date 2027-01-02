import test from 'node:test';
import assert from 'node:assert/strict';
import {chatBubbles} from '../src/chat-bubbles.js';
import {stickers} from '../src/stickers.js';

function render(t){
 const old=globalThis.document;
 t.mock.timers.enable({apis:['setTimeout']});
 t.after(()=>{globalThis.document=old;});
 const element=()=>({
  children:[],classList:new Set(),style:{setProperty(){}},setAttribute(){},
  append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parent=this;n.isConnected=true;}},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.isConnected=false;}
 });
 const cards=[element(),element()],foot=element(),sheet=element();
 sheet.classList.contains=sheet.classList.has;
 const players={querySelector:s=>cards[Number(s.match(/"(\d)"/)[1])]};
 globalThis.document={createElement:element,getElementById:id=>({players,boardFoot:foot,chatDock:sheet})[id]};
 return {cards,foot,sheet};
}
const msg={actor:'guest',name:'Thỏ',color:0,text:'Xem nè!',at:4000};

test('a bubble stays with the sender through a rerender, expires once and supports fast sticker sends',t=>{
 const {cards,foot}=render(t),b=chatBubbles(()=>false);
 b.show(msg,'host',4000);
 b.show({...msg,color:1,actor:'host'},'host',4000);
 t.mock.timers.tick(1000);
 const first=cards[0].children[0];
 first.remove();cards[0]= { ...cards[0],children:[] };
 b.restore();
 assert.equal(cards[0].children[0],first);
 b.show({...msg,text:stickers[0].token,at:5000},'host',5000);
 assert.equal(cards[0].children.length,1);
 assert.equal(cards[0].children[0].children[1].className,'chat-sticker');
 b.show({...msg,color:null},'host',5000);
 assert.ok(foot.children[0].classList.has('viewer-bubble'));
 t.mock.timers.tick(2000);
 assert.equal(cards[1].children.length,0);
 assert.equal(cards[0].children.length,1);
 t.mock.timers.tick(1000);
 assert.equal(cards[0].children.length+foot.children.length,0);
});

test('phone keeps one live message, skips older messages, reactions and an open chat',t=>{
 const {foot,sheet}=render(t),b=chatBubbles(()=>true);
 b.show(msg,'host',9000);
 b.show({...msg,revision:1},'host',4000);
 b.show({...msg,reaction:true},'host',4000);
 assert.equal(foot.children.length,0);
 b.show(msg,'host',4000);
 b.show({...msg,text:'<b>hello</b>',at:4100},'host',4100);
 b.show(msg,'host',4200);
 assert.equal(foot.children.length,1);
 assert.equal(foot.children[0].children[1].textContent,'<b>hello</b>');
 b.clear();
 sheet.classList.add('expanded');
 b.show(msg,'host',4500);
 assert.equal(foot.children.length,0);
});
