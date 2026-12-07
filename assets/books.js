/* Aura · 书籍页：自动读取 books/ 目录下的 .txt */
(function () {
  "use strict";

  var REPO = "natural-666/aura";
  var DIR = "books";
  var API = "https://api.github.com/repos/" + REPO + "/contents/" + DIR;

  var grid = document.getElementById("bookShelf");
  var emptyBox = document.getElementById("bookEmpty");
  var countEl = document.getElementById("bookCount");
  if (!grid) return;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtSize(bytes) {
    if (!bytes) return "0 B";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1024 / 1024).toFixed(1) + " MB";
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var p = function (n) { return n < 10 ? "0" + n : "" + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function showEmpty(on) {
    if (emptyBox) emptyBox.style.display = on ? "" : "none";
    grid.style.display = on ? "none" : "";
  }

  function render(list) {
    if (!list.length) {
      showEmpty(true);
      if (countEl) countEl.textContent = "0";
      return;
    }
    showEmpty(false);
    if (countEl) countEl.textContent = String(list.length);

    grid.innerHTML = list
      .map(function (f) {
        var name = f.name.replace(/\.txt$/i, "");
        return (
          '<article class="pcard">' +
            '<div class="pcard-top">' +
              '<div class="fico" style="width:40px;height:40px;border-radius:11px;display:grid;place-items:center;font-size:18px;background:rgba(53,230,208,.08);border:1px solid rgba(53,230,208,.16);flex:none">📖</div>' +
              '<div style="flex:1;min-width:0">' +
                "<h3>" + esc(name) + "</h3>" +
                '<div class="slug">' + esc(f.name) + "</div>" +
              "</div>" +
              '<span class="badge ok">txt</span>' +
            "</div>" +
            '<div class="pcard-meta">' +
              "<span>大小 <b>" + fmtSize(f.size) + "</b></span>" +
              "<span>更新 <b>" + fmtDate(f.updated_at) + "</b></span>" +
            "</div>" +
            '<div class="join-row">' +
              '<a class="btn sm" href="' + esc(f.download_url || f.html_url) + '" target="_blank" rel="noopener">阅读 →</a>' +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function load() {
    var cached = null;
    try {
      cached = sessionStorage.getItem("gb_books");
    } catch (e) {}

    if (cached) {
      try {
        var d = JSON.parse(cached);
        if (d && d.t && Date.now() - d.t < 5 * 60 * 1000 && d.list) {
          render(d.list);
          return;
        }
      } catch (e) {}
    }

    fetch(API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (list) {
        var files = (list || [])
          .filter(function (f) {
            return f.type === "file" && /\.txt$/i.test(f.name);
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name, "zh-Hans-CN");
          })
          .map(function (f) {
            return {
              name: f.name,
              size: f.size,
              updated_at: f.updated_at || "",
              download_url: f.download_url,
              html_url: f.html_url
            };
          });
        try {
          sessionStorage.setItem("gb_books", JSON.stringify({ t: Date.now(), list: files }));
        } catch (e) {}
        render(files);
      })
      .catch(function () {
        render([]);
      });
  }

  load();
})();
