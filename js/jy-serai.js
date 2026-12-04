/**
 * Générateur d'affiche « J'y serai » — 100 % local dans le navigateur (Phase 3).
 * Aucune photo n'est envoyée sur un serveur.
 */

import SITE_CONFIG from '../config.js';
import { loadContent, escapeHtml } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { getIconSvg } from './icons.js';

// Coordonnées mesurées sur assets/affiches/J_Y_SERAI.jpg (1080 x 1080)
const ZONE = Object.freeze({
  x: 311,
  y: 429,
  w: 510,
  h: 515,
  shadeStartY: 640,
});

const GOLD_BOX = Object.freeze({
  x: 565,
  y: 822,
  w: 360,
  h: 50,
  cx: 745,
  cy: 848,
  padX: 16,
});

const STATE = {
  content: null,
  templateReady: false,
  fgCanvas: null,
  shadeCanvas: null,
  squareCanvas: null,
  exportCanvas: null,
  userCanvas: null,
  zoom: 1,
  offsetX: 0, // -1 à +1
  offsetY: 0, // -1 à +1
  name: '',
  textColor: '#1E0804',
  format: 'square', // 'square' (1080x1080) | 'story' (1080x1920)
  pointers: new Map(),
  lastPinchDist: null,
  lastDragPos: null,
  longPressUrl: null,
};

async function initJySeraiPage() {
  try {
    const content = await loadContent('content.json');
    STATE.content = content;

    initPageLayout(content, {
      activeId: 'jy-serai',
      pageTitle: 'J’y serai',
      transparentHeader: false,
      showBreadcrumb: true,
    });

    renderTips(content);
    initCanvases();
    bindControls();
    await loadPosterTemplate();
    renderFrame();
  } catch {
    showError('Impossible de charger les données du générateur. Rechargez la page.');
  }
}

function initCanvases() {
  STATE.squareCanvas = document.createElement('canvas');
  STATE.squareCanvas.width = SITE_CONFIG.generator.outputSize;
  STATE.squareCanvas.height = SITE_CONFIG.generator.outputSize;

  STATE.exportCanvas = document.getElementById('gen-canvas');
}

function renderTips(content) {
  const tipsList = document.getElementById('gen-tips-list');
  if (!tipsList) return;
  const tips = content?.jySerai?.conseils || [];
  tipsList.innerHTML = tips
    .map(
      (tip) => `
      <li>
        ${getIconSvg('check')}
        <span>${escapeHtml(tip)}</span>
      </li>
    `
    )
    .join('');
}

/* --------------------------------------------------------------------------
   Chargement de l'affiche modèle et précalcul chroma-key + dégradé
   -------------------------------------------------------------------------- */

function loadPosterTemplate() {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        buildChromaLayers(img);
        STATE.templateReady = true;
        resolve();
      } catch (err) {
        showError(
          STATE.content?.jySerai?.erreurs?.modeleIndisponible ||
            'Erreur lors de la préparation du modèle d’affiche.'
        );
        reject(err);
      }
    };
    img.onerror = () => {
      showError(
        STATE.content?.jySerai?.erreurs?.modeleIndisponible ||
          'Le modèle d’affiche n’a pas pu être chargé.'
      );
      reject(new Error('Template load error'));
    };
    img.src = SITE_CONFIG.generator.templatePath;
  });
}

