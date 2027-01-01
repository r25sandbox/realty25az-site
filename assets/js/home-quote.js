(function(){
  var stripSlot=document.querySelector('.home #r25-strip.hero-quote');if(!stripSlot)return;
  var font=document.createElement('link');font.rel='stylesheet';font.href='https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500&display=swap';document.head.appendChild(font);
  function el(tag,cls,text){
    var node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!=null) node.textContent=text;
    return node;
  }

  function renderStrip(quotes){
    if(!stripSlot||!quotes||!quotes.length) return;
    var section=el('section','r25-strip');
    section.setAttribute('aria-label','Client quotes');
    section.setAttribute('aria-live','polite');
    var flip=el('div','r25-flip');
    var quote=el('p','r25-quote');
    var quoteText=el('span');
    quote.appendChild(quoteText);
    var src=el('span','r25-src');
    flip.appendChild(quote);
    flip.appendChild(src);
    section.appendChild(flip);
    stripSlot.textContent='';
    stripSlot.appendChild(section);

    var idx=0;
    var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(){
      quoteText.textContent=quotes[idx].text||'';
      src.textContent=quotes[idx].source||'Realty 25 AZ Client';
      if(!reduce){
        flip.classList.remove('r25-fade');
        void flip.offsetWidth;
        flip.classList.add('r25-fade');
      }
    }
    function lockHeroQuoteHeight(){
      if(!stripSlot.classList.contains('hero-quote')) return;
      var current=quoteText.textContent;
      var max=0;
      quotes.forEach(function(item){
        quoteText.textContent=item.text||'';
        max=Math.max(max, flip.offsetHeight);
      });
      quoteText.textContent=current;
      flip.style.minHeight=max+'px';
    }
    show();
    lockHeroQuoteHeight();
    window.addEventListener('resize', lockHeroQuoteHeight);
    if(!reduce&&quotes.length>1){
      setInterval(function(){
        idx=(idx+1)%quotes.length;
        show();
      },4500);
    }
  }


  fetch('https://www.realty25az.com/assets/data/market-tape.json',{cache:'no-cache',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('quote unavailable');return r.json();}).then(function(d){renderStrip(d.quotes||[]);}).catch(function(){});
})();
