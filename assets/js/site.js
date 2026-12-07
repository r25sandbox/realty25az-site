(function(){
  var burger=document.getElementById('burger');
  var nav=document.getElementById('nav');
  var drop=document.querySelector('.nav-drop');
  var dropBtn=drop&&drop.querySelector('.nav-drop-btn');

  function closeDrop(){
    if(!drop||!dropBtn) return;
    drop.classList.remove('is-open');
    dropBtn.setAttribute('aria-expanded','false');
  }
  function closeNav(){
    if(!nav||!burger) return;
    nav.classList.remove('open');
    burger.setAttribute('aria-expanded','false');
    burger.setAttribute('aria-label','Open menu');
  }

  if(burger&&nav){
    burger.addEventListener('click',function(){
      var open=nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open?'true':'false');
      burger.setAttribute('aria-label', open?'Close menu':'Open menu');
      if(!open) closeDrop();
    });
    nav.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click',function(){
        closeNav();
        closeDrop();
      });
    });
  }

  if(drop&&dropBtn){
    dropBtn.addEventListener('click',function(e){
      e.stopPropagation();
      var open=drop.classList.toggle('is-open');
      dropBtn.setAttribute('aria-expanded', open?'true':'false');
    });
    document.addEventListener('click',function(e){
      if(!drop.contains(e.target)) closeDrop();
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'){
        var was=drop.classList.contains('is-open');
        closeDrop();
        if(was) dropBtn.focus();
      }
    });
  }

  document.querySelectorAll('.guide-share-btn').forEach(function(btn){
    var box=btn.closest('.guide-share');
    var status=box&&box.querySelector('.guide-share-status');
    var canon=document.querySelector('link[rel="canonical"]');
    var url=canon&&canon.href?canon.href:location.href.split('#')[0];
    var heading=document.querySelector('h1');
    var title=heading?heading.textContent.trim():document.title;
    var desc=document.querySelector('meta[name="description"]');
    var text=desc&&desc.content?desc.content:'';
    function showCopied(){
      if(!status) return;
      status.textContent='Link copied';
    }
    function legacyCopy(){
      return new Promise(function(resolve,reject){
        var field=document.createElement('textarea');
        field.value=url;
        field.setAttribute('readonly','');
        field.style.position='fixed';
        field.style.left='-9999px';
        document.body.appendChild(field);
        field.select();
        var ok=false;
        try{ok=document.execCommand('copy');}catch(err){ok=false;}
        field.remove();
        if(ok) resolve(); else reject();
      });
    }
    function copyLink(){
      var write=navigator.clipboard&&navigator.clipboard.writeText
        ?navigator.clipboard.writeText(url).catch(legacyCopy)
        :legacyCopy();
      write.then(showCopied).catch(function(){});
    }
    btn.addEventListener('click',function(){
      if(navigator.share){
        navigator.share({title:title,text:text,url:url}).catch(function(err){
          if(err&&err.name==='AbortError') return;
          copyLink();
        });
        return;
      }
      copyLink();
    });
  });

  // iOS Safari shows a Markdown link inline and ignores the download name.
  // The link still has download set, so it saves without this script elsewhere.
  var ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&window.fetch){
    document.querySelectorAll('a.md-download').forEach(function(a){
      a.addEventListener('click',function(e){
        var name=a.getAttribute('download');
        if(!name) return;
        e.preventDefault();
        fetch(a.href).then(function(r){return r.blob();}).then(function(blob){
          var file=new Blob([blob],{type:'application/octet-stream'});
          var url=URL.createObjectURL(file);
          var tmp=document.createElement('a');
          tmp.href=url;
          tmp.download=name;
          document.body.appendChild(tmp);
          tmp.click();
          tmp.remove();
          setTimeout(function(){URL.revokeObjectURL(url);},1500);
        }).catch(function(){
          window.location.href=a.href;
        });
      });
    });
  }
})();
