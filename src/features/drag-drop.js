/* ============ drag & drop (pointer: マウス/タッチ両対応) ============ */
function enableDrag(container,rowSel,commit){
  container.querySelectorAll(rowSel+' .draghandle').forEach(h=>{
    h.onpointerdown=e=>{
      if(e.button!=null&&e.button!==0)return;
      if(e.pointerType==='touch'&&container.id==='upcoming')return;
      e.preventDefault();e.stopPropagation();
      const row=h.closest(rowSel);
      row.classList.add('dragging');
      let moved=false;
      const move=ev=>{
        moved=true;
        const els=document.elementsFromPoint(ev.clientX,ev.clientY);
        const over=els.find(x=>x!==row&&x.matches&&x.matches(rowSel)&&x.parentElement===container);
        if(over){
          const rect=over.getBoundingClientRect();
          const after=ev.clientY>rect.top+rect.height/2;
          container.insertBefore(row,after?over.nextSibling:over);
          beep(880,.03,'sine',.04);
        }
      };
      const cleanup=()=>{
        row.classList.remove('dragging');
        document.removeEventListener('pointermove',move);
        document.removeEventListener('pointerup',up);
        document.removeEventListener('pointercancel',up);
        try{h.releasePointerCapture(e.pointerId);}catch(_){}
      };
      const up=()=>{
        cleanup();
        if(moved)commit([...container.querySelectorAll(rowSel)].map(x=>x.dataset.id));
      };
      try{h.setPointerCapture(e.pointerId);}catch(_){}
      document.addEventListener('pointermove',move);
      document.addEventListener('pointerup',up);
      document.addEventListener('pointercancel',up);
    };
  });
}