function buildChromaLayers(tplImg) {
  const size = SITE_CONFIG.generator.outputSize;
  const tplCanvas = document.createElement('canvas');
  tplCanvas.width = size;
  tplCanvas.height = size;
  const tctx = tplCanvas.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(tplImg, 0, 0, size, size);

  const imgData = tctx.getImageData(0, 0, size, size);
  const d = imgData.data;

  // 1. Masque de premier plan par dominance du vert dans la zone définie
  for (let y = ZONE.y; y <= ZONE.y + ZONE.h; y += 1) {
    for (let x = ZONE.x; x <= ZONE.x + ZONE.w; x += 1) {
      const idx = (y * size + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];

      // Rectangle doré, textes blancs nets, bordures chaudes restent au premier plan
      if ((r > 120 && r - g > 20) || (b > 170 && r > 170)) {
        continue;
      }

      const domB = g - b;
      const domR = g - r;

      if (domB > 15 && domR > -28) {
        // Opacité progressive en bordure des éléments blancs (badge circulaire, texte contact)
        const fgAlpha = Math.max(0, Math.min(1, (b - 12) / 145));
        if (fgAlpha > 0.05) {
          d[idx + 1] = Math.min(g, Math.round(0.5 * (r + b)) + 12);
        }
        d[idx + 3] = Math.round(fgAlpha * 255);
      }
    }
  }

  const fgCanvas = document.createElement('canvas');
  fgCanvas.width = size;
  fgCanvas.height = size;
  fgCanvas.getContext('2d').putImageData(imgData, 0, 0);

  // 2. Dégradé d'assombrissement en bas de la zone photo (fidèle à l'affiche)
  const shadeCanvas = document.createElement('canvas');
  shadeCanvas.width = size;
  shadeCanvas.height = size;
  const sctx = shadeCanvas.getContext('2d');
  const grad = sctx.createLinearGradient(0, ZONE.shadeStartY, 0, ZONE.y + ZONE.h);
  grad.addColorStop(0, 'rgba(30, 8, 4, 0)');
  grad.addColorStop(0.6, 'rgba(30, 8, 4, 0.42)');
  grad.addColorStop(1, 'rgba(30, 8, 4, 0.84)');
  sctx.fillStyle = grad;
  sctx.fillRect(ZONE.x, ZONE.shadeStartY, ZONE.w, ZONE.y + ZONE.h - ZONE.shadeStartY);

  STATE.fgCanvas = fgCanvas;
  STATE.shadeCanvas = shadeCanvas;
}

/* --------------------------------------------------------------------------
   Importation locale, validation, orientation EXIF et réduction <= 2000 px
   -------------------------------------------------------------------------- */

async function handleImageFile(file) {
  clearError();
  const erreurs = STATE.content?.jySerai?.erreurs || {};

  if (!file) return;

  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const extOk = /\.(jpe?g|png|webp)$/i.test(file.name || '');
  if (!allowedTypes.has(file.type) && !extOk) {
    showError(erreurs.formatInvalide || 'Format non pris en charge. Utilisez JPG, PNG ou WebP.');
    return;
  }

  if (file.size > SITE_CONFIG.generator.maxFileSizeBytes) {
    showError(erreurs.fichierTropLourd || 'L’image dépasse 15 Mo.');
    return;
  }

  try {
    const downscaled = await decodeAndDownscaleLocal(file);
    STATE.userCanvas = downscaled;
    STATE.zoom = 1;
    STATE.offsetX = 0;
    STATE.offsetY = 0;
    syncSlidersFromState();
    updatePhotoLoadedUi(file.name);
    renderFrame();
  } catch {
    showError(erreurs.imageCorrompue || 'Impossible de lire cette image.');
  }
}

async function decodeAndDownscaleLocal(file) {
  const maxDim = SITE_CONFIG.generator.maxInputDimension;

  // Voie moderne : createImageBitmap gère nativement l'orientation EXIF sans double rotation
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      return off;
    } catch {
      // Repli vers HTMLImageElement + lecture EXIF manuelle ci-dessous
    }
  }

  const orientation = await readJpegExifOrientation(file);
  const img = await loadFileAsImage(file);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) throw new Error('Image vide');

  const swapAxes = orientation >= 5 && orientation <= 8;
  const rawW = swapAxes ? natH : natW;
  const rawH = swapAxes ? natW : natH;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));

  const outW = Math.max(1, Math.round(rawW * scale));
  const outH = Math.max(1, Math.round(rawH * scale));
  const drawW = Math.max(1, Math.round(natW * scale));
  const drawH = Math.max(1, Math.round(natH * scale));

  const off = document.createElement('canvas');
  off.width = outW;
  off.height = outH;
  const ctx = off.getContext('2d');

  applyExifTransform(ctx, orientation, outW, outH);
  ctx.drawImage(img, 0, 0, drawW, drawH);
  return off;
}

function loadFileAsImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image corrompue'));
    };
    img.src = url;
  });
}

async function readJpegExifOrientation(file) {
  if (!file.type.includes('jpeg') && !/\.jpe?g$/i.test(file.name || '')) {
    return 1;
  }
  try {
    const slice = file.slice(0, 65536);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return 1;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        if (view.getUint32(offset + 2, false) !== 0x45786966) return 1;
        const little = view.getUint16(offset + 8, false) === 0x4949;
        const tiffStart = offset + 8;
        const firstIfdOffset = view.getUint32(tiffStart + 4, little);
        const dirStart = tiffStart + firstIfdOffset;
        if (dirStart + 2 > view.byteLength) return 1;
        const entries = view.getUint16(dirStart, little);
        for (let i = 0; i < entries; i += 1) {
          const entryOffset = dirStart + 2 + i * 12;
          if (entryOffset + 12 > view.byteLength) break;
          if (view.getUint16(entryOffset, little) === 0x0112) {
            return view.getUint16(entryOffset + 8, little);
          }
        }
        return 1;
      }
      if ((marker & 0xff00) !== 0xff00) break;
      if (offset + 2 > view.byteLength) break;
      offset += view.getUint16(offset, false);
    }
  } catch {
    return 1;
  }
  return 1;
}

