// A landscape phone can report a viewport wider than the desktop breakpoint.
export const phoneQuery='(max-width: 600px), (pointer: coarse) and (max-width: 1000px) and (max-height: 600px)';

// The tray and the button share one hold. Consume the compatibility click
// even if a cancellation or a turn change has already stopped the meter.
export function bindRollPress(buttons,isPhone,canStart,start,finish){
 let held=null;
 function release(launch){
  if(!held)return;
  held=null;
  finish(launch);
 }
 for(const button of buttons){
  let pressed=false;
  button.addEventListener('pointerdown',e=>{
   if(e.button!==0||e.isPrimary===false)return;
   pressed=false;
   if(held||button.disabled||!canStart(button))return;
   e.preventDefault();
   held={button,id:e.pointerId};
   pressed=true;
   try{button.setPointerCapture(e.pointerId);}catch{}
   start();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
   button.addEventListener(type,e=>{
    if(held?.button!==button||held.id!==e.pointerId)return;
    if(type==='pointerup')e.preventDefault();
    release(type==='pointerup');
   });
  }
  button.addEventListener('click',e=>{
   if(pressed&&e.detail!==0){
    e.preventDefault();
    e.stopImmediatePropagation();
   }
   pressed=false;
  },true);
  button.addEventListener('contextmenu',e=>{if(isPhone())e.preventDefault();});
 }
 return release;
}

export function setupPhone($,media,changed){
 const root=document.documentElement,meta=document.querySelector('meta[name="viewport"]');
 const original=meta.content;
 const dialog=$('playersDialog');
 const restorePanel=()=>{
  if($('playersPanel').parentElement===dialog)$('side').append($('playersPanel'));
 };
 $('playersButton').onclick=()=>{
  if(!media.matches||dialog.open)return;
  dialog.append($('playersPanel'));
  dialog.showModal();
 };
 $('closePlayers').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{if(!dialog.open)restorePanel();});
 function layout(){
  root.classList.toggle('phone',media.matches);
  meta.content=original+(media.matches?',maximum-scale=1,user-scalable=no':'');
  for(const event of ['touchmove','gesturestart']){
   if(media.matches)document.addEventListener(event,preventZoom,{passive:false});
   else document.removeEventListener(event,preventZoom);
  }
  if(media.matches){
   $('turnCard').append($('moveChoices'));
  }else{
   if(dialog.open)dialog.close();
   restorePanel();
   $('board').after($('moveChoices'));
  }
 }
 // Safari may ignore the viewport zoom flags. Leave single-finger scrolling
 // available in longer dialogs, including the rules and online lobby.
 const preventZoom=e=>{
  if(media.matches&&(e.type==='gesturestart'||e.touches.length>1))e.preventDefault();
 };
 layout();
 media.addEventListener('change',()=>{layout();changed();});
}
