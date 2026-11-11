'use strict';

// =====================================================================
// PdfSplit: divide un PDF sin librerías.
// Lee la tabla de objetos del PDF (clásica o comprimida, con actualizaciones incrementales), recorre
// el árbol de páginas y, para cada archivo nuevo, copia tal cual las páginas elegidas y todo lo que
// usan (contenido, fuentes, imágenes…). No se vuelve a comprimir ni a dibujar nada: el texto sigue
// siendo seleccionable y la calidad es la del original.
//   const doc = await PdfSplit.open(bytes);   doc.pages.length
//   const out = doc.extract([0, 1, 2], 'Nombre');   // Uint8Array con un PDF nuevo
// Si el PDF está protegido y usa objetos comprimidos, extract lanza un error con code 'encrypted'
// (la app entonces copia las páginas como imagen con pdf.js).
// =====================================================================

const PdfSplit = (() => {
  const WS = new Uint8Array(256);
  [0, 9, 10, 12, 13, 32].forEach((c) => { WS[c] = 1; });
  const DELIM = new Uint8Array(256);
  [40, 41, 60, 62, 91, 93, 123, 125, 47, 37].forEach((c) => { DELIM[c] = 1; });

  class Ref { constructor(n, g) { this.n = n; this.g = g; } }
  class Name { constructor(s) { this.s = s; } }
  class Raw { constructor(b) { this.b = b; } } // cadena (texto) copiada byte a byte
  class Kw { constructor(s) { this.s = s; } } // palabra clave suelta (true/false/null van como JS)
  class Stream { constructor(dict, data) { this.dict = dict; this.data = data; } }

  const fail = (msg, code) => Object.assign(new Error(msg), { code });
  const latin1 = (b, from, to) => { let s = ''; for (let i = from; i < to; i++) s += String.fromCharCode(b[i]); return s; };

  // ---------- Lectura de valores ----------
  class Lexer {
    constructor(b, pos = 0) { this.b = b; this.p = pos; }
    skip() {
      const b = this.b;
      for (;;) {
        while (this.p < b.length && WS[b[this.p]]) this.p++;
        if (b[this.p] !== 37) return; // %comentario
        while (this.p < b.length && b[this.p] !== 10 && b[this.p] !== 13) this.p++;
      }
    }
    word() {
      const b = this.b, s = this.p;
      while (this.p < b.length && !WS[b[this.p]] && !DELIM[b[this.p]]) this.p++;
      return latin1(b, s, this.p);
    }
    isAt(str) {
      for (let i = 0; i < str.length; i++) if (this.b[this.p + i] !== str.charCodeAt(i)) return false;
      const next = this.b[this.p + str.length];
      return next === undefined || WS[next] || DELIM[next];
    }
    value() {
      this.skip();
      const b = this.b, c = b[this.p];
      if (c === undefined) throw fail('Fin inesperado');
      if (c === 47) { // /Nombre
        this.p++;
        return new Name(this.word().replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));
      }
      if (c === 60 && b[this.p + 1] === 60) { // << diccionario >>
        this.p += 2;
        const d = new Map();
        for (;;) {
          this.skip();
          if (b[this.p] === 62 && b[this.p + 1] === 62) { this.p += 2; return d; }
          if (this.p >= b.length) throw fail('Diccionario sin cerrar');
          const k = this.value();
          if (!(k instanceof Name)) { if (k instanceof Kw && k.s === 'endobj') throw fail('Diccionario roto'); continue; }
          d.set(k.s, this.value());
        }
      }
      if (c === 60) { // <cadena hexadecimal>
        const s = this.p;
        while (this.p < b.length && b[this.p] !== 62) this.p++;
        this.p++;
        return new Raw(b.subarray(s, this.p));
      }
      if (c === 40) { // (cadena literal) con paréntesis anidados y escapes
        const s = this.p;
        let depth = 0;
        for (; this.p < b.length; this.p++) {
          const ch = b[this.p];
          if (ch === 92) { this.p++; continue; }
          if (ch === 40) depth++;
          else if (ch === 41 && --depth === 0) { this.p++; break; }
        }
        return new Raw(b.subarray(s, this.p));
      }
      if (c === 91) { // [ lista ]
        this.p++;
        const a = [];
        for (;;) {
          this.skip();
          if (b[this.p] === 93) { this.p++; return a; }
          if (this.p >= b.length) throw fail('Lista sin cerrar');
          a.push(this.value());
        }
      }
      if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) {
        const w = this.word();
        const v = parseFloat(w);
        if (!Number.isFinite(v)) return 0;
        if (/^\d+$/.test(w)) { // ¿es «n g R»?
          const save = this.p;
          this.skip();
          const s2 = this.p;
          const w2 = this.word();
          if (/^\d+$/.test(w2) && this.p > s2) {
            this.skip();
            if (this.b[this.p] === 82 && this.isAt('R')) { this.p++; return new Ref(v, +w2); }
          }
          this.p = save;
        }
        return v;
      }
      if (c === 41 || c === 62 || c === 93 || c === 125 || c === 123) { this.p++; return this.value(); } // basura suelta
      const w = this.word();
      if (!w) { this.p++; return this.value(); }
      if (w === 'true') return true;
      if (w === 'false') return false;
      if (w === 'null') return null;
      return new Kw(w);
    }
  }

  const indexOf = (b, str, from = 0, to = b.length) => {
    const c0 = str.charCodeAt(0);
    outer: for (let i = from; i <= to - str.length; i++) {
      if (b[i] !== c0) continue;
      for (let j = 1; j < str.length; j++) if (b[i + j] !== str.charCodeAt(j)) continue outer;
      return i;
    }
    return -1;
  };
  const lastIndexOf = (b, str, from = b.length - str.length) => {
    for (let i = from; i >= 0; i--) {
      let ok = true;
      for (let j = 0; j < str.length && ok; j++) ok = b[i + j] === str.charCodeAt(j);
      if (ok) return i;
    }
    return -1;
  };

  // ---------- Descompresión (solo para las tablas y los objetos comprimidos) ----------
  async function inflateWith(format, data) {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    writer.write(data).catch(() => {});
    writer.close().catch(() => {});
    const reader = ds.readable.getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
    } catch (e) {
      if (!size) throw e; // datos de más al final: vale con lo leído
    }
    const out = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }
  async function inflate(data) {
    try { return await inflateWith('deflate', data); } catch (_) { return inflateWith('deflate-raw', data); }
  }
  const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  function unpredict(data, parms) {
    const pred = parms?.get('Predictor') || 1;
    if (pred < 10) return data;
    const cols = (parms.get('Columns') || 1) * (parms.get('Colors') || 1) * ((parms.get('BitsPerComponent') || 8) / 8);
    const bpp = Math.max(1, Math.ceil((parms.get('Colors') || 1) * (parms.get('BitsPerComponent') || 8) / 8));
    const rows = Math.floor(data.length / (cols + 1));
    const out = new Uint8Array(rows * cols);
    let prev = new Uint8Array(cols);
    for (let r = 0; r < rows; r++) {
      const type = data[r * (cols + 1)];
      const row = out.subarray(r * cols, (r + 1) * cols);
      for (let i = 0; i < cols; i++) {
        const x = data[r * (cols + 1) + 1 + i];
        const a = i >= bpp ? row[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        let v = x;
        if (type === 1) v = x + a;
        else if (type === 2) v = x + up;
        else if (type === 3) v = x + ((a + up) >> 1);
        else if (type === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
        row[i] = v & 255;
      }
      prev = row;
    }
    return out;
  }
  async function decode(stream) {
    const filters = asList(stream.dict.get('Filter')).map((f) => f.s);
    const parms = asList(stream.dict.get('DecodeParms') ?? stream.dict.get('DP'));
    let data = stream.data;
    for (let i = 0; i < filters.length; i++) {
      if (filters[i] !== 'FlateDecode' && filters[i] !== 'Fl') throw fail(`Filtro no admitido: ${filters[i]}`);
      data = unpredict(await inflate(data), parms[i] instanceof Map ? parms[i] : null);
    }
    return data;
  }

  // ---------- Documento ----------
  class Doc {
    constructor(bytes) {
      this.b = bytes;
      this.xref = new Map(); // n -> { off, g } | { stm, idx } | null (libre)
      this.trailer = new Map();
      this.cache = new Map();
      this.objStms = new Map();
      this.fromStm = new Set();
      this.pages = [];
      const m = /%PDF-(\d\.\d)/.exec(latin1(bytes, 0, Math.min(1024, bytes.length)));
      this.version = m ? m[1] : '1.7';
    }

    setEntry(n, e) { if (!this.xref.has(n)) this.xref.set(n, e); }
    mergeTrailer(d) { for (const [k, v] of d) if (!this.trailer.has(k)) this.trailer.set(k, v); }

    async readXref() {
      const b = this.b;
      const sx = lastIndexOf(b, 'startxref', b.length - 9);
      if (sx < 0) throw fail('Sin startxref');
      const lx = new Lexer(b, sx + 9);
      let off = lx.value();
      const seen = new Set();
      while (typeof off === 'number' && !seen.has(off)) {
        seen.add(off);
        if (off <= 0 || off >= b.length) throw fail('Tabla fuera del archivo');
        const l = new Lexer(b, off);
        l.skip();
        let dict;
        if (l.isAt('xref')) {
          l.p += 4;
          for (;;) {
            l.skip();
            if (l.isAt('trailer')) { l.p += 7; break; }
            const start = l.value(), count = l.value();
            if (typeof start !== 'number' || typeof count !== 'number') throw fail('Tabla rota');
            for (let i = 0; i < count; i++) {
              const o = l.value(), g = l.value(), t = l.value();
              if (!(t instanceof Kw)) throw fail('Entrada rota');
              this.setEntry(start + i, t.s === 'n' && o > 0 ? { off: o, g } : null);
            }
          }
          dict = l.value();
          if (!(dict instanceof Map)) throw fail('Trailer roto');
          const xs = dict.get('XRefStm');
          if (typeof xs === 'number') await this.readXrefStream(xs);
        } else {
          dict = await this.readXrefStream(off);
        }
        this.mergeTrailer(dict);
        off = dict.get('Prev');
      }
    }

    async readXrefStream(off) {
      const s = this.parseAt(off).value;
      if (!(s instanceof Stream) || s.dict.get('Type')?.s !== 'XRef') throw fail('No es una tabla');
      const data = await decode(s);
      const w = s.dict.get('W');
      const idx = s.dict.get('Index') || [0, s.dict.get('Size')];
      const rowLen = w[0] + w[1] + w[2];
      let p = 0;
      const field = (len, def) => { if (!len) return def; let v = 0; for (let i = 0; i < len; i++) v = v * 256 + data[p++]; return v; };
      for (let k = 0; k < idx.length; k += 2) {
        for (let i = 0; i < idx[k + 1] && p + rowLen <= data.length; i++) {
          const t = field(w[0], 1), f2 = field(w[1], 0), f3 = field(w[2], 0);
          const n = idx[k] + i;
          if (t === 1) this.setEntry(n, f2 > 0 ? { off: f2, g: f3 } : null);
          else if (t === 2) this.setEntry(n, { stm: f2, idx: f3 });
          else this.setEntry(n, null);
        }
      }
      return s.dict;
    }

    // Si la tabla está rota: buscar «n g obj» por todo el archivo
    async rebuild() {
      this.xref = new Map();
      this.trailer = new Map();
      this.cache = new Map();
      const b = this.b;
      const text = latin1(b, 0, b.length);
      const re = /(\d+)[ \t\r\n\f\0]+(\d+)[ \t\r\n\f\0]+obj\b/g;
      const found = new Map();
      for (let m; (m = re.exec(text));) found.set(+m[1], { off: m.index, g: +m[2] });
      this.xref = found;
      let tp = text.lastIndexOf('trailer');
      while (tp >= 0) {
        try {
          const d = new Lexer(b, tp + 7).value();
          if (d instanceof Map) this.mergeTrailer(d);
        } catch (_) { /* sigue con el anterior */ }
        tp = tp ? text.lastIndexOf('trailer', tp - 1) : -1;
      }
      for (const n of [...found.keys()]) {
        let v;
        try { v = this.get(n); } catch (_) { continue; }
        if (!(v instanceof Stream)) {
          if (v instanceof Map && v.get('Type')?.s === 'Catalog' && !this.trailer.has('Root')) this.trailer.set('Root', new Ref(n, found.get(n).g));
          continue;
        }
        const type = v.dict.get('Type')?.s;
        if (type === 'XRef') this.mergeTrailer(new Map([...v.dict].filter(([k]) => ['Root', 'Encrypt', 'ID', 'Info'].includes(k))));
        if (type === 'ObjStm') {
          try {
            const { nums } = await this.loadObjStm(n);
            nums.forEach((num, i) => { if (!found.has(num)) found.set(num, { stm: n, idx: i }); });
          } catch (_) { /* objeto comprimido ilegible */ }
        }
      }
      for (const [n, v] of found) {
        if (!this.trailer.has('Root') && v.stm != null) {
          try { const o = this.get(n); if (o instanceof Map && o.get('Type')?.s === 'Catalog') this.trailer.set('Root', new Ref(n, 0)); } catch (_) { /* nada */ }
        }
      }
    }

    async loadObjStm(n) {
      if (this.objStms.has(n)) return this.objStms.get(n);
      const s = this.get(n);
      if (!(s instanceof Stream)) throw fail('Objeto comprimido roto');
      const data = await decode(s);
      const count = s.dict.get('N'), first = s.dict.get('First');
      const l = new Lexer(data);
      const nums = [], offs = [];
      for (let i = 0; i < count; i++) { nums.push(l.value()); offs.push(l.value()); }
      const entry = { data, first, nums, offs };
      this.objStms.set(n, entry);
      return entry;
    }

    async preload() {
      const stms = new Set();
      for (const e of this.xref.values()) if (e && e.stm != null) stms.add(e.stm);
      for (const n of stms) {
        try { await this.loadObjStm(n); } catch (_) { /* sus objetos quedarán sin leer */ }
      }
    }

    parseAt(off) {
      const l = new Lexer(this.b, off);
      const n = l.value(), g = l.value(), kw = l.value();
      if (typeof n !== 'number' || !(kw instanceof Kw) || kw.s !== 'obj') throw fail('Objeto no encontrado');
      let value = l.value();
      l.skip();
      if (value instanceof Map && l.isAt('stream')) {
        let p = l.p + 6;
        if (this.b[p] === 13) p++;
        if (this.b[p] === 10) p++;
        let len = value.get('Length');
        if (len instanceof Ref) { try { len = this.get(len.n); } catch (_) { len = -1; } }
        let end = typeof len === 'number' && len >= 0 ? p + len : -1;
        if (end < 0 || end > this.b.length || indexOf(this.b, 'endstream', end, Math.min(this.b.length, end + 40)) < 0) {
          end = indexOf(this.b, 'endstream', p);
          if (end < 0) throw fail('Contenido sin cerrar');
          if (this.b[end - 1] === 10) end--;
          if (this.b[end - 1] === 13) end--;
        }
        value = new Stream(value, this.b.subarray(p, end));
      }
      return { n, g, value };
    }

    get(n) {
      if (this.cache.has(n)) return this.cache.get(n);
      const e = this.xref.get(n);
      let v = null;
      if (e && e.off != null) {
        const o = this.parseAt(e.off);
        if (o.n !== n) throw fail('Tabla desfasada');
        v = o.value;
      } else if (e && e.stm != null) {
        const s = this.objStms.get(e.stm);
        if (s) {
          let i = s.nums[e.idx] === n ? e.idx : s.nums.indexOf(n);
          if (i >= 0) { v = new Lexer(s.data, s.first + s.offs[i]).value(); this.fromStm.add(n); }
        }
      }
      this.cache.set(n, v);
      return v;
    }
    resolve(v) { return v instanceof Ref ? this.get(v.n) : v; }

    readPages() {
      const root = this.resolve(this.trailer.get('Root'));
      if (!(root instanceof Map)) throw fail('Sin catálogo');
      const pages = [];
      const seen = new Set();
      const walk = (ref, inh) => {
        if (!(ref instanceof Ref) || seen.has(ref.n)) return;
        seen.add(ref.n);
        const node = this.get(ref.n);
        if (!(node instanceof Map)) return;
        const next = { ...inh };
        for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (node.has(k)) next[k] = node.get(k);
        const kids = this.resolve(node.get('Kids'));
        if (node.get('Type')?.s === 'Pages' || (Array.isArray(kids) && node.get('Type')?.s !== 'Page')) {
          for (const k of asList(kids)) walk(k, next);
        } else {
          pages.push({ ref, dict: node, inh: next });
        }
      };
      walk(root.get('Pages'), {});
      if (!pages.length) throw fail('Sin páginas');
      this.pages = pages;
    }

    get encrypted() { return this.trailer.has('Encrypt'); }

    // PDF nuevo con las páginas indicadas (índices desde 0), en ese orden
    extract(indices, title = '') {
      const enc = this.encrypted;
      const pageNums = new Set(this.pages.map((p) => p.ref.n));
      const chosen = indices.map((i) => this.pages[i]);
      const chosenNums = new Set(chosen.map((p) => p.ref.n));
      const objs = new Map(); // n viejo -> valor
      const gens = new Map();
      const todo = [];
      const add = (v) => {
        if (v instanceof Ref) {
          if (objs.has(v.n) || (pageNums.has(v.n) && !chosenNums.has(v.n))) return;
          let o;
          try { o = this.get(v.n); } catch (_) { o = null; }
          objs.set(v.n, o);
          gens.set(v.n, this.xref.get(v.n)?.g || 0);
          todo.push(o);
        } else if (Array.isArray(v)) v.forEach(add);
        else if (v instanceof Map) v.forEach(add);
        else if (v instanceof Stream) v.dict.forEach(add);
      };
      // Las páginas se copian con lo heredado de sus padres y apuntando al nuevo árbol
      for (const p of chosen) {
        const d = new Map(p.dict);
        d.delete('Parent');
        d.delete('B'); // hilos de artículos: apuntan a otras páginas
        for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (!d.has(k) && p.inh[k] !== undefined) d.set(k, p.inh[k]);
        objs.set(p.ref.n, d);
        gens.set(p.ref.n, p.ref.g);
        d.forEach(add);
      }
      if (enc) add(this.trailer.get('Encrypt'));
      while (todo.length) add(todo.pop());
      if (enc && [...objs.keys()].some((n) => this.fromStm.has(n))) throw fail('PDF protegido con objetos comprimidos', 'encrypted');

      // Numeración: si está protegido se conservan los números (el cifrado depende de ellos)
      const map = new Map();
      let next = 1;
      if (enc) { for (const n of objs.keys()) map.set(n, n); next = Math.max(0, ...objs.keys()) + 1; } else {
        [...objs.keys()].sort((a, b) => a - b).forEach((n) => map.set(n, next++));
      }
      const pagesN = next++, catN = next++;
      const infoN = enc ? 0 : next++;

      const w = new Writer();
      w.str(`%PDF-${this.version}\n%âãÏÓ\n`);
      const offsets = new Map();
      const ser = (v) => {
        if (v === null || v === undefined) w.str('null');
        else if (v === true || v === false) w.str(String(v));
        else if (typeof v === 'number') w.str(fmtNum(v));
        else if (v instanceof Name) w.str(`/${encName(v.s)}`);
        else if (v instanceof Raw) w.bytes(v.b);
        else if (v instanceof Ref) w.str(map.has(v.n) ? `${map.get(v.n)} ${enc ? gens.get(v.n) : 0} R` : 'null');
        else if (v instanceof Kw) w.str(v.s);
        else if (Array.isArray(v)) { w.str('['); v.forEach((x, i) => { if (i) w.str(' '); ser(x); }); w.str(']'); }
        else if (v instanceof Map) { w.str('<<'); for (const [k, x] of v) { w.str(`/${encName(k)} `); ser(x); w.str('\n'); } w.str('>>'); }
        else w.str('null');
      };
      const emit = (n, g, v) => {
        offsets.set(n, { off: w.size, g });
        w.str(`${n} ${g} obj\n`);
        if (v instanceof Stream) {
          const d = new Map(v.dict);
          d.set('Length', v.data.length);
          ser(d);
          w.str('\nstream\n');
          w.bytes(v.data);
          w.str('\nendstream');
        } else ser(v);
        w.str('\nendobj\n');
      };
      const pageRefs = chosen.map((p) => new Ref(p.ref.n, p.ref.g));
      for (const p of chosen) objs.get(p.ref.n).set('Parent', new Kw(`${pagesN} 0 R`));
      for (const [n, v] of objs) emit(map.get(n), enc ? gens.get(n) : 0, v);
      emit(pagesN, 0, new Map([['Type', new Name('Pages')], ['Kids', pageRefs], ['Count', chosen.length]]));
      emit(catN, 0, new Map([['Type', new Name('Catalog')], ['Pages', new Kw(`${pagesN} 0 R`)]]));
      if (infoN) {
        const info = new Map([['Producer', new Raw(textString('SplitCTRL'))]]);
        if (title) info.set('Title', new Raw(textString(title)));
        emit(infoN, 0, info);
      }
      const size = next;
      const xrefAt = w.size;
      w.str(`xref\n0 ${size}\n0000000000 65535 f \n`);
      for (let n = 1; n < size; n++) {
        const o = offsets.get(n);
        w.str(o ? `${String(o.off).padStart(10, '0')} ${String(o.g).padStart(5, '0')} n \n` : '0000000000 65535 f \n');
      }
      const trailer = new Map([['Size', size], ['Root', new Kw(`${catN} 0 R`)]]);
      if (infoN) trailer.set('Info', new Kw(`${infoN} 0 R`));
      if (enc) trailer.set('Encrypt', this.trailer.get('Encrypt'));
      if (this.trailer.get('ID')) trailer.set('ID', this.trailer.get('ID'));
      w.str('trailer\n');
      ser(trailer);
      w.str(`\nstartxref\n${xrefAt}\n%%EOF\n`);
      return w.done();
    }
  }

  const fmtNum = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '').replace(/^(-?)0\./, '$1.'));
  const encName = (s) => s.replace(/[^\x21-\x7e]|[#()<>[\]{}/%]/g, (c) => `#${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
  // Texto para metadatos: UTF-16BE con BOM, en hexadecimal (vale para cualquier carácter)
  function textString(s) {
    let hex = '<FEFF';
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c > 0xffff) { const v = c - 0x10000; hex += (0xd800 + (v >> 10)).toString(16).padStart(4, '0') + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0'); } else hex += c.toString(16).padStart(4, '0');
    }
    hex += '>';
    return Uint8Array.from(hex, (c) => c.charCodeAt(0));
  }

  class Writer {
    constructor() { this.parts = []; this.size = 0; }
    str(s) { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; this.bytes(u); }
    bytes(u) { this.parts.push(u); this.size += u.length; }
    done() { const out = new Uint8Array(this.size); let o = 0; for (const p of this.parts) { out.set(p, o); o += p.length; } return out; }
  }

  async function open(bytes) {
    const doc = new Doc(bytes);
    try {
      await doc.readXref();
      await doc.preload();
      doc.readPages();
    } catch (_) {
      await doc.rebuild();
      await doc.preload();
      doc.readPages();
    }
    return doc;
  }

  // PDF hecho de imágenes JPEG (una por página): para PDF protegidos que no se pueden copiar tal cual
  function imagesToPdf(pages, title = '') {
    const w = new Writer();
    const offsets = [];
    const obj = (fn) => { offsets.push(w.size); w.str(`${offsets.length} 0 obj\n`); fn(); w.str('\nendobj\n'); };
    w.str('%PDF-1.4\n%âãÏÓ\n');
    const n = pages.length;
    // 1 catálogo, 2 páginas, 3 info; luego por página: página, contenido, imagen
    const kids = pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
    obj(() => w.str('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(() => w.str(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
    obj(() => { w.str('<< /Producer '); w.bytes(textString('SplitCTRL')); if (title) { w.str(' /Title '); w.bytes(textString(title)); } w.str(' >>'); });
    pages.forEach((p, i) => {
      const base = 4 + i * 3;
      const W = fmtNum(+p.width.toFixed(2)), H = fmtNum(+p.height.toFixed(2));
      const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(() => w.str(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${base + 2} 0 R >> >> /Contents ${base + 1} 0 R >>`));
      obj(() => w.str(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
      obj(() => {
        w.str(`<< /Type /XObject /Subtype /Image /Width ${p.px} /Height ${p.py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
        w.bytes(p.jpeg);
        w.str('\nendstream');
      });
    });
    const xrefAt = w.size;
    w.str(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
    offsets.forEach((o) => w.str(`${String(o).padStart(10, '0')} 00000 n \n`));
    w.str(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);
    return w.done();
  }

  return { open, imagesToPdf };
})();
