/* Aura · 公共脚本 */
(function () {
  "use strict";

  /* ---------- 移动端菜单 ---------- */
  var topbarIn = document.getElementById("topbarIn");
  var menuBtn = document.getElementById("menuBtn");
  if (menuBtn && topbarIn) {
    menuBtn.addEventListener("click", function () {
      topbarIn.classList.toggle("open");
    });
  }

  /* ---------- 时钟 ---------- */
  var clock = document.getElementById("clock");
  if (clock) {
    var pad = function (n) { return n < 10 ? "0" + n : "" + n; };
    var tick = function () {
      var d = new Date();
      clock.textContent = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- 顶栏搜索：提交后进入文章页 ---------- */
  var q = document.getElementById("q");
  if (q) {
    q.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        var v = q.value.trim();
        window.location.href = "latest.html" + (v ? "?q=" + encodeURIComponent(v) : "");
      }
    });
  }

  /* ---------- 主题切换（深色 / 浅色） ---------- */
  var themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    var rootEl = document.documentElement;

    var applyTheme = function (theme) {
      if (theme === "light") rootEl.setAttribute("data-theme", "light");
      else rootEl.removeAttribute("data-theme");
      try { localStorage.setItem("gb_theme", theme); } catch (err) {}
    };

    themeBtn.addEventListener("click", function () {
      var isLight = rootEl.getAttribute("data-theme") === "light";
      applyTheme(isLight ? "dark" : "light");
    });
  }

  /* ---------- 文章列表筛选（文章页） ---------- */
  var list = document.getElementById("threadList");
  if (!list) return;

  var threads = Array.prototype.slice.call(list.querySelectorAll(".thread"));
  var tabs = document.querySelectorAll("#tabs button");
  var empty = document.getElementById("empty");
  var tagBtns = document.querySelectorAll("#tagcloud button");
  var inlineQ = document.getElementById("inlineQ");
  var state = { tab: "all", text: "", tag: "" };

  function applyFilter() {
    var shown = 0;
    threads.forEach(function (t) {
      var tab = t.getAttribute("data-tab") || "all";
      var tabOk = state.tab === "all" || tab === state.tab;
      var text = t.textContent.toLowerCase();
      var textOk = !state.text || text.indexOf(state.text) !== -1;
      var tagOk = !state.tag || text.indexOf(state.tag.toLowerCase()) !== -1;
      var ok = tabOk && textOk && tagOk;
      t.classList.toggle("hide", !ok);
      if (ok) shown++;
    });
    if (empty) empty.classList.toggle("is-hidden", shown > 0);
  }

  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      tabs.forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      state.tab = b.getAttribute("data-tab");
      applyFilter();
    });
  });

  tagBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var tag = b.getAttribute("data-tag");
      if (state.tag === tag) {
        state.tag = "";
        b.classList.remove("on");
      } else {
        state.tag = tag;
        tagBtns.forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      }
      applyFilter();
    });
  });

  /* 页面内搜索框 */
  if (inlineQ) {
    inlineQ.addEventListener("input", function () {
      state.text = inlineQ.value.trim().toLowerCase();
      applyFilter();
    });
  }

  /* 支持 latest.html?q=xxx */
  var fromUrl = new URLSearchParams(window.location.search).get("q");
  if (fromUrl) {
    state.text = fromUrl.toLowerCase();
    if (inlineQ) inlineQ.value = fromUrl;
  }

  applyFilter();
})();
