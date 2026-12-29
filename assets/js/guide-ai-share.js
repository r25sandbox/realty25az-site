(function(){
  var path=location.pathname.replace(/\/index\.html$/,'/');
  var match=path.match(/\/library\/([^/]+)\/?$/);
  if(!match) return;
  var slug=match[1];
  var mdName=slug+'.md';
  var txtName=slug+'.txt';
  var mdUrl=new URL('../'+mdName, location.href).href;

  var mdFile=null;
  var txtFile=null;
  var mdText='';
  var ready=false;
  var pending=false;
  var preferTxt=false;
  var fetchCount=0;

  var box=null;
  var actions=null;
  var openBtn=null;
  var copyBtn=null;
  var downloadLink=null;
  var statusEl=null;

  function $(sel, root){return (root||document).querySelector(sel);}

  function setStatus(msg){
    if(!statusEl) return;
    statusEl.textContent=msg||'';
  }

  function canShareFile(file){
    if(!file||typeof navigator.share!=='function'||typeof navigator.canShare!=='function') return false;
    try{return !!navigator.canShare({files:[file]});}
    catch(err){return false;}
  }

  function ensureUi(){
    box=$('.guide-share');
    if(!box){
      var host=$('main h1');
      if(!host||!host.parentNode) return false;
      box=document.createElement('div');
      box.className='guide-share';
      host.parentNode.insertBefore(box, host.nextSibling);
    }
    actions=$('.guide-actions', box);
    if(!actions){
      actions=document.createElement('div');
      actions.className='guide-actions';
      box.insertBefore(actions, box.firstChild);
    }
    statusEl=$('.guide-ai-status', box);
    if(!statusEl){
      statusEl=document.createElement('p');
      statusEl.className='guide-ai-status';
      statusEl.setAttribute('role','status');
      statusEl.setAttribute('aria-live','polite');
      var shareStatus=$('.guide-share-status', box);
      if(shareStatus&&shareStatus.parentNode===box) box.insertBefore(statusEl, shareStatus.nextSibling);
      else box.appendChild(statusEl);
    }
    return true;
  }

  function makeOpenBtn(){
    var btn=document.createElement('button');
    btn.type='button';
    btn.className='btn guide-ai-btn';
    btn.textContent='Open in your AI';
    btn.disabled=true;
    btn.setAttribute('aria-disabled','true');
    return btn;
  }

  function makeCopyBtn(){
    var btn=document.createElement('button');
    btn.type='button';
    btn.className='btn ghost guide-ai-copy';
    btn.textContent='Copy guide text';
    return btn;
  }

  function makeDownloadLink(){
    var a=document.createElement('a');
    a.className='md-download';
    a.href='../'+mdName;
    a.setAttribute('download', mdName);
    a.textContent='Download .md';
    return a;
  }

  function hasDownloadMd(){
    return Array.prototype.some.call(document.querySelectorAll('a'), function(a){
      return (a.textContent||'').trim()==='Download .md';
    });
  }

  function hideOpen(){
    if(openBtn){
      openBtn.hidden=true;
      openBtn.disabled=true;
      openBtn.setAttribute('aria-disabled','true');
    }
    if(box) box.classList.remove('has-ai-primary');
  }

  function showOpen(){
    if(!openBtn){
      openBtn=makeOpenBtn();
      openBtn.addEventListener('click', onOpenClick);
      actions.insertBefore(openBtn, actions.firstChild);
    }
    openBtn.hidden=false;
    openBtn.disabled=false;
    openBtn.removeAttribute('aria-disabled');
    if(box) box.classList.add('has-ai-primary');
  }

  function showFallback(){
    hideOpen();
    if(!hasDownloadMd()){
      if(!downloadLink){
        downloadLink=makeDownloadLink();
        actions.appendChild(downloadLink);
      }
      downloadLink.hidden=false;
    }
    if(!copyBtn){
      copyBtn=makeCopyBtn();
      copyBtn.addEventListener('click', onCopyClick);
      actions.appendChild(copyBtn);
    }
    copyBtn.hidden=false;
  }

  function hideFallbackCopy(){
    if(copyBtn) copyBtn.hidden=true;
  }

  function legacyCopy(text){
    return new Promise(function(resolve, reject){
      var field=document.createElement('textarea');
      field.value=text;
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

  function copyGuideText(){
    if(navigator.clipboard&&navigator.clipboard.writeText){
      return navigator.clipboard.writeText(mdText).catch(function(){
        return legacyCopy(mdText);
      });
    }
    return legacyCopy(mdText);
  }

  function onCopyClick(){
    if(!ready||!mdText){
      setStatus('Could not copy the guide text. Use Download .md.');
      return;
    }
    copyGuideText().then(function(){
      setStatus('Guide text copied');
    }).catch(function(){
      setStatus('Could not copy the guide text. Use Download .md.');
    });
  }

  function shareFile(file){
    pending=true;
    if(openBtn){
      openBtn.disabled=true;
      openBtn.setAttribute('aria-disabled','true');
    }
    var result;
    try{
      result=navigator.share({files:[file]});
    }catch(err){
      pending=false;
      if(openBtn){
        openBtn.disabled=false;
        openBtn.removeAttribute('aria-disabled');
      }
      return Promise.reject(err);
    }
    return Promise.resolve(result).then(function(){
      pending=false;
      if(openBtn&&!openBtn.hidden){
        openBtn.disabled=false;
        openBtn.removeAttribute('aria-disabled');
      }
    }, function(err){
      pending=false;
      if(openBtn&&!openBtn.hidden){
        openBtn.disabled=false;
        openBtn.removeAttribute('aria-disabled');
      }
      throw err;
    });
  }

  function onOpenClick(){
    if(!ready||pending||!mdFile||!txtFile) return;
    setStatus('');

    var file=preferTxt?txtFile:mdFile;
    if(!canShareFile(file)){
      if(!preferTxt&&canShareFile(txtFile)){
        file=txtFile;
        preferTxt=true;
      }else{
        showFallback();
        return;
      }
    }

    shareFile(file).then(function(){
      preferTxt=false;
    }).catch(function(err){
      if(err&&err.name==='AbortError') return;
      if(file===mdFile){
        preferTxt=true;
        setStatus('Tap Open in your AI again to send a plain text copy.');
        return;
      }
      showFallback();
      setStatus('File sharing did not work. Download the Markdown file or copy the guide text.');
    });
  }

  function buildFiles(buffer){
    mdFile=new File([buffer], mdName, {type:'text/markdown'});
    txtFile=new File([buffer], txtName, {type:'text/plain'});
    mdText=new TextDecoder('utf-8').decode(buffer);
  }

  function afterPreload(){
    ready=true;
    if(canShareFile(mdFile)||canShareFile(txtFile)){
      hideFallbackCopy();
      showOpen();
      return;
    }
    showFallback();
  }

  function preloadFailed(){
    ready=false;
    mdFile=null;
    txtFile=null;
    mdText='';
    hideOpen();
    hideFallbackCopy();
    if(openBtn&&openBtn.parentNode) openBtn.parentNode.removeChild(openBtn);
    openBtn=null;
    if(!hasDownloadMd()){
      if(!downloadLink){
        downloadLink=makeDownloadLink();
        actions.appendChild(downloadLink);
      }
      downloadLink.hidden=false;
    }
  }

  if(!ensureUi()) return;

  fetchCount+=1;
  fetch(mdUrl).then(function(res){
    if(!res.ok) throw new Error('guide markdown missing');
    return res.arrayBuffer();
  }).then(function(buffer){
    buildFiles(buffer);
    afterPreload();
  }).catch(function(){
    preloadFailed();
  });

  window.__r25GuideAiShare={
    slug:slug,
    mdName:mdName,
    getFetchCount:function(){return fetchCount;},
    isReady:function(){return ready;},
    isPending:function(){return pending;}
  };
})();
