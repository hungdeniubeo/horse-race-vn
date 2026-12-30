import test from 'node:test';
import assert from 'node:assert/strict';
import {playMotion} from '../src/animation.js';
import {describeMove} from '../src/motion.js';
import {newGame,legalMoves,applyMove} from '../src/engine.js';
function mockBoard(){
 const calls=[];
 class Element{
  constructor(){this.style={setProperty(){}};this.className='';this.children=[];this.parent=null;this.classList={toggle:()=>{},add:()=>{}};}
  setAttribute(){}
  append(...items){for(const item of items){item.parent=this;this.children.push(item);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
  animate(frames,options){calls.push({element:this,frames,duration:options.duration});return {finished:Promise.resolve(),cancel(){}};}
 }
 const board=new Element();globalThis.document={createElement:()=>new Element()};return {board,calls};
}
const frame=(p)=>({zone:'track',position:p});
test('animation presents one distinct hop per square and removes the moving ghost',async()=>{
 const {board,calls}=mockBoard(),path=[[8,1],[8,2],[8,3],[8,4],[8,5]].map(frame);
 await playMotion(board,{kind:'track',player:0,horse:0,color:0,from:path[0],to:path.at(-1),path,captures:[]},new AbortController().signal);
 assert.equal(calls.length,4);assert.ok(calls.every(c=>c.duration===125));assert.equal(board.children.length,0);
});
test('capture animation performs all hops before impact and returns victim afterward',async()=>{
 const {board,calls}=mockBoard(),s=newGame([{name:'A',color:0},{name:'B',color:2}]);s.phase='move';s.dice=[2,3];s.players[0].horses[0]={zone:'track',progress:24};s.players[1].horses[0]={zone:'track',progress:3};
 const move=legalMoves(s)[0],motion=describeMove(s,move,applyMove(s,move)),controller=new AbortController();
 await playMotion(board,motion,controller.signal);
 assert.deepEqual(calls.map(c=>c.duration),[125,125,125,125,125,220,520]);assert.equal(calls[5].element,board);
 assert.equal(calls[6].frames.at(-1).left,((motion.captures[0].to.position[1]+.5)/15*100)+'%');
 controller.abort();assert.equal(board.children.length,0);
});
