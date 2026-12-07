/* Aura · 在线工具箱 */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /* ================= 宫格 ⇄ 单工具视图 ================= */
  var cards = $$(".tool-card");
  var panels = $$(".tool-panel");
  var homeEl = $("toolHome");
  var viewEl = $("toolView");
  var emptyEl = $("toolEmpty");
  var nameEl = $("toolName");
  var descEl = $("toolDesc");
  var catBtns = $$("#toolCats button");
  var searchEl = $("toolSearch");

  var filterState = { cat: "all", text: "" };

  function applyFilter() {
    var shown = 0;
    cards.forEach(function (c) {
      var catOk = filterState.cat === "all" || c.getAttribute("data-cat") === filterState.cat;
      var hay = (c.getAttribute("data-name") + " " + c.getAttribute("data-desc") + " " +
        c.getAttribute("data-tool")).toLowerCase();
      var textOk = !filterState.text || hay.indexOf(filterState.text) !== -1;
      var ok = catOk && textOk;
      c.classList.toggle("hide", !ok);
      if (ok) shown++;
    });
    if (emptyEl) emptyEl.classList.toggle("show", shown === 0);
  }

  function showHome(push) {
    if (homeEl) homeEl.hidden = false;
    if (viewEl) viewEl.hidden = true;
    if (push !== false) {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }

  function openTool(key, push) {
    var card = document.querySelector('.tool-card[data-tool="' + key + '"]');
    if (!card) { showHome(false); return false; }
    homeEl.hidden = true;
    viewEl.hidden = false;
    panels.forEach(function (p) {
      p.classList.toggle("on", p.id === "tp-" + key);
    });
    nameEl.textContent = card.getAttribute("data-name");
    descEl.textContent = card.getAttribute("data-desc");
    if (push !== false) {
      try { history.replaceState(null, "", "#" + key); } catch (e) {}
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return true;
  }

  cards.forEach(function (c) {
    c.addEventListener("click", function () {
      openTool(c.getAttribute("data-tool"));
    });
  });

  $("toolBack").addEventListener("click", function () { showHome(); });

  catBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      catBtns.forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      filterState.cat = b.getAttribute("data-cat");
      applyFilter();
    });
  });

  if (searchEl) {
    searchEl.addEventListener("input", function () {
      filterState.text = searchEl.value.trim().toLowerCase();
      applyFilter();
    });
  }

  var initKey = (location.hash || "").replace("#", "");
  if (initKey) {
    if (!openTool(initKey, false)) showHome(false);
  }

  /* ================= 复制 ================= */
  $$("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var el = $(btn.getAttribute("data-copy"));
      if (!el) return;
      var text = el.textContent || "";
      var label = btn.textContent;
      var ok = function () {
        btn.textContent = "已复制";
        setTimeout(function () { btn.textContent = label; }, 1200);
      };
      var fallback = function () {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); ok(); } catch (e) {}
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok, fallback);
      } else {
        fallback();
      }
    });
  });

  /* ================= 1. JSON ================= */
  var jsonIn = $("json-in");
  var jsonOut = $("json-out");
  var jsonIndent = "2";

  $$("#json-indent button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$("#json-indent button").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      jsonIndent = b.getAttribute("data-indent");
    });
  });

  function jsonDo(minify) {
    var raw = jsonIn.value.trim();
    if (!raw) {
      jsonOut.className = "out";
      jsonOut.textContent = "请先粘贴 JSON 内容。";
      return;
    }
    try {
      var obj = JSON.parse(raw);
      var indent = jsonIndent === "tab" ? "\t" : parseInt(jsonIndent, 10);
      jsonOut.className = "out ok";
      jsonOut.textContent = minify ? JSON.stringify(obj) : JSON.stringify(obj, null, indent);
    } catch (err) {
      jsonOut.className = "out err";
      jsonOut.textContent = "解析失败：" + err.message;
    }
  }

  $("json-format").addEventListener("click", function () { jsonDo(false); });
  $("json-minify").addEventListener("click", function () { jsonDo(true); });
  $("json-clear").addEventListener("click", function () {
    jsonIn.value = "";
    jsonOut.className = "out";
    jsonOut.textContent = "结果会显示在这里";
    jsonIn.focus();
  });

  /* ================= 2. Base64 ================= */
  var b64In = $("b64-in");
  var b64Out = $("b64-out");

  function utf8ToB64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function b64ToUtf8(str) {
    var clean = str.replace(/\s+/g, "");
    var bin = atob(clean);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  $("b64-enc").addEventListener("click", function () {
    try {
      b64Out.className = "out ok";
      b64Out.textContent = utf8ToB64(b64In.value);
    } catch (err) {
      b64Out.className = "out err";
      b64Out.textContent = "编码失败：" + err.message;
    }
  });

  $("b64-dec").addEventListener("click", function () {
    try {
      b64Out.className = "out ok";
      b64Out.textContent = b64ToUtf8(b64In.value);
    } catch (err) {
      b64Out.className = "out err";
      b64Out.textContent = "不是合法的 Base64：" + err.message;
    }
  });

  $("b64-clear").addEventListener("click", function () {
    b64In.value = "";
    b64Out.className = "out";
    b64Out.textContent = "结果会显示在这里";
  });

  /* ================= 3. URL ================= */
  var urlIn = $("url-in");
  var urlOut = $("url-out");

  $("url-enc").addEventListener("click", function () {
    urlOut.className = "out ok";
    urlOut.textContent = encodeURIComponent(urlIn.value);
  });
  $("url-dec").addEventListener("click", function () {
    try {
      urlOut.className = "out ok";
      urlOut.textContent = decodeURIComponent(urlIn.value);
    } catch (err) {
      urlOut.className = "out err";
      urlOut.textContent = "解码失败：" + err.message;
    }
  });
  $("url-enc-all").addEventListener("click", function () {
    urlOut.className = "out ok";
    urlOut.textContent = encodeURI(urlIn.value);
  });

  /* ================= 4. 哈希 ================= */
  var hashIn = $("hash-in");

  function toHex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) {
      return ("0" + b.toString(16)).slice(-2);
    }).join("");
  }

  function digest(algo) {
    return crypto.subtle.digest(algo, new TextEncoder().encode(hashIn.value));
  }

  $("hash-run").addEventListener("click", function () {
    if (!window.crypto || !crypto.subtle) {
      $("hash-sha1").textContent = "当前环境不支持 Web Crypto（请用 localhost 或 https 打开）";
      $("hash-sha256").textContent = "-";
      $("hash-sha512").textContent = "-";
      return;
    }
    [["SHA-1", "hash-sha1"], ["SHA-256", "hash-sha256"], ["SHA-512", "hash-sha512"]].forEach(function (pair) {
      digest(pair[0]).then(function (buf) {
        $(pair[1]).textContent = toHex(buf);
      }, function (err) {
        $(pair[1]).textContent = "计算失败：" + err.message;
      });
    });
  });

  $("hash-clear").addEventListener("click", function () {
    hashIn.value = "";
    $("hash-sha1").textContent = "-";
    $("hash-sha256").textContent = "-";
    $("hash-sha512").textContent = "-";
  });

  /* ================= 5. JWT ================= */
  var jwtIn = $("jwt-in");
  var jwtOut = $("jwt-out");

  function b64urlToText(s) {
    var str = s.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    var bin = atob(str);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function fmtLocal(ts) {
    var d = new Date(ts * 1000);
    var p = function (n) { return n < 10 ? "0" + n : "" + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " +
      p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  $("jwt-run").addEventListener("click", function () {
    var raw = jwtIn.value.trim();
    if (!raw) {
      jwtOut.className = "out";
      jwtOut.textContent = "请先粘贴 JWT。";
      return;
    }
    var parts = raw.split(".");
    if (parts.length < 2) {
      jwtOut.className = "out err";
      jwtOut.textContent = "不是合法的 JWT：至少应有 header.payload 两段。";
      return;
    }
    try {
      var header = JSON.parse(b64urlToText(parts[0]));
      var payload = JSON.parse(b64urlToText(parts[1]));
      var lines = [];
      lines.push("Header:");
      lines.push(JSON.stringify(header, null, 2));
      lines.push("");
      lines.push("Payload:");
      lines.push(JSON.stringify(payload, null, 2));
      lines.push("");
      if (payload.iat) lines.push("签发时间：" + fmtLocal(payload.iat));
      if (payload.exp) {
        var expired = Date.now() > payload.exp * 1000;
        lines.push("过期时间：" + fmtLocal(payload.exp) + (expired ? "（已过期）" : "（未过期）"));
      }
      lines.push("签名：" + (parts[2] ? parts[2].slice(0, 32) + "…（未校验）" : "无"));
      jwtOut.className = "out ok";
      jwtOut.textContent = lines.join("\n");
    } catch (err) {
      jwtOut.className = "out err";
      jwtOut.textContent = "解析失败：" + err.message;
    }
  });

  $("jwt-clear").addEventListener("click", function () {
    jwtIn.value = "";
    jwtOut.className = "out";
    jwtOut.textContent = "Header 与 Payload 会显示在这里";
  });

  /* ================= 6. 时间戳 ================= */
  var tsIn = $("ts-in");

  function setTs(ts) {
    if (isNaN(ts)) {
      ["ts-sec", "ts-ms", "ts-local", "ts-utc", "ts-iso", "ts-rel"].forEach(function (id) {
        $(id).textContent = "-";
      });
      return;
    }
    var d = new Date(ts);
    var diff = Math.round((Date.now() - ts) / 1000);
    var abs = Math.abs(diff);
    var rel;
    if (abs < 60) rel = diff >= 0 ? abs + " 秒前" : abs + " 秒后";
    else if (abs < 3600) rel = Math.floor(abs / 60) + " 分钟" + (diff >= 0 ? "前" : "后");
    else if (abs < 86400) rel = Math.floor(abs / 3600) + " 小时" + (diff >= 0 ? "前" : "后");
    else rel = Math.floor(abs / 86400) + " 天" + (diff >= 0 ? "前" : "后");

    $("ts-sec").textContent = Math.floor(ts / 1000);
    $("ts-ms").textContent = ts;
    $("ts-local").textContent = fmtLocal(ts / 1000) + " (UTC" + (d.getTimezoneOffset() <= 0 ? "+" : "-") +
      Math.abs(d.getTimezoneOffset() / 60) + ")";
    $("ts-utc").textContent = d.toUTCString();
    $("ts-iso").textContent = d.toISOString();
    $("ts-rel").textContent = rel;
  }

  function tsRun() {
    var raw = tsIn.value.trim();
    if (!raw) return;
    if (/^\d+$/.test(raw)) {
      var n = Number(raw);
      setTs(raw.length >= 13 ? n : n * 1000);
      return;
    }
    var d = new Date(raw);
    if (isNaN(d.getTime())) d = new Date(raw.replace(" ", "T"));
    setTs(d.getTime());
  }

  $("ts-run").addEventListener("click", tsRun);
  $("ts-now").addEventListener("click", function () {
    var now = Date.now();
    tsIn.value = String(Math.floor(now / 1000));
    setTs(now);
  });
  tsIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter") tsRun();
  });
  setTs(Date.now());

  /* ================= 7. 进制 ================= */
  var baseIn = $("base-in");
  var curBase = 10;

  $$("#base-from button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$("#base-from button").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      curBase = parseInt(b.getAttribute("data-base"), 10);
      baseRun();
    });
  });

  function parseBig(str, base) {
    var s = str.trim().toLowerCase().replace(/[\s_,]/g, "");
    if (base === 16) s = s.replace(/^0x/, "");
    if (base === 2) s = s.replace(/^0b/, "");
    if (base === 8) s = s.replace(/^0o/, "");
    if (!s) throw new Error("输入为空");
    var digits = "0123456789abcdef";
    var b = BigInt(base);
    var n = BigInt(0);
    for (var i = 0; i < s.length; i++) {
      var d = digits.indexOf(s[i]);
      if (d < 0 || d >= base) throw new Error("非法字符：" + s[i]);
      n = n * b + BigInt(d);
    }
    return n;
  }

  function baseRun() {
    try {
      var n = parseBig(baseIn.value, curBase);
      $("base-o2").textContent = n.toString(2);
      $("base-o8").textContent = n.toString(8);
      $("base-o10").textContent = n.toString(10);
      $("base-o16").textContent = n.toString(16).toUpperCase();
    } catch (err) {
      $("base-o2").textContent = "错误";
      $("base-o8").textContent = err.message;
      $("base-o10").textContent = "-";
      $("base-o16").textContent = "-";
    }
  }

  $("base-run").addEventListener("click", baseRun);
  baseIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter") baseRun();
  });
  baseRun();

  /* ================= 8. 颜色 ================= */
  var colorIn = $("color-in");

  function hex2(n) { return ("0" + Math.round(n).toString(16)).slice(-2); }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function colorRun() {
    var v = colorIn.value.trim().toLowerCase();
    var r, g, b, m;
    if ((m = v.match(/^#?([0-9a-f]{3})$/))) {
      r = parseInt(m[1][0] + m[1][0], 16);
      g = parseInt(m[1][1] + m[1][1], 16);
      b = parseInt(m[1][2] + m[1][2], 16);
    } else if ((m = v.match(/^#?([0-9a-f]{6})$/))) {
      r = parseInt(m[1].slice(0, 2), 16);
      g = parseInt(m[1].slice(2, 4), 16);
      b = parseInt(m[1].slice(4, 6), 16);
    } else if ((m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/))) {
      r = +m[1]; g = +m[2]; b = +m[3];
    } else {
      $("color-hex").textContent = "无法识别的颜色格式";
      $("color-rgb").textContent = "-";
      $("color-hsl").textContent = "-";
      $("color-lum").textContent = "-";
      return;
    }
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    var hsl = rgbToHsl(r, g, b);
    var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    var hex = "#" + hex2(r) + hex2(g) + hex2(b);

    $("color-prev").style.background = hex;
    $("color-hex").textContent = hex.toUpperCase();
    $("color-rgb").textContent = "rgb(" + r + ", " + g + ", " + b + ")";
    $("color-hsl").textContent = "hsl(" + hsl[0] + ", " + hsl[1] + "%, " + hsl[2] + "%)";
    $("color-lum").textContent = lum.toFixed(3) + (lum > 0.55 ? "（偏亮）" : "（偏暗）");
  }

  $("color-run").addEventListener("click", colorRun);
  colorIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter") colorRun();
  });
  colorRun();

  /* ================= 9. 命名风格 ================= */
  var namingIn = $("naming-in");

  function words(s) {
    return s
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .split(/[^A-Za-z0-9]+/)
      .filter(function (w) { return w; })
      .map(function (w) { return w.toLowerCase(); });
  }

  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

  function namingRun() {
    var ws = words(namingIn.value);
    if (!ws.length) {
      ["nm-camel", "nm-pascal", "nm-snake", "nm-kebab", "nm-const", "nm-title"].forEach(function (id) {
        $(id).textContent = "-";
      });
      return;
    }
    $("nm-camel").textContent = ws[0] + ws.slice(1).map(cap).join("");
    $("nm-pascal").textContent = ws.map(cap).join("");
    $("nm-snake").textContent = ws.join("_");
    $("nm-kebab").textContent = ws.join("-");
    $("nm-const").textContent = ws.join("_").toUpperCase();
    $("nm-title").textContent = ws.map(cap).join(" ");
  }

  $("naming-run").addEventListener("click", namingRun);
  namingIn.addEventListener("input", namingRun);
  namingIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter") namingRun();
  });
  namingRun();

  /* ================= 10. 正则 ================= */
  var rePat = $("re-pat");
  var reFlags = $("re-flags");
  var reText = $("re-text");
  var reHl = $("re-hl");
  var reList = $("re-list");
  var reCount = $("re-count");

  function reRun() {
    reHl.textContent = "";
    reList.innerHTML = "";
    if (!rePat.value) {
      reCount.textContent = "输入正则后开始匹配";
      reHl.textContent = reText.value;
      return;
    }
    var re;
    try {
      var flags = reFlags.value || "g";
      if (flags.indexOf("g") === -1) flags += "g";
      re = new RegExp(rePat.value, flags);
    } catch (err) {
      reCount.textContent = "正则语法错误";
      reHl.className = "out err";
      reHl.textContent = err.message;
      return;
    }
    reHl.className = "out";
    var text = reText.value;
    var matches = [];
    var m;
    var guard = 0;
    while ((m = re.exec(text)) !== null && guard < 5000) {
      matches.push(m);
      if (m[0] === "") re.lastIndex++;
      guard++;
    }
    reCount.textContent = "匹配 " + matches.length + " 处";
    reCount.style.color = matches.length ? "var(--cyan)" : "var(--muted-3)";

    var last = 0;
    matches.forEach(function (mt) {
      if (mt.index > last) reHl.appendChild(document.createTextNode(text.slice(last, mt.index)));
      var mark = document.createElement("mark");
      mark.textContent = mt[0];
      reHl.appendChild(mark);
      last = mt.index + mt[0].length;
    });
    if (last < text.length) reHl.appendChild(document.createTextNode(text.slice(last)));

    matches.slice(0, 30).forEach(function (mt, i) {
      var li = document.createElement("li");
      var groups = mt.slice(1).filter(function (x) { return x !== undefined; });
      li.textContent = "#" + (i + 1) + "  @" + mt.index + "  " + JSON.stringify(mt[0]) +
        (groups.length ? "  分组: " + JSON.stringify(groups) : "");
      reList.appendChild(li);
    });
  }

  $("re-run").addEventListener("click", reRun);
  [rePat, reFlags, reText].forEach(function (el) {
    el.addEventListener("input", reRun);
  });
  reRun();

  /* ================= 11. Diff ================= */
  var diffA = $("diff-a");
  var diffB = $("diff-b");
  var diffOut = $("diff-out");

  function diffRun() {
    var a = diffA.value.split("\n");
    var b = diffB.value.split("\n");
    var n = a.length, m = b.length;
    diffOut.innerHTML = "";

    if (n * m > 400000) {
      diffOut.textContent = "行数过多，已跳过精细对比（请控制在 600 行以内）。";
      return;
    }

    var dp = [];
    for (var i = 0; i <= n; i++) {
      dp.push(new Array(m + 1).fill(0));
    }
    for (i = n - 1; i >= 0; i--) {
      for (var j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    var rows = [];
    i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        rows.push(["same", a[i]]);
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        rows.push(["del", a[i]]);
        i++;
      } else {
        rows.push(["add", b[j]]);
        j++;
      }
    }
    while (i < n) { rows.push(["del", a[i]]); i++; }
    while (j < m) { rows.push(["add", b[j]]); j++; }

    var add = 0, del = 0;
    rows.forEach(function (r) {
      var div = document.createElement("div");
      div.className = "diff-line " + (r[0] === "add" ? "diff-add" : r[0] === "del" ? "diff-del" : "diff-same");
      div.textContent = (r[0] === "add" ? "+ " : r[0] === "del" ? "- " : "  ") + r[1];
      diffOut.appendChild(div);
      if (r[0] === "add") add++;
      if (r[0] === "del") del++;
    });

    var sum = document.createElement("div");
    sum.className = "hint";
    sum.textContent = "新增 " + add + " 行 · 删除 " + del + " 行 · 相同 " + (rows.length - add - del) + " 行";
    diffOut.appendChild(sum);
  }

  $("diff-run").addEventListener("click", diffRun);
  $("diff-swap").addEventListener("click", function () {
    var t = diffA.value;
    diffA.value = diffB.value;
    diffB.value = t;
    diffRun();
  });
  diffRun();

  /* ================= 12. 文本统计 ================= */
  var textIn = $("text-in");

  function textRun() {
    var s = textIn.value;
    var chars = s.length;
    var nospace = s.replace(/\s/g, "").length;
    var wordsCount = (s.trim().match(/[A-Za-z0-9_'\u4e00-\u9fa5]+/g) || []).length;
    var lines = s ? s.split("\n").length : 0;
    var bytes = new TextEncoder().encode(s).length;
    var read = nospace / 400;
    var readText = read < 1 ? "不到 1 分钟" : Math.round(read) + " 分钟";

    $("tx-chars").textContent = chars;
    $("tx-nospace").textContent = nospace;
    $("tx-words").textContent = wordsCount;
    $("tx-lines").textContent = lines;
    $("tx-bytes").textContent = bytes;
    $("tx-read").textContent = readText;
  }

  textIn.addEventListener("input", textRun);
  textRun();

  /* ================= 13. UUID ================= */
  var uuidOut = $("uuid-out");

  function uuid4() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(b);
    } else {
      for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    }
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  function uuidRun(count) {
    var list = [];
    for (var i = 0; i < count; i++) list.push(uuid4());
    uuidOut.textContent = list.join("\n");
    uuidOut.className = "out ok";
  }

  $("uuid-one").addEventListener("click", function () { uuidRun(1); });
  $("uuid-ten").addEventListener("click", function () { uuidRun(10); });
  uuidRun(3);

  /* ================= 14. 密码 ================= */
  var pwdLen = $("pwd-len");
  var pwdOut = $("pwd-out");

  pwdLen.addEventListener("input", function () {
    $("pwd-len-val").textContent = pwdLen.value;
  });

  function randomInt(max) {
    if (window.crypto && crypto.getRandomValues) {
      var a = new Uint32Array(1);
      var limit = Math.floor(0xffffffff / max) * max;
      var v;
      do { crypto.getRandomValues(a); v = a[0]; } while (v >= limit);
      return v % max;
    }
    return Math.floor(Math.random() * max);
  }

  $("pwd-run").addEventListener("click", function () {
    var sets = [];
    if ($("pwd-lower").checked) sets.push("abcdefghijkmnopqrstuvwxyz");
    if ($("pwd-upper").checked) sets.push("ABCDEFGHJKLMNPQRSTUVWXYZ");
    if ($("pwd-digit").checked) sets.push("23456789");
    if ($("pwd-symbol").checked) sets.push("!@#$%^&*()-_=+[]{}<>?/");

    if (!sets.length) {
      pwdOut.className = "out err";
      pwdOut.textContent = "至少选择一种字符集。";
      return;
    }

    var len = parseInt(pwdLen.value, 10);
    var all = sets.join("");
    var chars = [];
    sets.forEach(function (s) {
      chars.push(s.charAt(randomInt(s.length)));
    });
    while (chars.length < len) {
      chars.push(all.charAt(randomInt(all.length)));
    }
    for (var i = chars.length - 1; i > 0; i--) {
      var k = randomInt(i + 1);
      var t = chars[i];
      chars[i] = chars[k];
      chars[k] = t;
    }
    var pwd = chars.slice(0, len).join("");
    var entropy = Math.round(len * Math.log2(all.length));
    pwdOut.className = "out ok";
    pwdOut.textContent = pwd + "\n\n熵 ≈ " + entropy + " bit · 字符集 " + all.length + " 个";
  });

  $("pwd-run").click();

  /* ================= 15. 在线 C 编译器 ================= */
  var cCode = $("c-code");
  var cOut = $("c-out");
  var cGutter = $("c-gutter");

  if (cCode && cOut) {
    var cRunBtn = $("c-run");
    var cStopBtn = $("c-stop");
    var cWorker = null;
    var cRunning = false;
    var cTimer = null;

    var SAMPLES = {
      sum: [
        "#include <stdio.h>",
        "",
        "int main() {",
        "    int i, sum = 0;",
        "",
        "    for (i = 1; i <= 100; i++) {",
        "        sum += i;",
        "    }",
        "",
        "    printf(\"1 + 2 + ... + 100 = %d\\n\", sum);",
        "    return 0;",
        "}"
      ].join("\n"),
      fib: [
        "#include <stdio.h>",
        "",
        "int fib(int n) {",
        "    if (n <= 1) return n;",
        "    return fib(n - 1) + fib(n - 2);",
        "}",
        "",
        "int main() {",
        "    int i;",
        "    for (i = 0; i < 15; i++) {",
        "        printf(\"fib(%d) = %d\\n\", i, fib(i));",
        "    }",
        "    return 0;",
        "}"
      ].join("\n"),
      sort: [
        "#include <stdio.h>",
        "",
        "int main() {",
        "    int a[8] = {5, 3, 8, 1, 9, 2, 7, 4};",
        "    int i, j, t, n = 8;",
        "",
        "    for (i = 0; i < n; i++) {",
        "        for (j = 0; j < n - 1 - i; j++) {",
        "            if (a[j] > a[j + 1]) {",
        "                t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;",
        "            }",
        "        }",
        "    }",
        "",
        "    for (i = 0; i < n; i++) printf(\"%d \", a[i]);",
        "    printf(\"\\n\");",
        "    return 0;",
        "}"
      ].join("\n"),
      prime: [
        "#include <stdio.h>",
        "",
        "int is_prime(int n) {",
        "    int i;",
        "    if (n < 2) return 0;",
        "    for (i = 2; i * i <= n; i++) {",
        "        if (n % i == 0) return 0;",
        "    }",
        "    return 1;",
        "}",
        "",
        "int main() {",
        "    int n, count = 0;",
        "    for (n = 2; n <= 100; n++) {",
        "        if (is_prime(n)) {",
        "            printf(\"%d \", n);",
        "            count++;",
        "        }",
        "    }",
        "    printf(\"\\n100 以内共 %d 个素数\\n\", count);",
        "    return 0;",
        "}"
      ].join("\n")
    };

    var cPrint = function (text, cls) {
      var span = document.createElement("span");
      if (cls) span.className = cls;
      span.textContent = text;
      cOut.appendChild(span);
      cOut.scrollTop = cOut.scrollHeight;
    };

    var cClear = function () { cOut.textContent = ""; };

    var updateGutter = function () {
      var lines = cCode.value.split("\n").length;
      var buf = "";
      for (var i = 1; i <= lines; i++) buf += i + "\n";
      cGutter.textContent = buf;
      cGutter.scrollTop = cCode.scrollTop;
    };

    cCode.addEventListener("input", updateGutter);
    cCode.addEventListener("scroll", function () { cGutter.scrollTop = cCode.scrollTop; });
    cCode.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        var start = this.selectionStart;
        var end = this.selectionEnd;
        this.value = this.value.slice(0, start) + "    " + this.value.slice(end);
        this.selectionStart = this.selectionEnd = start + 4;
        updateGutter();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        cRun();
      }
    });

    var stopWorker = function () {
      if (cWorker) { cWorker.terminate(); cWorker = null; }
      if (cTimer) { clearTimeout(cTimer); cTimer = null; }
    };

    var finishRun = function () {
      cRunning = false;
      cRunBtn.disabled = false;
      cStopBtn.disabled = true;
    };

    var handleResult = function (res) {
      if (res.out) cPrint(res.out);
      if (res.error) cPrint((res.out ? "\n" : "") + res.error + "\n", "c-err");
      cPrint("[完成] " + res.ms + " ms" + (res.steps ? " · " + res.steps + " 步" : ""), "c-info");
    };

    var makeWorker = function () {
      var url = new URL("assets/minic.js", location.href).href;
      var glue = "importScripts(" + JSON.stringify(url) + ");" +
        "self.onmessage=function(e){self.postMessage(MiniC.run(e.data.code,{maxSteps:e.data.maxSteps}));};";
      var blob = new Blob([glue], { type: "text/javascript" });
      return new Worker(URL.createObjectURL(blob));
    };

    function cRun() {
      if (cRunning) return;
      var code = cCode.value;
      if (!code.trim()) {
        cClear();
        cPrint("代码是空的。", "c-warn");
        return;
      }

      cClear();
      cPrint("编译并运行中…\n", "c-info");
      cRunning = true;
      cRunBtn.disabled = true;
      cStopBtn.disabled = false;

      var created = null;
      if (typeof Worker !== "undefined") {
        try { created = makeWorker(); } catch (err) { created = null; }
      }

      if (created) {
        cWorker = created;
        cWorker.onmessage = function (e) {
          stopWorker();
          finishRun();
          cClear();
          handleResult(e.data);
        };
        cWorker.onerror = function () {
          stopWorker();
          if (typeof MiniC !== "undefined") {
            cPrint("[提示] Worker 不可用，已改用主线程执行。\n", "c-warn");
            var res = MiniC.run(code, { maxSteps: 1500000 });
            finishRun();
            handleResult(res);
          } else {
            finishRun();
            cClear();
            cPrint("运行环境加载失败，请通过 http(s) 或 localhost 打开本站。", "c-err");
          }
        };
        cWorker.postMessage({ code: code, maxSteps: 4000000 });
        cTimer = setTimeout(function () {
          stopWorker();
          finishRun();
          cClear();
          cPrint("执行超过 6 秒，已强制终止（可能是死循环）。", "c-warn");
        }, 6000);
        return;
      }

      if (typeof MiniC === "undefined") {
        finishRun();
        cClear();
        cPrint("运行环境未加载：assets/minic.js 缺失。", "c-err");
        return;
      }

      setTimeout(function () {
        var res = MiniC.run(code, { maxSteps: 1500000 });
        finishRun();
        cClear();
        handleResult(res);
      }, 30);
    }

    cRunBtn.addEventListener("click", cRun);

    cStopBtn.addEventListener("click", function () {
      stopWorker();
      finishRun();
      cPrint("\n[已手动停止]", "c-warn");
    });

    $("c-clear").addEventListener("click", cClear);

    $$("#c-samples button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("#c-samples button").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        cCode.value = SAMPLES[b.getAttribute("data-sample")] || "";
        updateGutter();
        cClear();
        cPrint("已载入示例，按「运行」执行。", "c-info");
      });
    });

    updateGutter();
  }
})();