function applyExifTransform(ctx, orientation, width, height) {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, width, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, width, height);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, height);
      break;
    default:
      break;
  }
}

/* --------------------------------------------------------------------------
   Rendu complet (Carré 1080x1080 + Option Story 1080x1920)
   -------------------------------------------------------------------------- */

function renderSquarePoster() {
  const canvas = STATE.squareCanvas;
  if (!canvas || !STATE.templateReady) return;
  const ctx = canvas.getContext('2d');
  const size = SITE_CONFIG.generator.outputSize;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#1E0804';
  ctx.fillRect(0, 0, size, size);

  if (STATE.userCanvas) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ZONE.x, ZONE.y, ZONE.w, ZONE.h);
    ctx.clip();

    const uw = STATE.userCanvas.width;
    const uh = STATE.userCanvas.height;
    const baseScale = Math.max(ZONE.w / uw, ZONE.h / uh);
    const scale = baseScale * STATE.zoom;
    const drawW = uw * scale;
    const drawH = uh * scale;

    // Déplacement borné pour toujours couvrir la zone sans bord vide
    const maxPanX = Math.max(0, (drawW - ZONE.w) / 2);
    const maxPanY = Math.max(0, (drawH - ZONE.h) / 2);
    const cx = ZONE.x + ZONE.w / 2 + STATE.offsetX * maxPanX;
    const cy = ZONE.y + ZONE.h / 2 + STATE.offsetY * maxPanY;

    ctx.drawImage(STATE.userCanvas, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.drawImage(STATE.shadeCanvas, 0, 0);
    ctx.restore();
  }

  ctx.drawImage(STATE.fgCanvas, 0, 0);
  drawUserName(ctx);
}

function drawUserName(ctx) {
  const rawName = STATE.name.trim();
  if (!rawName) return;

  const maxWidth = GOLD_BOX.w - GOLD_BOX.padX * 2;
  let fontSize = 29;
  const minFontSize = 12;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = STATE.textColor;

  while (fontSize > minFontSize) {
    ctx.font = `800 ${fontSize}px "Montserrat", system-ui, sans-serif`;
    if (ctx.measureText(rawName).width <= maxWidth) break;
    fontSize -= 1;
  }

  ctx.font = `800 ${fontSize}px "Montserrat", system-ui, sans-serif`;
  if (ctx.measureText(rawName).width <= maxWidth) {
    ctx.fillText(rawName, GOLD_BOX.cx, GOLD_BOX.cy, maxWidth);
  } else {
    // Repli sur deux lignes si un nom très long dépasse encore à 12 px
    const words = rawName.split(/\s+/);
    let line1 = '';
    let line2 = '';
    words.forEach((word) => {
      const test = line1 ? `${line1} ${word}` : word;
      if (!line2 && ctx.measureText(test).width <= maxWidth) {
        line1 = test;
      } else {
        line2 = line2 ? `${line2} ${word}` : word;
      }
    });
    if (!line1) {
      line1 = rawName.slice(0, Math.ceil(rawName.length / 2));
      line2 = rawName.slice(Math.ceil(rawName.length / 2));
    }
    ctx.fillText(line1, GOLD_BOX.cx, GOLD_BOX.cy - fontSize * 0.62, maxWidth);
    ctx.fillText(line2, GOLD_BOX.cx, GOLD_BOX.cy + fontSize * 0.62, maxWidth);
  }
  ctx.restore();
}

