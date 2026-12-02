/* menu: close dropdowns on outside click, Escape, or after picking a link */
document.addEventListener('click',e=>document.querySelectorAll('details.nm-dd[open],details.nm-burger[open]').forEach(d=>{if(!d.contains(e.target)||e.target.closest('.nm-panel a'))d.open=false}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.nm-dd[open],details.nm-burger[open]').forEach(d=>d.open=false)});
document.addEventListener('toggle',e=>{const d=e.target;if(d.open&&d.matches&&d.matches('details.nm-dd,details.nm-burger'))document.querySelectorAll('details.nm-dd[open],details.nm-burger[open]').forEach(o=>{if(o!==d&&!o.contains(d)&&!d.contains(o))o.open=false})},true);
