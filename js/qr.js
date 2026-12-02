/* ==========================================================================
   js/qr.js - Zero-dependency lightweight QR Code generator (Byte mode, EC-L)
   Renders crisp SVG QR codes for Tizen TV screen without external deps.
   ========================================================================== */
(function (global) {
  'use strict';

  // Reed-Solomon GF(256) with primitive polynomial 0x11d
  var EXP = new Array(512);
  var LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) {
      EXP[j] = EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    var poly = [1];
    for (var i = 0; i < ecCount; i++) {
      var next = new Array(poly.length + 1);
      for (var k = 0; k < next.length; k++) next[k] = 0;
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    var gen = rsGeneratorPoly(ecCount);
    var res = data.slice();
    for (var i = 0; i < ecCount; i++) res.push(0);
    for (var j = 0; j < data.length; j++) {
      var coef = res[j];
      if (coef !== 0) {
        for (var k = 0; k < gen.length; k++) {
          res[j + k] ^= gfMul(gen[k], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version table for Error Correction Level L (byte mode):
  // [version, totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksG2, dataPerBlockG2, alignCoords]
  var VERSIONS = [
    null,
    [1, 26, 7, 1, 19, 0, 0, []],
    [2, 44, 10, 1, 34, 0, 0, [6, 18]],
    [3, 70, 15, 1, 55, 0, 0, [6, 22]],
    [4, 100, 20, 1, 80, 0, 0, [6, 26]],
    [5, 134, 26, 1, 108, 0, 0, [6, 30]],
    [6, 172, 18, 2, 68, 0, 0, [6, 34]],
    [7, 196, 20, 2, 78, 0, 0, [6, 22, 38]],
    [8, 242, 24, 2, 97, 0, 0, [6, 24, 42]],
    [9, 292, 30, 2, 116, 0, 0, [6, 26, 46]],
    [10, 346, 18, 2, 68, 2, 69, [6, 28, 50]]
  ];

  function toUtf8Bytes(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        bytes.push(c);
      } else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function pickVersion(byteLen) {
    for (var v = 1; v < VERSIONS.length; v++) {
      var info = VERSIONS[v];
      var dataCap = info[3] * info[4] + info[5] * info[6];
      var headerBits = 4 + (v <= 9 ? 8 : 16);
      if (headerBits + byteLen * 8 <= dataCap * 8) {
        return v;
      }
    }
    return 10;
  }

  function buildMatrix(text) {
    var bytes = toUtf8Bytes(String(text || ''));
    var v = pickVersion(bytes.length);
    var info = VERSIONS[v];
    var dataCap = info[3] * info[4] + info[5] * info[6];
    var maxBytes = dataCap - (v <= 9 ? 2 : 3);
    if (bytes.length > maxBytes) {
      bytes = bytes.slice(0, maxBytes);
    }

    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    // Byte mode indicator 0100
    pushBits(4, 4);
    pushBits(bytes.length, v <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    // Terminator
    for (var t = 0; t < 4 && bits.length < dataCap * 8; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var padIdx = 0;
    while (bits.length < dataCap * 8) {
      pushBits(padIdx % 2 === 0 ? 0xec : 0x11, 8);
      padIdx++;
    }

    var dataCodewords = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byteVal = 0;
      for (var k = 0; k < 8; k++) byteVal = (byteVal << 1) | bits[b + k];
      dataCodewords.push(byteVal);
    }

    // Split into blocks and compute EC
    var ecCount = info[2];
    var blocks = [];
    var ecBlocks = [];
    var offset = 0;
    for (var g1 = 0; g1 < info[3]; g1++) {
      var blk1 = dataCodewords.slice(offset, offset + info[4]);
      offset += info[4];
      blocks.push(blk1);
      ecBlocks.push(rsEncode(blk1, ecCount));
    }
    for (var g2 = 0; g2 < info[5]; g2++) {
      var blk2 = dataCodewords.slice(offset, offset + info[6]);
      offset += info[6];
      blocks.push(blk2);
      ecBlocks.push(rsEncode(blk2, ecCount));
    }

    var finalCodewords = [];
    var maxDataLen = Math.max(info[4], info[6]);
    for (var d = 0; d < maxDataLen; d++) {
      for (var bi = 0; bi < blocks.length; bi++) {
        if (d < blocks[bi].length) finalCodewords.push(blocks[bi][d]);
      }
    }
    for (var e = 0; e < ecCount; e++) {
      for (var ei = 0; ei < ecBlocks.length; ei++) {
        finalCodewords.push(ecBlocks[ei][e]);
      }
    }

    var size = v * 4 + 17;
    var mat = new Array(size);
    var reserved = new Array(size);
    for (var r = 0; r < size; r++) {
      mat[r] = new Array(size);
      reserved[r] = new Array(size);
      for (var c = 0; c < size; c++) {
        mat[r][c] = 0;
        reserved[r][c] = false;
      }
    }

    function setMod(r, c, val, res) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      if (res) reserved[r][c] = true;
    }

    function drawFinder(row, col) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = row + dr;
          var cc = col + dc;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          var inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          var inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setMod(rr, cc, inOuter && (onBorder || inCenter), true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (var i2 = 8; i2 < size - 8; i2++) {
      setMod(6, i2, i2 % 2 === 0, true);
      setMod(i2, 6, i2 % 2 === 0, true);
    }

    // Alignment patterns
    var coords = info[7];
    for (var ai = 0; ai < coords.length; ai++) {
      for (var aj = 0; aj < coords.length; aj++) {
        var ar = coords[ai];
        var ac = coords[aj];
        if (reserved[ar][ac]) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            var dark = Math.abs(dr2) === 2 || Math.abs(dc2) === 2 || (dr2 === 0 && dc2 === 0);
            setMod(ar + dr2, ac + dc2, dark, true);
          }
        }
      }
    }

    // Reserve format info + dark module
    for (var fi = 0; fi < 9; fi++) {
      if (fi !== 6) {
        reserved[8][fi] = true;
        reserved[fi][8] = true;
      }
    }
    for (var fi2 = size - 8; fi2 < size; fi2++) {
      reserved[8][fi2] = true;
      reserved[fi2][8] = true;
    }
    setMod(4 * v + 9, 8, 1, true);

    // Place data bits (zigzag)
    var bitIdx = 0;
    var totalBits = finalCodewords.length * 8;
    var upward = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = upward ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var cc2 = col - dx;
          if (!reserved[row][cc2]) {
            var bit = 0;
            if (bitIdx < totalBits) {
              var cw = finalCodewords[bitIdx >> 3];
              bit = (cw >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            // Mask pattern 0: (row + col) % 2 === 0
            if ((row + cc2) % 2 === 0) bit ^= 1;
            mat[row][cc2] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Format info for EC-L (01) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x77c4
    var fmtBits = 0x77c4;
    for (var f = 0; f < 15; f++) {
      var fBit = (fmtBits >> f) & 1;
      if (f < 6) setMod(f, 8, fBit, true);
      else if (f < 8) setMod(f + 1, 8, fBit, true);
      else setMod(size - 15 + f, 8, fBit, true);

      if (f < 8) setMod(8, size - 1 - f, fBit, true);
      else if (f < 9) setMod(8, 15 - f, fBit, true);
      else setMod(8, 14 - f, fBit, true);
    }

    return mat;
  }

  function createSvgString(text, options) {
    var opts = options || {};
    var sizePx = opts.size || 180;
    var fg = opts.fg || '#0B0F17';
    var bg = opts.bg || '#FFFFFF';
    var margin = typeof opts.margin === 'number' ? opts.margin : 2;
    var mat = buildMatrix(text);
    var n = mat.length;
    var total = n + margin * 2;
    var parts = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" width="' + sizePx + '" height="' + sizePx + '" shape-rendering="crispEdges">',
      '<rect width="' + total + '" height="' + total + '" fill="' + bg + '" rx="1.5"/>',
      '<path fill="' + fg + '" d="'
    ];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (mat[r][c]) {
          parts.push('M' + (c + margin) + ',' + (r + margin) + 'h1v1h-1z');
        }
      }
    }
    parts.push('"/></svg>');
    return parts.join('');
  }

  function renderToElement(el, text, options) {
    if (!el) return;
    el.innerHTML = createSvgString(text, options);
  }

  var AppQR = {
    createSvgString: createSvgString,
    renderToElement: renderToElement,
    buildMatrix: buildMatrix
  };

  global.AppQR = AppQR;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppQR;
  }
})(typeof window !== 'undefined' ? window : globalThis);