function renderFrame() {
  if (!STATE.templateReady || !STATE.exportCanvas) return;
  renderSquarePoster();

  const out = STATE.exportCanvas;
  const ctx = out.getContext('2d');

  if (STATE.format === 'story') {
    const sw = SITE_CONFIG.generator.storyWidth;
    const sh = SITE_CONFIG.generator.storyHeight;
    if (out.width !== sw || out.height !== sh) {
      out.width = sw;
      out.height = sh;
    }
    out.classList.add('gen-canvas--story');

    // Fond bordeaux dégradé + filets géométriques
    const bgGrad = ctx.createLinearGradient(0, 0, 0, sh);
    bgGrad.addColorStop(0, '#1E0804');
    bgGrad.addColorStop(0.5, '#2C120B');
    bgGrad.addColorStop(1, '#1E0804');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, sw, sh);

    ctx.strokeStyle = 'rgba(245, 166, 35, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, sw - 72, sh - 72);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5A623';
    ctx.font = '700 22px "Montserrat", system-ui, sans-serif';
    ctx.fillText('GALA DE CONFRATERNITÉ DES STIM · ÉDITION 1.0', sw / 2, 165);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 68px "Dancing Script", Georgia, cursive';
    ctx.fillText('Devines quoi\u00A0? J’y serai.', sw / 2, 268);

    // Affiche carrée 1080x1080 centrée avec cadre or
    const posterY = 390;
    ctx.drawImage(STATE.squareCanvas, 0, posterY, 1080, 1080);
    ctx.strokeStyle = '#F5A623';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, posterY, 1077, 1080);

    ctx.fillStyle = '#FFD93A';
    ctx.font = '800 32px "Montserrat", system-ui, sans-serif';
    ctx.fillText('SAMEDI 19 DÉCEMBRE 2026', sw / 2, 1590);

    ctx.fillStyle = '#D9B9A6';
    ctx.font = '600 24px "Montserrat", system-ui, sans-serif';
    ctx.fillText('Dress code\u00A0: traditionnel · #GalaSTIM1', sw / 2, 1655);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Montserrat", system-ui, sans-serif';
    ctx.fillText('Infos\u00A0: +229 01 62 38 24 49', sw / 2, 1730);
  } else {
    const sq = SITE_CONFIG.generator.outputSize;
    if (out.width !== sq || out.height !== sq) {
      out.width = sq;
      out.height = sq;
    }
    out.classList.remove('gen-canvas--story');
    ctx.clearRect(0, 0, sq, sq);
    ctx.drawImage(STATE.squareCanvas, 0, 0);
  }
}

/* --------------------------------------------------------------------------
   Contrôles interactifs (glisser, pincer, molette, curseurs, nom, export)
   -------------------------------------------------------------------------- */

function bindControls() {
  const fileInput = document.getElementById('gen-file-input');
  const dropzone = document.getElementById('gen-dropzone');
  const canvasWrap = document.getElementById('gen-canvas-wrap');
  const canvas = STATE.exportCanvas;

  const zoomInput = document.getElementById('gen-zoom');
  const panXInput = document.getElementById('gen-pan-x');
  const panYInput = document.getElementById('gen-pan-y');
  const resetBtn = document.getElementById('gen-reset-btn');

  const nameInput = document.getElementById('gen-name-input');
  const colorDarkBtn = document.getElementById('gen-color-dark');
  const colorLightBtn = document.getElementById('gen-color-light');
  const formatSquareBtn = document.getElementById('gen-format-square');
  const formatStoryBtn = document.getElementById('gen-format-story');

  const downloadBtn = document.getElementById('gen-download-btn');
  const longPressBtn = document.getElementById('gen-longpress-btn');
  const shareBtn = document.getElementById('gen-share-btn');

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleImageFile(file);
    });
  }

  [dropzone, canvasWrap].forEach((zone) => {
    if (!zone) return;
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleImageFile(file);
    });
  });

  if (zoomInput) {
    zoomInput.addEventListener('input', () => {
      STATE.zoom = Number(zoomInput.value) / 100;
      updateSliderReadouts();
      renderFrame();
    });
  }

  if (panXInput) {
    panXInput.addEventListener('input', () => {
      STATE.offsetX = Number(panXInput.value) / 100;
      updateSliderReadouts();
      renderFrame();
    });
  }

  if (panYInput) {
    panYInput.addEventListener('input', () => {
      STATE.offsetY = Number(panYInput.value) / 100;
      updateSliderReadouts();
      renderFrame();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      STATE.zoom = 1;
      STATE.offsetX = 0;
      STATE.offsetY = 0;
      syncSlidersFromState();
      renderFrame();
    });
  }

  if (nameInput) {
    nameInput.addEventListener('input', () => {
      STATE.name = nameInput.value;
      const counter = document.getElementById('gen-name-count');
      if (counter) counter.textContent = `${nameInput.value.length} / 40`;
      renderFrame();
    });
  }

  if (colorDarkBtn && colorLightBtn) {
    colorDarkBtn.addEventListener('click', () => {
      STATE.textColor = '#1E0804';
      colorDarkBtn.setAttribute('aria-pressed', 'true');
      colorLightBtn.setAttribute('aria-pressed', 'false');
      renderFrame();
    });
    colorLightBtn.addEventListener('click', () => {
      STATE.textColor = '#FFFFFF';
      colorDarkBtn.setAttribute('aria-pressed', 'false');
      colorLightBtn.setAttribute('aria-pressed', 'true');
      renderFrame();
    });
  }

  if (formatSquareBtn && formatStoryBtn) {
    formatSquareBtn.addEventListener('click', () => {
      STATE.format = 'square';
      formatSquareBtn.setAttribute('aria-pressed', 'true');
      formatStoryBtn.setAttribute('aria-pressed', 'false');
      renderFrame();
    });
    formatStoryBtn.addEventListener('click', () => {
      STATE.format = 'story';
      formatSquareBtn.setAttribute('aria-pressed', 'false');
      formatStoryBtn.setAttribute('aria-pressed', 'true');
      renderFrame();
    });
  }

  if (canvas) {
    setupCanvasPointerControls(canvas);
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', handleDownload);
  }

  if (longPressBtn) {
    longPressBtn.addEventListener('click', showLongPressPreview);
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', handleNativeShare);
  }
}

