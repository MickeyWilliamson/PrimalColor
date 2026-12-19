// Keep private labels separate from the simulation profile, logs and shared results.
const key='pc.workshop.saved.v1';
function read(){
  const items=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(items))throw Error('Invalid presets');
  return items;
}
export function mountPresets(root,snapshot,restore){
  root.innerHTML=`
    <summary>My presets</summary>
    <p>Saved in this browser. Load to edit, then Apply to tests.</p>
    <div class="shelf-line"><input type="text" maxlength="32" autocomplete="off" placeholder="Preset name" aria-label="Preset name"><button type="button">Save preset</button></div>
    <p role="status"></p><div class="saved-rows"></div>`;
  const input=root.querySelector('input'),save=root.querySelector('button'),note=root.querySelector('[role=status]');
  const rows=root.querySelector('.saved-rows');
  function action(fn){
    try {fn(read());}
    catch {note.textContent='Cannot access presets. Check browser storage.';}
  }
  function write(items,msg){
    localStorage.setItem(key,JSON.stringify(items));
    draw(items);
    note.textContent=msg;
  }
  function draw(items){
    rows.replaceChildren();
    for(const {label,profile} of items){
      const row=document.createElement('div');
      row.className='shelf-line';
      const load=document.createElement('button'),remove=document.createElement('button');
      load.type=remove.type='button';
      load.textContent='Load '+label;
      load.onclick=()=>{
        restore(structuredClone(profile));
        input.value=label;
        note.textContent='Loaded '+label+' for editing.';
      };
      remove.textContent='Delete';
      remove.setAttribute('aria-label','Delete '+label);
      remove.onclick=()=>action(current=>{
        if(!confirm('Delete saved preset “'+label+'”?'))return;
        write(current.filter(item=>item.label!==label),'Deleted '+label+'.');
        if(input.value===label)input.value='';
      });
      row.append(load,remove);
      rows.append(row);
    }
  }
  save.onclick=()=>action(items=>{
    const label=input.value.trim();
    if(!label){note.textContent='Enter a name first.';input.focus();return;}
    const profile=snapshot();
    if(!profile){note.textContent='Correct the highlighted Workshop values before saving.';return;}
    const i=items.findIndex(item=>item.label.toLowerCase()===label.toLowerCase());
    if(i>=0&&!confirm('Replace saved preset “'+items[i].label+'”?'))return;
    items[i<0?items.length:i]={label,profile};
    write(items,'Saved '+label+'.');
  });
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save.click();}};
  action(draw);
}
