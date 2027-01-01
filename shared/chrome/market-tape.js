(function(){
  var tapeSlot=document.querySelector('[data-r25-region="header"] #r25-tape');
  if(!tapeSlot) return;

  if(!document.getElementById('r25-banner-fonts')){
    var font=document.createElement('link');
    font.id='r25-banner-fonts';
    font.rel='stylesheet';
    font.href='https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&display=swap';
    document.head.appendChild(font);
  }

  var dataUrl='https://www.realty25az.com/assets/data/market-tape.json';
  var LEAN={
    L:{cls:'landlord',letter:'L',label:'Landlord leaning'},
    R:{cls:'renter',letter:'R',label:'Renter leaning'},
    B:{cls:'balanced',letter:'B',label:'Balanced'}
  };

  function el(tag,cls,text){
    var node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!=null) node.textContent=text;
    return node;
  }

  function renderTape(data){
    if(!tapeSlot) return;
    var rate=data.rate||{};
    var direction=rate.direction;
    var areas=data.areas||[];
    var leanWords=areas.map(function(area){
      var lean=LEAN[area.lean];
      return area.label+' '+lean.label.toLowerCase();
    }).join(', ');
    var link=el('a','r25-tape');
    link.href='https://www.linkedin.com/company/realty25az/posts/';
    link.target='_blank';
    link.rel='noopener';
    link.setAttribute('aria-label','Mortgage rate and rental mood, '+String(data.week_label||'').replace(/^Week of /i,'week of ')+'. '+leanWords+'. See the Rental Mood posts on LinkedIn');

    var rateWrap=el('span','r25-tape-rate');
    rateWrap.appendChild(el('span','r25-tape-rate-label','MND 30Y Fixed'));
    rateWrap.appendChild(el('span','r25-tape-rate-val',rate.value||''));
    var arrow=el('span','r25-tape-arrow '+direction);
    arrow.setAttribute('role','img');
    arrow.setAttribute('aria-label',(direction==='flat'?'Unchanged from ':direction==='down'?'Down from ':'Up from ')+rate.prior+' last week');
    arrow.textContent=direction==='flat'?'−':direction==='down'?'▼':'▲';
    rateWrap.appendChild(arrow);
    link.appendChild(rateWrap);

    var d1=el('span','r25-tape-div d1');
    d1.setAttribute('aria-hidden','true');
    link.appendChild(d1);

    var areaWrap=el('span','r25-tape-areas');
    areas.forEach(function(area,i){
      if(i){
        var sep=el('span','r25-tape-area-div');
        sep.setAttribute('aria-hidden','true');
        areaWrap.appendChild(sep);
      }
      var lean=LEAN[area.lean];
      var item=el('span','r25-tape-area'+(i===0?' r25-scottsdale':i===3?' r25-phoenix':''));
      var dot=el('span','r25-mood '+lean.cls);
      dot.setAttribute('aria-hidden','true');
      item.appendChild(dot);
      var name=el('span','r25-area-name');
      var full=(area.prefix||'')+(area.name||area.label);
      name.appendChild(el('span','r25-area-full',full));
      if(i===3) name.appendChild(el('span','r25-area-compact','N. Phx/TSMC'));
      if(i===0) name.appendChild(el('span','r25-area-compact','N. Scott.'));
      name.title=area.label;
      item.appendChild(name);
      var mark=el('em','r25-lean '+lean.cls,lean.letter);
      mark.setAttribute('role','img');
      mark.setAttribute('aria-label',lean.label);
      mark.title=lean.label;
      item.appendChild(mark);
      areaWrap.appendChild(item);
    });
    link.appendChild(areaWrap);

    var d2=el('span','r25-tape-div d2');
    d2.setAttribute('aria-hidden','true');
    link.appendChild(d2);
    link.appendChild(el('span','r25-tape-date',data.week_label||''));
    tapeSlot.textContent='';
    tapeSlot.appendChild(link);
    fitAreaRow(areaWrap);
    if(typeof ResizeObserver==='function') new ResizeObserver(function(){fitAreaRow(areaWrap);}).observe(areaWrap);
    if(document.fonts){document.fonts.ready.then(function(){fitAreaRow(areaWrap);});document.fonts.addEventListener('loadingdone',function(){fitAreaRow(areaWrap);});}
  }

  function fitAreaRow(row){
    row.removeAttribute('data-r25-compact');
    row.removeAttribute('data-r25-tight');
    // Avoid abbreviation on desktop. On mobile preserve four complete mood markers.
    if(!matchMedia('(max-width:900px)').matches) return;
    function exceeds(){return row.scrollWidth>row.clientWidth;}
    if(exceeds()) row.setAttribute('data-r25-compact','');
    if(exceeds()) row.setAttribute('data-r25-tight','');
  }

  function valid(d){
    if(!d||typeof d.week_of!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.week_of)||!Number.isFinite(Date.parse(d.week_of+'T00:00:00Z'))||new Date(d.week_of+'T00:00:00Z').toISOString().slice(0,10)!==d.week_of||typeof d.week_label!=='string'||!d.week_label.startsWith('Week of ')||!d.rate||!Array.isArray(d.areas)||d.areas.length!==4)return false;
    var r=d.rate;if(!/^\d+(?:\.\d+)?%$/.test(r.value)||!/^\d+(?:\.\d+)?%$/.test(r.prior)||typeof r.delta_pts!=='number')return false;
    var diff=parseFloat(r.value)-parseFloat(r.prior), expected=diff>0?'up':diff<0?'down':'flat', labels=['N. Scottsdale','Chandler','Gilbert','North Phoenix near TSMC'];
    return r.direction===expected&&Math.abs(Math.abs(diff)-r.delta_pts)<0.00001&&d.areas.every(function(a,i){return a&&a.label===labels[i]&&Object.prototype.hasOwnProperty.call(LEAN,a.lean);});
  }
  fetch(dataUrl,{cache:'no-cache',credentials:'omit'}).then(function(res){if(!res.ok)throw Error('Tape unavailable');return res.json();}).then(function(data){if(!valid(data))throw Error('Invalid tape');renderTape(data);}).catch(function(){var a=el('a','r25-tape','Market tape unavailable. View latest Rental Mood report.');a.href='https://www.linkedin.com/company/realty25az/posts/';tapeSlot.replaceChildren(a);});
})();