function setupCanvasPointerControls(canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (!STATE.userCanvas) return;
    canvas.setPointerCapture(e.pointerId);
    STATE.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (STATE.pointers.size === 1) {
      STATE.lastDragPos = { x: e.clientX, y: e.clientY };
    } else if (STATE.pointers.size === 2) {
      STATE.lastPinchDist = getPinchDistance();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!STATE.userCanvas || !STATE.pointers.has(e.pointerId)) return;
    STATE.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (STATE.pointers.size === 2) {
      const dist = getPinchDistance();
      if (STATE.lastPinchDist && dist) {
        const ratio = dist / STATE.lastPinchDist;
        STATE.zoom = clamp(STATE.zoom * ratio, 1, 4);
        syncSlidersFromState();
        renderFrame();
      }
      STATE.lastPinchDist = dist;
    } else if (STATE.pointers.size === 1 && STATE.lastDragPos) {
      const dx = e.clientX - STATE.lastDragPos.x;
      const dy = e.clientY - STATE.lastDragPos.y;
      STATE.lastDragPos = { x: e.clientX, y: e.clientY };

      const rect = canvas.getBoundingClientRect();
      const stepScale = 2.4 / Math.max(180, rect.width);
      STATE.offsetX = clamp(STATE.offsetX + dx * stepScale, -1, 1);
      STATE.offsetY = clamp(STATE.offsetY + dy * stepScale, -1, 1);
      syncSlidersFromState();
      renderFrame();
    }
  });

  function releasePointer(e) {
    STATE.pointers.delete(e.pointerId);
    if (STATE.pointers.size < 2) STATE.lastPinchDist = null;
    if (STATE.pointers.size === 1) {
      const remaining = Array.from(STATE.pointers.values())[0];
      STATE.lastDragPos = { x: remaining.x, y: remaining.y };
    } else {
      STATE.lastDragPos = null;
    }
  }

  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!STATE.userCanvas) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      STATE.zoom = clamp(STATE.zoom + delta, 1, 4);
      syncSlidersFromState();
      renderFrame();
    },
    { passive: false }
  );
}

