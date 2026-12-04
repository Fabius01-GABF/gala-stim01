/**
 * Générateur de QR Code autonome (mode octet, correction d'erreur niveau M, versions 1 à 6).
 * Produit un SVG net sans aucune requête réseau ni dépendance externe.
 */

// Table GF(256) pour Reed-Solomon (polynôme primitif 0x11d)
const EXP_TABLE = new Uint8Array(512);
const LOG_TABLE = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP_TABLE[i] = x;
    EXP_TABLE[i + 255] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP_TABLE[LOG_TABLE[a] + LOG_TABLE[b]];
}

function buildRsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const factor = [1, EXP_TABLE[i]];
    const next = new Array(poly.length + 1).fill(0);
    for (let a = 0; a < poly.length; a += 1) {
      for (let b = 0; b < factor.length; b += 1) {
        next[a + b] ^= gfMul(poly[a], factor[b]);
      }
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data, ecCount) {
  const gen = buildRsGenerator(ecCount);
  const res = new Array(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i += 1) res[i] = data[i];
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Paramètres QR niveau M (versions 1 à 6) : [totalCodewords, ecPerBlock, blocks]
const QR_VERSIONS_M = {
  1: { size: 21, total: 26, ecPerBlock: 10, blocks: [16], align: [] },
  2: { size: 25, total: 44, ecPerBlock: 16, blocks: [28], align: [6, 18] },
  3: { size: 29, total: 70, ecPerBlock: 26, blocks: [44], align: [6, 22] },
  4: { size: 33, total: 100, ecPerBlock: 18, blocks: [32, 32], align: [6, 26] },
  5: { size: 37, total: 134, ecPerBlock: 24, blocks: [43, 43], align: [6, 30] },
  6: { size: 41, total: 172, ecPerBlock: 16, blocks: [27, 27, 27, 27], align: [6, 20, 34] },
};

// Chaînes de format précalculées (niveau M = 00, masque 0..7) avec BCH + XOR 0x5412
const FORMAT_BITS_M = [
  0x5412 ^ 0x0000, // mask 0: 0x5412 -> calcul exact via BCH ci-dessous
];

function computeFormatBits(mask) {
  const data = (0b00 << 3) | mask; // ECC M = 00
  let d = data << 10;
  const g = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((d >> i) & 1) {
      d ^= g << (i - 10);
    }
  }
  return ((data << 10) | d) ^ 0b101010000010010;
}

function chooseVersion(byteLen) {
  for (let v = 1; v <= 6; v += 1) {
    const spec = QR_VERSIONS_M[v];
    const dataBytes = spec.blocks.reduce((a, b) => a + b, 0);
    const maxPayload = dataBytes - 2; // mode (4 bits) + len (8 bits) = 12 bits + 4 bits terminator
    if (byteLen <= maxPayload) return v;
  }
  return 6;
}

function encodeDataCodewords(bytes, version) {
  const spec = QR_VERSIONS_M[version];
  const totalData = spec.blocks.reduce((a, b) => a + b, 0);
  const clipped = bytes.slice(0, Math.max(0, totalData - 2));

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Mode Byte
  pushBits(clipped.length, 8);
  for (let i = 0; i < clipped.length; i += 1) {
    pushBits(clipped[i], 8);
  }

  const maxBits = totalData * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k += 1) b = (b << 1) | bits[i + k];
    codewords.push(b);
  }

  let padToggle = 0;
  while (codewords.length < totalData) {
    codewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle += 1;
  }

  // Découpage en blocs et entrelacement
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  spec.blocks.forEach((len) => {
    const slice = codewords.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(computeRsEcc(slice, spec.ecPerBlock));
  });

  const interleaved = [];
  const maxBlockLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxBlockLen; i += 1) {
    dataBlocks.forEach((blk) => {
      if (i < blk.length) interleaved.push(blk[i]);
    });
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    ecBlocks.forEach((blk) => {
      if (i < blk.length) interleaved.push(blk[i]);
    });
  }
  return interleaved;
}

