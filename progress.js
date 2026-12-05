/* 四个会场的到访进度：每个进去看过一次，中间的生日蛋糕就点亮。
   只记在本机 localStorage，不联网、不上传。 */
(function(){
  var KEY = "birthday.explore.v1";
  var AREAS = [
    { id: "wish",   name: "许愿池" },
    { id: "letter", name: "写给你的信" },
    { id: "game",   name: "星星小游戏" },
    { id: "post",   name: "星空邮局" }
  ];
  function read(){
    try {
      var raw = localStorage.getItem(KEY);
      var v = raw ? JSON.parse(raw) : null;
      return (v && typeof v === "object") ? v : {};
    } catch (e) { return {}; }
  }
  function write(v){ try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function mark(id){ var v = read(); if (v[id]) return; v[id] = 1; write(v); }
  function done(id){ return !!read()[id]; }
  function missing(){ var v = read(); return AREAS.filter(function(a){ return !v[a.id]; }); }
  function all(){ return missing().length === 0; }
  function markVisit(){
    var page = window.location.pathname.split("/").pop();
    AREAS.forEach(function(area){ if (page === area.id + ".html") mark(area.id); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", markVisit, { once: true });
  else markVisit();
  window.BirthdayProgress = {
    key: KEY, areas: AREAS,
    mark: mark, done: done, missing: missing, all: all
  };
})();
