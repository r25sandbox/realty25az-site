(function(){
  var AUDIENCE_LABEL={investors:"Investors","re-agents":"Real Estate Agents"};
  var state={q:"",audience:"",group:"",area:""};
  var catalog={groups:[],items:[]};

  function $(id){return document.getElementById(id);}
  function norm(s){return String(s||"").toLowerCase();}
  function audienceText(list){
    return (list||[]).map(function(a){return AUDIENCE_LABEL[a]||a;}).join(" ");
  }
  function haystack(item){
    return [item.title,item.summary,audienceText(item.audiences),item.group,item.area,item.slug].join(" ");
  }
  function matches(item){
    if(state.audience && item.audiences.indexOf(state.audience)===-1) return false;
    if(state.group && item.groupSlug!==state.group) return false;
    if(state.area && item.areaSlug!==state.area) return false;
    if(state.q){
      var q=norm(state.q);
      if(norm(haystack(item)).indexOf(q)===-1) return false;
    }
    return true;
  }
  function readParams(){
    var p=new URLSearchParams(location.search);
    state.q=(p.get("q")||"").trim();
    var audience=(p.get("audience")||"").trim();
    state.audience=(audience==="investors"||audience==="re-agents")?audience:"";
    state.group=(p.get("group")||"").trim();
    state.area=(p.get("area")||"").trim();
  }
  function writeParams(){
    var p=new URLSearchParams();
    if(state.q) p.set("q",state.q);
    if(state.audience) p.set("audience",state.audience);
    if(state.group) p.set("group",state.group);
    if(state.area) p.set("area",state.area);
    var next=location.pathname+(p.toString()?"?"+p.toString():"")+location.hash;
    history.replaceState(null,"",next);
  }
  function setPressed(row, value, attr){
    row.querySelectorAll("button").forEach(function(btn){
      var on=(btn.getAttribute(attr)||"")===value;
      btn.setAttribute("aria-pressed", on?"true":"false");
      btn.classList.toggle("is-on", on);
    });
  }
  function areaName(){
    var hit=catalog.items.find(function(item){return item.areaSlug===state.area;});
    return hit?hit.area:state.area.replace(/-/g," ");
  }
  function renderChip(){
    var box=$("areaChip");
    box.replaceChildren();
    if(!state.area){box.hidden=true;return;}
    box.hidden=false;
    var chip=document.createElement("button");
    chip.type="button";
    chip.className="lib-chip";
    chip.id="areaChipBtn";
    chip.textContent="AREA: "+areaName().toUpperCase()+"  x  SHOW ALL";
    chip.setAttribute("aria-label","Show all library items");
    chip.addEventListener("click",function(){
      state.area="";
      writeParams();
      render();
    });
    box.append(chip);
  }
  function renderList(items){
    var list=$("libList");
    list.replaceChildren();
    if(!items.length){
      var empty=document.createElement("p");
      empty.className="lib-empty";
      empty.textContent="No matching guides. Clear search or filters to see the full list.";
      list.append(empty);
      return;
    }
    items.forEach(function(item){
      var row=document.createElement(item.comingSoon?"div":"a");
      row.className="lib-row"+(item.comingSoon?" is-soon":"");
      if(!item.comingSoon){
        row.href=item.href;
      }else{
        row.setAttribute("aria-disabled","true");
      }
      var meta=document.createElement("div");
      meta.className="lib-meta";
      item.audiences.forEach(function(a){
        var tag=document.createElement("span");
        tag.className="lib-tag";
        tag.textContent=AUDIENCE_LABEL[a]||a;
        meta.append(tag);
      });
      var group=document.createElement("span");
      group.className="lib-group";
      group.textContent=item.group+" / "+item.area;
      meta.append(group);
      if(item.comingSoon){
        var soon=document.createElement("span");
        soon.className="lib-soon";
        soon.textContent="COMING SOON";
        meta.append(soon);
      }
      var title=document.createElement("strong");
      title.className="lib-title";
      title.textContent=item.title;
      var summary=document.createElement("span");
      summary.className="lib-summary";
      summary.textContent=item.comingSoon?item.summary+" Coming soon.":item.summary;
      row.append(meta,title,summary);
      if(!item.comingSoon){
        var arrow=document.createElement("span");
        arrow.className="lib-arrow";
        arrow.setAttribute("aria-hidden","true");
        arrow.textContent="→";
        row.append(arrow);
      }
      list.append(row);
    });
  }
  function render(){
    var items=catalog.items.filter(matches);
    $("libCount").textContent="Showing "+items.length+" of "+catalog.items.length;
    $("libSearch").value=state.q;
    $("libClear").hidden=!state.q;
    setPressed($("audiencePills"), state.audience, "data-audience");
    setPressed($("groupPills"), state.group, "data-group");
    renderChip();
    renderList(items);
  }
  function bind(){
    $("libSearch").addEventListener("input",function(){
      state.q=this.value.trim();
      writeParams();
      render();
    });
    $("libClear").addEventListener("click",function(){
      state.q="";
      writeParams();
      render();
      $("libSearch").focus();
    });
    $("audiencePills").addEventListener("click",function(e){
      var btn=e.target.closest("button");
      if(!btn) return;
      state.audience=btn.getAttribute("data-audience")||"";
      writeParams();
      render();
    });
    $("groupPills").addEventListener("click",function(e){
      var btn=e.target.closest("button");
      if(!btn) return;
      state.group=btn.getAttribute("data-group")||"";
      writeParams();
      render();
    });
  }
  function fillGroupPills(){
    var row=$("groupPills");
    catalog.groups.forEach(function(g){
      var btn=document.createElement("button");
      btn.type="button";
      btn.className="lib-pill";
      btn.setAttribute("data-group",g.slug);
      btn.setAttribute("aria-pressed","false");
      btn.textContent=g.name;
      row.append(btn);
    });
  }
  readParams();
  fetch(new URL("../assets/data/library.json", location.href)).then(function(r){
    if(!r.ok) throw new Error("library catalog missing");
    return r.json();
  }).then(function(data){
    catalog=data;
    fillGroupPills();
    bind();
    render();
  }).catch(function(){
    $("libCount").textContent="The library list could not load. Open a guide from the links below.";
  });
})();
