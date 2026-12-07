(function(){
  var map={
    faq:'faq/',
    pricing:'pricing/',
    reviews:'reviews/',
    calc:'resources/cash-flow-calculator/',
    equitycalc:'resources/equity-calculator/',
    comps:'resources/rental-comp/',
    agents:'agents/',
    about:'about/'
  };
  var h=(location.hash||'').replace(/^#/,'').toLowerCase();
  if(!h) return;
  if(h==='home'){
    history.replaceState(null,'',location.pathname + location.search);
    return;
  }
  if(!(h in map)) return;
  var base = location.href.replace(/[#?].*$/,'').replace(/index\.html$/i,'');
  if(!/\/$/.test(base)) base += '/';
  location.replace(base + map[h]);
})();
