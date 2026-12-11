// Local preview only. Activate a stationary primary touch through requestSubmit:
// Chromium can deliver pointerup without a compatibility click after editing a
// numeric field. Mouse click and keyboard Enter keep their native form path.
(() => {
 'use strict';
 let press=null,completed=null;
 const submitButton=target=>target.closest?.('#ellipse-parameters button[type="submit"]');
 document.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch')return;
  completed=null;
  const button=submitButton(event.target);
  press=button&&!button.disabled&&event.isPrimary?
   {id:event.pointerId,button,form:button.form,x:event.clientX,y:event.clientY,cancelled:false}:null;
 });
 document.addEventListener('pointermove',event=>{
  if(press&&event.pointerId===press.id&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)press.cancelled=true;
 });
 document.addEventListener('pointercancel',event=>{if(press?.id===event.pointerId)press=null;});
 document.addEventListener('pointerup',event=>{
  if(!press||press.id!==event.pointerId)return;
  const current=press;press=null;
  completed={id:event.pointerId};
  const box=current.button.getBoundingClientRect();
  if(current.cancelled||!current.button.isConnected||current.button.disabled||
   event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)return;
  current.form.requestSubmit(current.button);
 });
 // Suppress only the compatibility click from that same touch. A new pointerdown
 // clears the token, so a second deliberate tap is a new submit. detail=0 keyboard
 // activation and ordinary mouse clicks are untouched.
 document.addEventListener('click',event=>{
  if(completed&&event.pointerId===completed.id&&event.pointerType==='touch'){
   completed=null;event.preventDefault();event.stopPropagation();
  }
 },true);
 window.addEventListener('blur',()=>{press=null;completed=null;});
})();
