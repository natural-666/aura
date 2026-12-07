/*!
 * MiniC —— Aura内置的 C 子集解释器
 * 纯 JavaScript，无依赖，可离线运行。
 * 支持：int/char/float/double/long/short/unsigned、变量与一维数组、函数与递归、
 *      if/else、while、for、do-while、break/continue、printf/puts/putchar、
 *      常用算术/比较/逻辑/位运算符、三目、自增自减、字符串与字符字面量。
 * 不支持：指针、结构体、联合、typedef、文件 IO、malloc、多文件与真实链接。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MiniC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var TYPE_WORDS = {
    int: 1, char: 1, short: 1, long: 1, float: 1, double: 1, void: 1,
    unsigned: 1, signed: 1, const: 1, static: 1, register: 1, volatile: 1
  };
  var KEYWORDS = {};
  (function () {
    var k;
    for (k in TYPE_WORDS) KEYWORDS[k] = 1;
    var others = ["if", "else", "while", "for", "do", "return", "break", "continue",
      "sizeof", "struct", "union", "enum", "typedef", "switch", "case", "default", "goto", "extern"];
    for (var i = 0; i < others.length; i++) KEYWORDS[others[i]] = 1;
  })();

  /* ================= 词法 ================= */
  function Lexer(src) {
    this.src = src;
    this.i = 0;
    this.line = 1;
    this.tokens = [];
  }

  Lexer.prototype.error = function (msg, line) {
    throw { msg: msg, line: line || this.line, phase: "语法" };
  };

  Lexer.prototype.skipSpace = function () {
    var s = this.src;
    while (this.i < s.length) {
      var c = s[this.i];
      if (c === "\n") { this.line++; this.i++; continue; }
      if (c === " " || c === "\t" || c === "\r") { this.i++; continue; }
      if (c === "/" && s[this.i + 1] === "/") {
        while (this.i < s.length && s[this.i] !== "\n") this.i++;
        continue;
      }
      if (c === "/" && s[this.i + 1] === "*") {
        this.i += 2;
        while (this.i < s.length && !(s[this.i] === "*" && s[this.i + 1] === "/")) {
          if (s[this.i] === "\n") this.line++;
          this.i++;
        }
        this.i += 2;
        continue;
      }
      break;
    }
  };

  Lexer.prototype.readNumber = function () {
    var s = this.src, start = this.i, text = "";
    if (s[this.i] === "0" && (s[this.i + 1] === "x" || s[this.i + 1] === "X")) {
      this.i += 2;
      while (/[0-9a-fA-F]/.test(s[this.i] || "")) this.i++;
      text = s.slice(start, this.i);
      while (/[uUlL]/.test(s[this.i] || "")) this.i++;
      return { type: "num", value: parseInt(text, 16), line: this.line };
    }
    var isFloat = false;
    while (/[0-9]/.test(s[this.i] || "")) this.i++;
    if (s[this.i] === ".") { isFloat = true; this.i++; while (/[0-9]/.test(s[this.i] || "")) this.i++; }
    if (s[this.i] === "e" || s[this.i] === "E") {
      isFloat = true;
      this.i++;
      if (s[this.i] === "+" || s[this.i] === "-") this.i++;
      while (/[0-9]/.test(s[this.i] || "")) this.i++;
    }
    text = s.slice(start, this.i);
    while (/[ufUlL]/.test(s[this.i] || "")) this.i++;
    return { type: "num", value: isFloat ? parseFloat(text) : parseInt(text, 10), line: this.line };
  };

  Lexer.prototype.readString = function (quote) {
    var s = this.src, out = "";
    this.i++;
    while (this.i < s.length && s[this.i] !== quote) {
      var c = s[this.i];
      if (c === "\\") {
        var n = s[this.i + 1];
        if (n === "n") out += "\n";
        else if (n === "t") out += "\t";
        else if (n === "r") out += "\r";
        else if (n === "0") out += "\0";
        else if (n === "\\") out += "\\";
        else if (n === '"') out += '"';
        else if (n === "'") out += "'";
        else out += n;
        this.i += 2;
        continue;
      }
      if (c === "\n") this.line++;
      out += c;
      this.i++;
    }
    this.i++;
    return out;
  };

  Lexer.prototype.run = function () {
    var s = this.src;
    var OPERATORS = [
      "<<=", ">>=",
      "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>",
      "+", "-", "*", "/", "%", "=", "<", ">", "!", "&", "|", "^", "~", "?", ":", ";", ",", ".", "(", ")", "[", "]", "{", "}"
    ];
    while (true) {
      this.skipSpace();
      if (this.i >= s.length) break;
      var c = s[this.i];

      if (c === "#") {
        while (this.i < s.length && s[this.i] !== "\n") this.i++;
        continue;
      }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(s[this.i + 1] || ""))) {
        this.tokens.push(this.readNumber());
        continue;
      }
      if (c === '"') {
        var str = this.readString('"');
        this.tokens.push({ type: "str", value: str, line: this.line });
        continue;
      }
      if (c === "'") {
        var ch = this.readString("'");
        this.tokens.push({ type: "num", value: ch.charCodeAt(0) || 0, line: this.line });
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var start = this.i;
        while (/[A-Za-z0-9_]/.test(s[this.i] || "")) this.i++;
        var word = s.slice(start, this.i);
        this.tokens.push({ type: KEYWORDS[word] ? "kw" : "id", value: word, line: this.line });
        continue;
      }
      var matched = null;
      for (var k = 0; k < OPERATORS.length; k++) {
        if (s.substr(this.i, OPERATORS[k].length) === OPERATORS[k]) { matched = OPERATORS[k]; break; }
      }
      if (!matched) this.error("无法识别的字符 '" + c + "'");
      this.i += matched.length;
      this.tokens.push({ type: "op", value: matched, line: this.line });
    }
    this.tokens.push({ type: "eof", value: "", line: this.line });
    return this.tokens;
  };

  /* ================= 语法 ================= */
  function Parser(tokens) {
    this.t = tokens;
    this.p = 0;
  }

  Parser.prototype.error = function (msg) {
    var tok = this.t[this.p] || { line: 0, value: "EOF" };
    throw { msg: msg + "（遇到 '" + tok.value + "'）", line: tok.line, phase: "语法" };
  };

  Parser.prototype.peek = function (offset) { return this.t[this.p + (offset || 0)]; };
  Parser.prototype.next = function () { return this.t[this.p++]; };
  Parser.prototype.is = function (v) { var t = this.peek(); return t && t.value === v; };
  Parser.prototype.accept = function (v) {
    if (this.is(v)) { this.p++; return true; }
    return false;
  };
  Parser.prototype.expect = function (v) {
    if (!this.accept(v)) this.error("期望 '" + v + "'");
  };

  Parser.prototype.isTypeStart = function () {
    var t = this.peek();
    return t && t.type === "kw" && TYPE_WORDS[t.value];
  };

  // 返回 'int' 或 'double'（只区分整数与浮点）
  Parser.prototype.parseType = function () {
    var base = "int", saw = false;
    while (this.isTypeStart()) {
      var w = this.next().value;
      saw = true;
      if (w === "float" || w === "double") base = "double";
      else if (w === "char") base = "int";
    }
    return saw ? base : null;
  };

  Parser.prototype.parseProgram = function () {
    var funcs = [], globals = [];
    while (this.peek().type !== "eof") {
      if (!this.isTypeStart()) this.error("期望类型或函数定义");
      var base = this.parseType();
      var nameTok = this.peek();
      if (nameTok.type !== "id") this.error("期望标识符");
      this.next();

      if (this.is("(")) {
        this.next();
        var params = [];
        if (!this.is(")")) {
          do {
            if (this.is("void") && this.peek(1).value === ")") { this.next(); break; }
            var ptype = this.parseType();
            if (!ptype) this.error("参数缺少类型");
            var pname = this.next();
            var dims = 0;
            while (this.accept("[")) { dims++; while (!this.is("]")) this.next(); this.expect("]"); }
            params.push({ name: pname.value, base: ptype, dims: dims });
          } while (this.accept(","));
        }
        this.expect(")");
        if (this.accept(";")) continue; // 函数原型，忽略
        var body = this.parseBlock();
        funcs.push({ name: nameTok.value, params: params, body: body, line: nameTok.line });
        continue;
      }

      // 全局变量
      var decls = this.parseDeclarators(nameTok, base);
      this.expect(";");
      globals.push({ base: base, items: decls });
    }
    return { funcs: funcs, globals: globals };
  };

  Parser.prototype.parseDeclarators = function (first, base) {
    var items = [];
    var nameTok = first;
    while (true) {
      var dims = [];
      while (this.accept("[")) {
        if (this.is("]")) { this.next(); dims.push(null); }
        else { dims.push(this.parseExpr()); this.expect("]"); }
      }
      var init = null;
      if (this.accept("=")) {
        if (this.is("{")) init = this.parseInitList();
        else init = this.parseAssign();
      }
      items.push({ name: nameTok.value, dims: dims, init: init });
      if (!this.accept(",")) break;
      nameTok = this.next();
      if (nameTok.type !== "id") this.error("期望变量名");
    }
    return items;
  };

  Parser.prototype.parseInitList = function () {
    this.expect("{");
    var list = [];
    if (!this.is("}")) {
      do {
        if (this.is("{")) list.push(this.parseInitList());
        else list.push(this.parseAssign());
      } while (this.accept(","));
    }
    this.expect("}");
    return { k: "initlist", list: list };
  };

  Parser.prototype.parseDecl = function () {
    var base = this.parseType();
    if (!base) this.error("期望类型");
    var nameTok = this.next();
    if (nameTok.type !== "id") this.error("期望变量名");
    var items = this.parseDeclarators(nameTok, base);
    this.expect(";");
    return { k: "decl", base: base, items: items };
  };

  Parser.prototype.parseBlock = function () {
    this.expect("{");
    var body = [];
    while (!this.is("}") && this.peek().type !== "eof") body.push(this.parseStmt());
    this.expect("}");
    return { k: "block", body: body };
  };

  Parser.prototype.parseStmt = function () {
    var t = this.peek();
    if (t.type === "op" && t.value === "{") return this.parseBlock();
    if (t.type === "op" && t.value === ";") { this.next(); return { k: "empty" }; }

    if (t.type === "kw") {
      if (t.value === "if") {
        this.next(); this.expect("(");
        var cond = this.parseExpr();
        this.expect(")");
        var then = this.parseStmt();
        var els = null;
        if (this.is("else")) { this.next(); els = this.parseStmt(); }
        return { k: "if", cond: cond, then: then, els: els };
      }
      if (t.value === "while") {
        this.next(); this.expect("(");
        var c = this.parseExpr();
        this.expect(")");
        return { k: "while", cond: c, body: this.parseStmt() };
      }
      if (t.value === "do") {
        this.next();
        var body = this.parseStmt();
        this.expect("while"); this.expect("(");
        var dc = this.parseExpr();
        this.expect(")"); this.expect(";");
        return { k: "do", body: body, cond: dc };
      }
      if (t.value === "for") {
        this.next(); this.expect("(");
        var init = null;
        if (!this.is(";")) {
          if (this.isTypeStart()) init = this.parseDecl();
          else { init = { k: "expr", e: this.parseExpr() }; this.expect(";"); }
        } else this.next();
        var fc = this.is(";") ? null : this.parseExpr();
        this.expect(";");
        var step = this.is(")") ? null : this.parseExpr();
        this.expect(")");
        return { k: "for", init: init, cond: fc, step: step, body: this.parseStmt() };
      }
      if (t.value === "return") {
        this.next();
        var val = this.is(";") ? null : this.parseExpr();
        this.expect(";");
        return { k: "return", e: val };
      }
      if (t.value === "break") { this.next(); this.expect(";"); return { k: "break" }; }
      if (t.value === "continue") { this.next(); this.expect(";"); return { k: "continue" }; }
      if (TYPE_WORDS[t.value]) return this.parseDecl();
    }

    var e = this.parseExpr();
    this.expect(";");
    return { k: "expr", e: e };
  };

  var PREC = {
    "||": 1, "&&": 2, "|": 3, "^": 4, "&": 5,
    "==": 6, "!=": 6, "<": 7, ">": 7, "<=": 7, ">=": 7,
    "<<": 8, ">>": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10
  };

  Parser.prototype.parseExpr = function () {
    return this.parseAssign();
  };

  Parser.prototype.parseAssign = function () {
    var left = this.parseTernary();
    var t = this.peek();
    if (t.type === "op" && (t.value === "=" || t.value === "+=" || t.value === "-=" ||
      t.value === "*=" || t.value === "/=" || t.value === "%=" ||
      t.value === "&=" || t.value === "|=" || t.value === "^=" ||
      t.value === "<<=" || t.value === ">>=")) {
      this.next();
      var right = this.parseAssign();
      return { k: "assign", op: t.value, target: left, value: right, line: t.line };
    }
    return left;
  };

  Parser.prototype.parseTernary = function () {
    var cond = this.parseBinary(1);
    if (this.is("?")) {
      this.next();
      var a = this.parseAssign();
      this.expect(":");
      var b = this.parseAssign();
      return { k: "cond", cond: cond, a: a, b: b };
    }
    return cond;
  };

  Parser.prototype.parseBinary = function (minPrec) {
    var left = this.parseUnary();
    while (true) {
      var t = this.peek();
      if (t.type !== "op") break;
      var prec = PREC[t.value];
      if (!prec || prec < minPrec) break;
      this.next();
      var right = this.parseBinary(prec + 1);
      left = { k: "bin", op: t.value, l: left, r: right, line: t.line };
    }
    return left;
  };

  Parser.prototype.parseUnary = function () {
    var t = this.peek();
    if (t.type === "op" && (t.value === "-" || t.value === "+" || t.value === "!" || t.value === "~")) {
      this.next();
      return { k: "un", op: t.value, e: this.parseUnary(), prefix: true };
    }
    if (t.type === "op" && (t.value === "++" || t.value === "--")) {
      this.next();
      return { k: "un", op: t.value, e: this.parseUnary(), prefix: true };
    }
    if (t.type === "kw" && t.value === "sizeof") {
      this.next();
      if (this.is("(") && this.peek(1).type === "kw") {
        this.next(); this.parseType(); this.expect(")");
        return { k: "num", v: 4 };
      }
      return { k: "num", v: 4 };
    }
    return this.parsePostfix();
  };

  Parser.prototype.parsePostfix = function () {
    var node = this.parsePrimary();
    while (true) {
      if (this.is("[")) {
        this.next();
        var idx = this.parseExpr();
        this.expect("]");
        node = { k: "index", obj: node, idx: idx };
        continue;
      }
      if (this.is("(")) {
        this.next();
        var args = [];
        if (!this.is(")")) {
          do { args.push(this.parseAssign()); } while (this.accept(","));
        }
        this.expect(")");
        if (node.k !== "id") this.error("只能调用函数名");
        node = { k: "call", name: node.name, args: args };
        continue;
      }
      if (this.is("++") || this.is("--")) {
        var op = this.next().value;
        node = { k: "un", op: op, e: node, prefix: false };
        continue;
      }
      break;
    }
    return node;
  };

  Parser.prototype.parsePrimary = function () {
    var t = this.peek();
    if (t.type === "num") { this.next(); return { k: "num", v: t.value, line: t.line }; }
    if (t.type === "str") { this.next(); return { k: "str", v: t.value }; }
    if (t.type === "id") { this.next(); return { k: "id", name: t.value, line: t.line }; }
    if (t.type === "op" && t.value === "(") {
      this.next();
      var e = this.parseExpr();
      this.expect(")");
      return e;
    }
    this.error("无法解析的表达式");
  };

  /* ================= 运行时 ================= */
  function Scope(parent) {
    this.vars = Object.create(null);
    this.parent = parent;
  }
  Scope.prototype.has = function (n) {
    var s = this;
    while (s) { if (n in s.vars) return true; s = s.parent; }
    return false;
  };
  Scope.prototype.get = function (n) {
    var s = this;
    while (s) {
      if (n in s.vars) return s.vars[n];
      s = s.parent;
    }
    return undefined;
  };
  Scope.prototype.set = function (n, v) {
    var s = this;
    while (s) {
      if (n in s.vars) { s.vars[n] = v; return true; }
      s = s.parent;
    }
    return false;
  };
  Scope.prototype.define = function (n, v) { this.vars[n] = v; };

  function ReturnSignal(v) { this.value = v; }
  function BreakSignal() {}
  function ContinueSignal() {}

  function Interp(ast, options) {
    this.options = options || {};
    this.funcs = Object.create(null);
    this.out = "";
    this.steps = 0;
    this.maxSteps = this.options.maxSteps || 8000000;
    this.depth = 0;
    this.maxDepth = this.options.maxDepth || 400;
    this.startedAt = Date.now();

    for (var i = 0; i < ast.funcs.length; i++) {
      var f = ast.funcs[i];
      this.funcs[f.name] = f;
    }
    this.global = new Scope(null);
    for (var g = 0; g < ast.globals.length; g++) {
      var decl = ast.globals[g];
      for (var j = 0; j < decl.items.length; j++) {
        var it = decl.items[j];
        this.global.define(it.name, this.makeValue(decl.base, it, null));
      }
    }
  }

  Interp.prototype.err = function (msg, line) {
    throw { msg: msg, line: line || 0, phase: "运行" };
  };

  Interp.prototype.makeValue = function (base, item, scope) {
    if (item.dims.length) {
      var size = 0;
      if (item.dims[0] === null) {
        if (item.init && item.init.k === "str") size = item.init.v.length + 1;
        else if (item.init && item.init.k === "initlist") size = item.init.list.length;
        else size = 0;
      } else {
        size = Math.trunc(this.ev(item.dims[0], scope || this.global));
        if (!(size >= 0)) this.err("数组长度非法");
        if (size > 200000) this.err("数组过大（上限 200000）");
      }
      var arr = new Array(size);
      for (var i = 0; i < size; i++) arr[i] = 0;
      if (item.init) {
        if (item.init.k === "str") {
          for (var k = 0; k < item.init.v.length && k < size; k++) arr[k] = item.init.v.charCodeAt(k);
        } else if (item.init.k === "initlist") {
          for (var q = 0; q < item.init.list.length && q < size; q++) {
            arr[q] = this.ev(item.init.list[q], scope || this.global);
          }
        }
      }
      return arr;
    }
    if (item.init) {
      if (item.init.k === "str") return item.init.v;
      return this.ev(item.init, scope || this.global);
    }
    return base === "double" ? 0.0 : 0;
  };

  Interp.prototype.run = function () {
    var main = this.funcs["main"];
    if (!main) this.err("找不到 main() 函数");
    try {
      this.callUser(main, []);
    } catch (e) {
      if (e instanceof ReturnSignal) { /* main 返回 */ }
      else throw e;
    }
    return this.out;
  };

  Interp.prototype.tick = function () {
    this.steps++;
    if (this.steps > this.maxSteps) {
      this.err("执行步数超过上限（可能是死循环），已中止");
    }
  };

  Interp.prototype.execStmt = function (node, scope) {
    this.tick();
    switch (node.k) {
      case "empty": return;
      case "block": {
        var inner = new Scope(scope);
        for (var i = 0; i < node.body.length; i++) this.execStmt(node.body[i], inner);
        return;
      }
      case "expr": this.ev(node.e, scope); return;
      case "decl": {
        for (var d = 0; d < node.items.length; d++) {
          var item = node.items[d];
          scope.define(item.name, this.makeValue(node.base, item, scope));
        }
        return;
      }
      case "if": {
        if (truthy(this.ev(node.cond, scope))) this.execStmt(node.then, scope);
        else if (node.els) this.execStmt(node.els, scope);
        return;
      }
      case "while": {
        while (truthy(this.ev(node.cond, scope))) {
          this.tick();
          try { this.execStmt(node.body, scope); }
          catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        return;
      }
      case "do": {
        do {
          this.tick();
          try { this.execStmt(node.body, scope); }
          catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) { /* 继续判断 */ }
            else throw e;
          }
        } while (truthy(this.ev(node.cond, scope)));
        return;
      }
      case "for": {
        var loopScope = new Scope(scope);
        if (node.init) {
          if (node.init.k === "decl") this.execStmt(node.init, loopScope);
          else this.ev(node.init.e, loopScope);
        }
        while (node.cond === null || truthy(this.ev(node.cond, loopScope))) {
          this.tick();
          try { this.execStmt(node.body, loopScope); }
          catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) { /* 走 step */ }
            else throw e;
          }
          if (node.step) this.ev(node.step, loopScope);
        }
        return;
      }
      case "return": {
        throw new ReturnSignal(node.e ? this.ev(node.e, scope) : 0);
      }
      case "break": throw new BreakSignal();
      case "continue": throw new ContinueSignal();
      default: this.err("未知语句类型 " + node.k);
    }
  };

  function truthy(v) {
    if (typeof v === "string") return v.length > 0;
    return !!v;
  }

  Interp.prototype.ev = function (node, scope) {
    this.tick();
    switch (node.k) {
      case "num": return node.v;
      case "str": return node.v;
      case "id": {
        if (scope.has(node.name)) return scope.get(node.name);
        if (this.funcs[node.name]) return this.funcs[node.name];
        this.err("未定义的标识符 '" + node.name + "'", node.line);
        break;
      }
      case "index": {
        var obj = this.ev(node.obj, scope);
        var idx = Math.trunc(this.ev(node.idx, scope));
        if (typeof obj === "string") {
          if (idx < 0 || idx >= obj.length) this.err("字符串下标越界", node.line);
          return obj.charCodeAt(idx);
        }
        if (!Array.isArray(obj)) this.err("该变量不是数组，不能取下标", node.line);
        if (idx < 0 || idx >= obj.length) this.err("数组下标越界：" + idx + "（长度 " + obj.length + "）", node.line);
        return obj[idx];
      }
      case "un": return this.evalUnary(node, scope);
      case "bin": return this.evalBinary(node, scope);
      case "assign": return this.evalAssign(node, scope);
      case "cond": return truthy(this.ev(node.cond, scope)) ? this.ev(node.a, scope) : this.ev(node.b, scope);
      case "call": return this.evalCall(node, scope);
      default: this.err("未知表达式类型 " + node.k);
    }
  };

  Interp.prototype.evalUnary = function (node, scope) {
    var op = node.op;
    if (op === "++" || op === "--") {
      var delta = op === "++" ? 1 : -1;
      if (node.prefix) {
        var v = this.readLValue(node.e, scope) + delta;
        this.writeLValue(node.e, v, scope);
        return v;
      }
      var old = this.readLValue(node.e, scope);
      this.writeLValue(node.e, old + delta, scope);
      return old;
    }
    var val = this.ev(node.e, scope);
    if (op === "-") return -val;
    if (op === "+") return +val;
    if (op === "!") return truthy(val) ? 0 : 1;
    if (op === "~") return ~Math.trunc(val);
    this.err("未知一元运算符 " + op);
  };

  Interp.prototype.readLValue = function (node, scope) {
    if (node.k === "id") return scope.get(node.name);
    if (node.k === "index") {
      var obj = this.ev(node.obj, scope);
      var idx = Math.trunc(this.ev(node.idx, scope));
      if (typeof obj === "string") return obj.charCodeAt(idx);
      if (!Array.isArray(obj)) this.err("该变量不是数组");
      return obj[idx];
    }
    this.err("左侧不是可赋值的变量");
  };

  Interp.prototype.writeLValue = function (node, value, scope) {
    if (node.k === "id") {
      if (!scope.set(node.name, value)) scope.define(node.name, value);
      return;
    }
    if (node.k === "index") {
      var obj = this.ev(node.obj, scope);
      var idx = Math.trunc(this.ev(node.idx, scope));
      if (!Array.isArray(obj)) this.err("该变量不是数组，不能赋值");
      if (idx < 0 || idx >= obj.length) this.err("数组下标越界：" + idx + "（长度 " + obj.length + "）");
      obj[idx] = value;
      return;
    }
    this.err("左侧不是可赋值的变量");
  };

  Interp.prototype.evalAssign = function (node, scope) {
    var op = node.op;
    var value;
    if (op === "=") {
      value = this.ev(node.value, scope);
    } else {
      var cur = this.readLValue(node.target, scope);
      var rhs = this.ev(node.value, scope);
      switch (op) {
        case "+=": value = cur + rhs; break;
        case "-=": value = cur - rhs; break;
        case "*=": value = cur * rhs; break;
        case "/=": value = cur / rhs; break;
        case "%=": value = intMod(cur, rhs); break;
        case "&=": value = Math.trunc(cur) & Math.trunc(rhs); break;
        case "|=": value = Math.trunc(cur) | Math.trunc(rhs); break;
        case "^=": value = Math.trunc(cur) ^ Math.trunc(rhs); break;
        case "<<=": value = Math.trunc(cur) << Math.trunc(rhs); break;
        case ">>=": value = Math.trunc(cur) >> Math.trunc(rhs); break;
        default: this.err("未知赋值运算符 " + op);
      }
    }
    this.writeLValue(node.target, value, scope);
    return value;
  };

  function intMod(a, b) {
    if (Math.trunc(b) === 0) throw { msg: "除以 0", phase: "运行", line: 0 };
    return Math.trunc(a) % Math.trunc(b);
  }

  Interp.prototype.evalBinary = function (node, scope) {
    var op = node.op;

    // 短路
    if (op === "&&") {
      if (!truthy(this.ev(node.l, scope))) return 0;
      return truthy(this.ev(node.r, scope)) ? 1 : 0;
    }
    if (op === "||") {
      if (truthy(this.ev(node.l, scope))) return 1;
      return truthy(this.ev(node.r, scope)) ? 1 : 0;
    }

    var a = this.ev(node.l, scope);
    var b = this.ev(node.r, scope);

    switch (op) {
      case "+":
        if (typeof a === "string" || typeof b === "string") {
          return String(a) + String(b);
        }
        return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/":
        if (b === 0) this.err("除以 0", node.line);
        return a / b;
      case "%": return intMod(a, b);
      case "<": return a < b ? 1 : 0;
      case ">": return a > b ? 1 : 0;
      case "<=": return a <= b ? 1 : 0;
      case ">=": return a >= b ? 1 : 0;
      case "==": return a == b ? 1 : 0;
      case "!=": return a != b ? 1 : 0;
      case "&": return Math.trunc(a) & Math.trunc(b);
      case "|": return Math.trunc(a) | Math.trunc(b);
      case "^": return Math.trunc(a) ^ Math.trunc(b);
      case "<<": return Math.trunc(a) << Math.trunc(b);
      case ">>": return Math.trunc(a) >> Math.trunc(b);
      default: this.err("未知运算符 " + op, node.line);
    }
  };

  Interp.prototype.evalCall = function (node, scope) {
    var name = node.name;
    var args = [];
    for (var i = 0; i < node.args.length; i++) args.push(this.ev(node.args[i], scope));

    var builtin = this.builtin(name);
    if (builtin) return builtin.apply(this, args);

    var fn = this.funcs[name];
    if (!fn) this.err("未定义的函数 '" + name + "()'", node.line);
    return this.callUser(fn, args);
  };

  Interp.prototype.callUser = function (fn, args) {
    this.depth++;
    if (this.depth > this.maxDepth) {
      this.depth--;
      this.err("递归层数超过上限（" + this.maxDepth + "），可能是无限递归");
    }
    var local = new Scope(this.global);
    for (var i = 0; i < fn.params.length; i++) {
      local.define(fn.params[i].name, args[i] === undefined ? 0 : args[i]);
    }
    var result = 0;
    try {
      this.execStmt(fn.body, local);
    } catch (e) {
      if (e instanceof ReturnSignal) result = e.value;
      else { this.depth--; throw e; }
    }
    this.depth--;
    return result;
  };

  /* ---------- printf 家族 ---------- */
  function pad(s, width, flags, left) {
    s = String(s);
    if (!width || s.length >= width) return s;
    if (flags.indexOf("-") !== -1 || left) return s + new Array(width - s.length + 1).join(" ");
    if (flags.indexOf("0") !== -1) return new Array(width - s.length + 1).join("0") + s;
    return new Array(width - s.length + 1).join(" ") + s;
  }

  Interp.prototype.format = function (fmt, args) {
    var out = "";
    var ai = 0;
    var i = 0;
    while (i < fmt.length) {
      var ch = fmt[i];
      if (ch !== "%") { out += ch; i++; continue; }
      i++;
      if (fmt[i] === "%") { out += "%"; i++; continue; }

      var flags = "";
      while (/[-+ 0#]/.test(fmt[i] || "")) { flags += fmt[i]; i++; }
      var widthStr = "";
      while (/[0-9]/.test(fmt[i] || "")) { widthStr += fmt[i]; i++; }
      var prec = null;
      if (fmt[i] === ".") {
        i++;
        var ps = "";
        while (/[0-9]/.test(fmt[i] || "")) { ps += fmt[i]; i++; }
        prec = ps ? parseInt(ps, 10) : 0;
      }
      while (/[lhLqjzt]/.test(fmt[i] || "")) i++; /* 忽略长度修饰 */
      var conv = fmt[i] || "";
      i++;

      var val = args[ai++];
      var width = widthStr ? parseInt(widthStr, 10) : 0;
      var text = "";

      switch (conv) {
        case "d":
        case "i": {
          var n = Math.trunc(Number(val) || 0);
          text = String(Math.abs(n));
          if (prec !== null) text = ("0".repeat(Math.max(0, prec - text.length))) + text;
          text = pad(text, width, flags, false);
          out += (n < 0 ? "-" : (flags.indexOf("+") !== -1 ? "+" : "")) + text;
          break;
        }
        case "u": {
          var u = Math.trunc(Number(val) || 0) >>> 0;
          out += pad(String(u), width, flags, false);
          break;
        }
        case "x": out += pad((Math.trunc(Number(val) || 0) >>> 0).toString(16), width, flags, false); break;
        case "X": out += pad((Math.trunc(Number(val) || 0) >>> 0).toString(16).toUpperCase(), width, flags, false); break;
        case "o": out += pad((Math.trunc(Number(val) || 0) >>> 0).toString(8), width, flags, false); break;
        case "c": out += String.fromCharCode(Math.trunc(Number(val) || 0)); break;
        case "s": {
          var sv = val === undefined || val === null ? "" : val;
          if (Array.isArray(sv)) {
            var buf = "";
            for (var k = 0; k < sv.length && sv[k] !== 0; k++) buf += String.fromCharCode(Math.trunc(sv[k]));
            sv = buf;
          }
          if (prec !== null) sv = String(sv).slice(0, prec);
          out += pad(sv, width, flags, false);
          break;
        }
        case "f":
        case "F": {
          var f = Number(val) || 0;
          var p = prec === null ? 6 : prec;
          var body = Math.abs(f).toFixed(p);
          var sign = f < 0 ? "-" : (flags.indexOf("+") !== -1 ? "+" : "");
          out += sign + (width ? pad(body, Math.max(0, width - sign.length), flags, false) : body);
          break;
        }
        case "e":
        case "E": {
          var ex = (Number(val) || 0).toExponential(prec === null ? 6 : prec);
          out += conv === "E" ? ex.toUpperCase() : ex;
          break;
        }
        case "g":
        case "G": out += String(Number(val) || 0); break;
        case "p": out += "0x" + (Math.trunc(Number(val) || 0) >>> 0).toString(16); break;
        default: out += "%" + conv;
      }
    }
    return out;
  };

  Interp.prototype.builtin = function (name) {
    var self = this;
    var table = {
      printf: function (fmt) {
        var args = Array.prototype.slice.call(arguments, 1);
        var text = self.format(String(fmt), args);
        self.out += text;
        return text.length;
      },
      puts: function (s) {
        var text = String(s === undefined ? "" : s);
        self.out += text + "\n";
        return 0;
      },
      putchar: function (c) {
        self.out += String.fromCharCode(Math.trunc(Number(c) || 0));
        return c;
      },
      strlen: function (s) {
        if (Array.isArray(s)) {
          var n = 0;
          while (n < s.length && s[n] !== 0) n++;
          return n;
        }
        return String(s || "").length;
      },
      abs: function (x) { return Math.abs(Math.trunc(x)); },
      fabs: function (x) { return Math.abs(x); },
      sqrt: function (x) { return Math.sqrt(x); },
      pow: function (x, y) { return Math.pow(x, y); },
      floor: function (x) { return Math.floor(x); },
      ceil: function (x) { return Math.ceil(x); },
      round: function (x) { return Math.round(x); },
      fmin: function (a, b) { return Math.min(a, b); },
      fmax: function (a, b) { return Math.max(a, b); },
      rand: function () { return Math.floor(Math.random() * 32768); },
      srand: function () { return 0; },
      getchar: function () { return -1; },
      memset: function () { return 0; },
      exit: function () { throw new ReturnSignal(0); }
    };
    return table[name] || null;
  };

  /* ================= 对外接口 ================= */
  function preprocess(src) {
    var defines = Object.create(null);
    var lines = src.split("\n");
    var kept = [];
    for (var i = 0; i < lines.length; i++) {
      var m = /^\s*#\s*define\s+([A-Za-z_]\w*)[ \t]+(.+?)\s*$/.exec(lines[i]);
      if (m) { defines[m[1]] = m[2]; kept.push(""); continue; }
      kept.push(lines[i]);
    }
    var text = kept.join("\n");
    Object.keys(defines).forEach(function (key) {
      var re = new RegExp("\\b" + key + "\\b", "g");
      text = text.replace(re, defines[key]);
    });
    return text;
  }

  function run(source, options) {
    options = options || {};
    var startedAt = Date.now();
    try {
      var pre = preprocess(String(source || ""));
      var tokens = new Lexer(pre).run();
      var ast = new Parser(tokens).parseProgram();
      var interp = new Interp(ast, options);
      var out = interp.run();
      return {
        ok: true,
        out: out,
        error: "",
        ms: Date.now() - startedAt,
        steps: interp.steps
      };
    } catch (e) {
      if (e && e.msg) {
        return {
          ok: false,
          out: e.partial || "",
          error: (e.phase || "错误") + (e.line ? "（第 " + e.line + " 行）" : "") + "：" + e.msg,
          ms: Date.now() - startedAt,
          steps: 0
        };
      }
      return {
        ok: false,
        out: "",
        error: "内部错误：" + (e && e.message ? e.message : String(e)),
        ms: Date.now() - startedAt,
        steps: 0
      };
    }
  }

  return { run: run, version: "1.0" };
});