function getPinchDistance() {
  const pts = Array.from(STATE.pointers.values());
  if (pts.length < 2) return 0;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

function syncSlidersFromState() {
  const zoomInput = document.getElementById('gen-zoom');
  const panXInput = document.getElementById('gen-pan-x');
  const panYInput = document.getElementById('gen-pan-y');
  if (zoomInput) zoomInput.value = String(Math.round(STATE.zoom * 100));
  if (panXInput) panXInput.value = String(Math.round(STATE.offsetX * 100));
  if (panYInput) panYInput.value = String(Math.round(STATE.offsetY * 100));
  updateSliderReadouts();
}

function updateSliderReadouts() {
  const zoomVal = document.getElementById('gen-zoom-val');
  const panXVal = document.getElementById('gen-pan-x-val');
  const panYVal = document.getElementById('gen-pan-y-val');
  if (zoomVal) zoomVal.textContent = `${Math.round(STATE.zoom * 100)} %`;
  if (panXVal) panXVal.textContent = `${Math.round(STATE.offsetX * 100)} %`;
  if (panYVal) panYVal.textContent = `${Math.round(STATE.offsetY * 100)} %`;
}

function updatePhotoLoadedUi(fileName) {
  const fileLabel = document.getElementById('gen-file-status');
  const hint = document.getElementById('gen-canvas-hint');
  if (fileLabel) {
    fileLabel.textContent = `Photo chargée localement : ${fileName}`;
  }
  if (hint) {
    hint.textContent = 'Glisse sur l’affiche pour recadrer, pince ou utilise la molette pour zoomer.';
  }
}

/* --------------------------------------------------------------------------
   Export PNG sans perte, repli appui long et partage natif
   -------------------------------------------------------------------------- */

function buildExportFilename() {
  const base = STATE.name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = STATE.format === 'story' ? '-story' : '';
  return base ? `jy-serai-gala-stim-${base}${suffix}.png` : `jy-serai-gala-stim${suffix}.png`;
}

function canvasToPngBlob() {
  return new Promise((resolve, reject) => {
    STATE.exportCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Export PNG impossible'));
    }, 'image/png');
  });
}

async function handleDownload() {
  clearError();
  if (!STATE.userCanvas) {
    showError(
      STATE.content?.jySerai?.erreurs?.aucunePhoto ||
        'Importe d’abord une photo avant de télécharger ton affiche.'
    );
    return;
  }

  try {
    const blob = await canvasToPngBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildExportFilename();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showStatus('Affiche PNG générée localement. Si le téléchargement est bloqué sur mobile, utilise l’appui long ci-dessous.');
    showLongPressPreview();
  } catch {
    showError('Impossible de générer le fichier PNG. Essaie l’enregistrement par appui long.');
  }
}

async function showLongPressPreview() {
  if (!STATE.userCanvas) {
    showError(
      STATE.content?.jySerai?.erreurs?.aucunePhoto ||
        'Importe d’abord une photo pour afficher l’aperçu enregistrable.'
    );
    return;
  }
  const box = document.getElementById('gen-longpress-box');
  const img = document.getElementById('gen-longpress-img');
  if (!box || !img) return;

  try {
    const blob = await canvasToPngBlob();
    if (STATE.longPressUrl) URL.revokeObjectURL(STATE.longPressUrl);
    STATE.longPressUrl = URL.createObjectURL(blob);
    img.src = STATE.longPressUrl;
    box.hidden = false;
  } catch {
    showError('Impossible de préparer l’image pour appui long.');
  }
}

async function handleNativeShare() {
  clearError();
  if (!STATE.userCanvas) {
    showError(
      STATE.content?.jySerai?.erreurs?.aucunePhoto ||
        'Importe d’abord une photo avant de partager ton affiche.'
    );
    return;
  }

  const shareMessage =
    STATE.content?.jySerai?.messagePartage ||
    'Devines quoi ? J’y serai ! Gala de Confraternité des STIM, Édition 1.0 — 19 décembre 2026. #GalaSTIM1';

  try {
    const blob = await canvasToPngBlob();
    const file = new File([blob], buildExportFilename(), { type: 'image/png' });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'Gala de Confraternité des STIM — J’y serai',
        text: shareMessage,
        files: [file],
      });
      showStatus('Affiche partagée.');
      return;
    }

    if (navigator.share) {
      await navigator.share({
        title: 'Gala de Confraternité des STIM — J’y serai',
        text: shareMessage,
        url: window.location.href,
      });
      showStatus('Lien et message de partage ouverts.');
      return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareMessage);
      showStatus('Message officiel (#GalaSTIM1) copié. Télécharge ton affiche et publie-la sur tes réseaux.');
    } else {
      showStatus(shareMessage);
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    showError('Le partage natif n’est pas disponible sur ce navigateur. Télécharge le PNG pour le partager.');
  }
}

/* --------------------------------------------------------------------------
   Messages d'état et utilitaires
   -------------------------------------------------------------------------- */

function showError(msg) {
  const el = document.getElementById('gen-error-box');
  if (!el) return;
  el.hidden = false;
  el.querySelector('span').textContent = msg;
}

function clearError() {
  const el = document.getElementById('gen-error-box');
  if (el) el.hidden = true;
}

function showStatus(msg) {
  const el = document.getElementById('gen-status-box');
  if (!el) return;
  el.hidden = false;
  el.querySelector('span').textContent = msg;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

initJySeraiPage();