function buildMatrix(version, codewords, maskId) {
  const spec = QR_VERSIONS_M[version];
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setModule = (r, c, val, isReserved = true) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = val ? 1 : 0;
    if (isReserved) reserved[r][c] = 1;
  };

  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, inOuter && (onBorder || inCenter) ? 1 : 0, true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Motifs de synchronisation
  for (let i = 8; i < n - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    setModule(6, i, bit, true);
    setModule(i, 6, bit, true);
  }

  // Motifs d'alignement (en évitant les 3 coins des finder patterns)
  if (spec.align.length >= 2) {
    for (let i = 0; i < spec.align.length; i += 1) {
      for (let j = 0; j < spec.align.length; j += 1) {
        const cr = spec.align[i];
        const cc = spec.align[j];
        if ((cr === 6 && cc === 6) || (cr === 6 && cc >= n - 8) || (cr >= n - 8 && cc === 6)) {
          continue;
        }
        for (let r = -2; r <= 2; r += 1) {
          for (let c = -2; c <= 2; c += 1) {
            const val = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0) ? 1 : 0;
            setModule(cr + r, cc + c, val, true);
          }
        }
      }
    }
  }

  // Dark module
  setModule(n - 8, 8, 1, true);

  // Réserver zones de format
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][n - 1 - i] = 1;
    if (i < 7) reserved[n - 1 - i][8] = 1;
  }

  // Placement des bits de données en zigzag
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let dir = -1;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let rowOffset = 0; rowOffset < n; rowOffset += 1) {
      const row = dir === -1 ? n - 1 - rowOffset : rowOffset;
      for (let cShift = 0; cShift < 2; cShift += 1) {
        const c = col - cShift;
        if (reserved[row][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          const byteVal = codewords[bitIdx >> 3];
          bit = (byteVal >> (7 - (bitIdx & 7))) & 1;
          bitIdx += 1;
        }
        const masked = shouldInvert(maskId, row, c) ? bit ^ 1 : bit;
        grid[row][c] = masked;
      }
    }
    dir = -dir;
  }

  // Écriture des bits de format
  const fmt = computeFormatBits(maskId);
  for (let i = 0; i < 15; i += 1) {
    const bit = (fmt >> i) & 1;
    // Verticalement près du coin haut-gauche / bas-gauche
    if (i < 6) grid[i][8] = bit;
    else if (i < 8) grid[i + 1][8] = bit;
    else grid[n - 15 + i][8] = bit;

    // Horizontalement près du coin haut-droit / haut-gauche
    if (i < 8) grid[8][n - 1 - i] = bit;
    else if (i < 9) grid[8][15 - i] = bit;
    else grid[8][14 - i] = bit;
  }

  return grid;
}

function shouldInvert(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function scorePenalty(grid) {
  const n = grid.length;
  let penalty = 0;

  for (let r = 0; r < n; r += 1) {
    let runColor = grid[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = grid[r][c];
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < n; c += 1) {
    let runColor = grid[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = grid[r][c];
        runLen = 1;
      }
    }
  }
  return penalty;
}

/**
 * Génère la matrice QR (tableau 2D de 0/1) pour une chaîne donnée.
 * @param {string} text
 * @returns {number[][]}
 */
export function generateQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const version = chooseVersion(bytes.length);
  const codewords = encodeDataCodewords(bytes, version);

  let bestGrid = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const g = buildMatrix(version, codewords, mask);
    const s = scorePenalty(g);
    if (s < bestScore) {
      bestScore = s;
      bestGrid = g;
    }
  }
  return bestGrid;
}

/**
 * Génère un SVG accessible et net d'un QR code avec marge calme (quiet zone).
 * @param {string} text
 * @param {object} [options]
 * @param {string} [options.fg='#1E0804']
 * @param {string} [options.bg='#FFFFFF']
 * @param {string} [options.ariaLabel='QR Code du ticket']
 * @returns {string}
 */
export function renderQrSvg(text, options = {}) {
  const fg = options.fg || '#1E0804';
  const bg = options.bg || '#FFFFFF';
  const ariaLabel = options.ariaLabel || 'QR Code du ticket';
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const quiet = 3;
  const total = n + quiet * 2;

  let rects = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r][c] === 1) {
        rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
      }
    }
  }

  return `<svg viewBox="0 0 ${total} ${total}" role="img" aria-label="${ariaLabel.replaceAll('"', '&quot;')}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><g fill="${fg}">${rects}</g></svg>`;
}
