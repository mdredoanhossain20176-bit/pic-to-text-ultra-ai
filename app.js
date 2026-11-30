// Pic to Text ULTRA AI — Multi-API Key Vault + Auto-Rotation + Exact PDF & Page Layout

const DEFAULT_GEMINI_KEY = '';
const STORAGE_KEYS_POOL = 'pic_to_text_api_keys_pool_v1';

const state = {
  images: [],
  activeImageId: null,
  cropper: null,
  isProcessing: false,
  // Array of { id, label, key, enabled, usageCount, lastStatus }
  apiKeys: [],
  currentKeyIndex: 0,
};

// DOM Elements
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const addMoreBtn = document.getElementById('addMoreBtn');
const clearAllBtn = document.getElementById('clearAllBtn');
const imageQueueContainer = document.getElementById('imageQueueContainer');
const imageList = document.getElementById('imageList');
const queueCount = document.getElementById('queueCount');
const engineSelect = document.getElementById('engineSelect');
const langSelect = document.getElementById('langSelect');

// Preview & Cropper
const activePreviewBox = document.getElementById('activePreviewBox');
const activePreviewImg = document.getElementById('activePreviewImg');
const activeImgTitle = document.getElementById('activeImgTitle');
const startCropBtn = document.getElementById('startCropBtn');
const applyCropBtn = document.getElementById('applyCropBtn');
const cancelCropBtn = document.getElementById('cancelCropBtn');

// Views & Controls
const extractBtn = document.getElementById('extractBtn');
const progressContainer = document.getElementById('progressContainer');
const progressStatus = document.getElementById('progressStatus');
const progressPercent = document.getElementById('progressPercent');
const progressBarFill = document.getElementById('progressBarFill');

const pdfOverlayView = document.getElementById('pdfOverlayView');
const exactLayoutView = document.getElementById('exactLayoutView');
const editorView = document.getElementById('editorView');
const resultTextarea = document.getElementById('resultTextarea');
const stripColonOnCopyToggle = document.getElementById('stripColonOnCopyToggle');
const showBoxesToggle = document.getElementById('showBoxesToggle');
const showReadableLayerToggle = document.getElementById('showReadableLayerToggle');

const copySelectedBtn = document.getElementById('copySelectedBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const copyBtnText = document.getElementById('copyBtnText');
const downloadTxtBtn = document.getElementById('downloadTxtBtn');

const selectionPopover = document.getElementById('selectionPopover');
const popoverCopyBtn = document.getElementById('popoverCopyBtn');

// Multi-Key Modal Elements
const apiKeyBtn = document.getElementById('apiKeyBtn');
const apiBtnLabel = document.getElementById('apiBtnLabel');
const apiStatusDot = document.getElementById('apiStatusDot');
const apiModal = document.getElementById('apiModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const closeModalFooterBtn = document.getElementById('closeModalFooterBtn');
const keyPoolStats = document.getElementById('keyPoolStats');
const newKeyLabelInput = document.getElementById('newKeyLabelInput');
const newKeyValueInput = document.getElementById('newKeyValueInput');
const addKeyBtn = document.getElementById('addKeyBtn');
const toggleBulkBtn = document.getElementById('toggleBulkBtn');
const bulkTextareaWrap = document.getElementById('bulkTextareaWrap');
const bulkKeysTextarea = document.getElementById('bulkKeysTextarea');
const saveBulkKeysBtn = document.getElementById('saveBulkKeysBtn');
const storedKeysList = document.getElementById('storedKeysList');
const resetDefaultKeyBtn = document.getElementById('resetDefaultKeyBtn');
const exportKeysBtn = document.getElementById('exportKeysBtn');
const toast = document.getElementById('toast');

function init() {
  loadApiKeysPool();
  updateApiStatusUI();

  dropZone.addEventListener('click', () => fileInput.click());
  addMoreBtn.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files?.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files?.length > 0) {
      handleFiles(Array.from(e.target.files));
      fileInput.value = '';
    }
  });

  // Global Paste (Ctrl+V)
  window.addEventListener('paste', (e) => {
    const activeTag = document.activeElement?.tagName;
    const items = e.clipboardData?.items;
    if (!items) return;

    const imageFiles = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const ext = file.type.split('/')[1] || 'png';
          imageFiles.push(new File([file], `Image-${Date.now()}.${ext}`, { type: file.type }));
        }
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault();
      handleFiles(imageFiles);
      showToast('Image pasted');
    } else if (activeTag !== 'TEXTAREA' && activeTag !== 'INPUT') {
      showToast('No image in clipboard');
    }
  });

  clearAllBtn.addEventListener('click', clearAllImages);

  startCropBtn.addEventListener('click', startCropping);
  applyCropBtn.addEventListener('click', applyCropping);
  cancelCropBtn.addEventListener('click', destroyCropper);

  extractBtn.addEventListener('click', startExtraction);

  if (showBoxesToggle) {
    showBoxesToggle.addEventListener('change', () => {
      document.querySelectorAll('.pdf-text-layer').forEach((layer) => {
        layer.classList.toggle('show-boxes', showBoxesToggle.checked);
      });
    });
  }

  if (showReadableLayerToggle) {
    showReadableLayerToggle.addEventListener('change', () => {
      document.querySelectorAll('.pdf-text-layer').forEach((layer) => {
        layer.classList.toggle('show-readable', showReadableLayerToggle.checked);
      });
    });
  }

  // View Tab Switcher
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.getAttribute('data-view');
      pdfOverlayView.classList.toggle('hidden', view !== 'pdf-overlay');
      exactLayoutView.classList.toggle('hidden', view !== 'exact-layout');
      editorView.classList.toggle('hidden', view !== 'editor');
    });
  });

  // Detect Mouse Text Selection
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString().trim() : '';
    if (selectedText && (pdfOverlayView.contains(sel.anchorNode) || exactLayoutView.contains(sel.anchorNode))) {
      copySelectedBtn.classList.remove('hidden');
      try {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0 && rect.top > 40) {
          selectionPopover.style.top = `${Math.max(10, rect.top - 42)}px`;
          selectionPopover.style.left = `${Math.min(window.innerWidth - 180, Math.max(10, rect.left))}px`;
          selectionPopover.classList.remove('hidden');
        }
      } catch {
        selectionPopover.classList.add('hidden');
      }
    } else {
      copySelectedBtn.classList.add('hidden');
      selectionPopover.classList.add('hidden');
    }
  });

  const copyCurrentSelection = () => {
    let selectedText = window.getSelection()?.toString().trim();
    if (selectedText) {
      if (!stripColonOnCopyToggle || stripColonOnCopyToggle.checked) {
        selectedText = cleanCopiedValue(selectedText);
      }
      copyTextToClipboard(selectedText, `Copied: "${selectedText}"`);
      selectionPopover.classList.add('hidden');
    }
  };

  copySelectedBtn.addEventListener('click', copyCurrentSelection);
  popoverCopyBtn.addEventListener('click', copyCurrentSelection);

  copyAllBtn.addEventListener('click', () => {
    copyTextToClipboard(resultTextarea.value, 'All text copied');
  });

  downloadTxtBtn.addEventListener('click', downloadAsTxt);

  // =========================================================================
  // MULTI-API KEY VAULT HANDLERS
  // =========================================================================
  apiKeyBtn.addEventListener('click', openApiModal);
  closeModalBtn.addEventListener('click', closeApiModal);
  closeModalFooterBtn.addEventListener('click', closeApiModal);
  apiModal.addEventListener('click', (e) => {
    if (e.target === apiModal) closeApiModal();
  });

  addKeyBtn.addEventListener('click', () => {
    const rawVal = newKeyValueInput.value.trim();
    const customLabel = newKeyLabelInput.value.trim();
    if (!rawVal) {
      showToast('Paste at least one API Key');
      return;
    }
    const added = addMultipleKeysFromString(rawVal, customLabel);
    newKeyValueInput.value = '';
    newKeyLabelInput.value = '';
    showToast(`Added ${added} API Key(s)`);
  });

  newKeyValueInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addKeyBtn.click();
    }
  });

  toggleBulkBtn.addEventListener('click', () => {
    bulkTextareaWrap.classList.toggle('hidden');
  });

  saveBulkKeysBtn.addEventListener('click', () => {
    const raw = bulkKeysTextarea.value.trim();
    if (!raw) {
      showToast('Paste keys in the box first');
      return;
    }
    const added = addMultipleKeysFromString(raw);
    bulkKeysTextarea.value = '';
    bulkTextareaWrap.classList.add('hidden');
    showToast(`Imported ${added} API Key(s)`);
  });

  resetDefaultKeyBtn.addEventListener('click', () => {
    openApiModal();
    showToast('Paste your API Key in the box above');
  });

  exportKeysBtn.addEventListener('click', () => {
    const data = JSON.stringify(state.apiKeys, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gemini-api-keys-backup.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported API Keys backup');
  });
}

// =========================================================================
// MULTI-API KEY POOL STORAGE & ROTATION
// =========================================================================
function loadApiKeysPool() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS_POOL);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        state.apiKeys = parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse key pool:', e);
  }

  // Migrate legacy single key if present
  const legacyKey = localStorage.getItem('pic_to_text_gemini_key');
  if (legacyKey && !state.apiKeys.some((k) => k.key === legacyKey)) {
    state.apiKeys.push({
      id: `key-${Date.now()}-1`,
      label: 'Primary Ultra Key',
      key: legacyKey,
      enabled: true,
      usageCount: 0,
      lastStatus: 'ready',
    });
  }

  saveApiKeysPool();
}

function saveApiKeysPool() {
  localStorage.setItem(STORAGE_KEYS_POOL, JSON.stringify(state.apiKeys));
  updateApiStatusUI();
}

function addMultipleKeysFromString(rawString, optionalLabel = '') {
  // Split by newlines, commas, semicolons, or whitespace
  const tokens = rawString
    .split(/[\n,;|\s]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 16);

  let addedCount = 0;
  tokens.forEach((token, idx) => {
    const existing = state.apiKeys.find((item) => item.key === token);
    if (!existing) {
      const num = state.apiKeys.length + 1;
      state.apiKeys.push({
        id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: optionalLabel && tokens.length === 1 ? optionalLabel : `API Key #${num}`,
        key: token,
        enabled: true,
        usageCount: 0,
        lastStatus: 'ready',
      });
      addedCount++;
    } else {
      existing.enabled = true;
      if (optionalLabel && tokens.length === 1) existing.label = optionalLabel;
      addedCount++;
    }
  });

  saveApiKeysPool();
  renderStoredKeysList();
  return addedCount;
}

function maskApiKey(key) {
  if (!key || key.length <= 12) return '••••••••';
  return `${key.slice(0, 8)}••••••••••••${key.slice(-6)}`;
}

function renderStoredKeysList() {
  if (!storedKeysList) return;
  storedKeysList.innerHTML = '';

  const enabledKeys = state.apiKeys.filter((k) => k.enabled);
  if (keyPoolStats) {
    keyPoolStats.textContent = `${enabledKeys.length} Active / ${state.apiKeys.length} Total Keys Stored`;
  }

  if (state.apiKeys.length === 0) {
    storedKeysList.innerHTML = `<div class="empty-state"><p>No API keys stored. Add one above.</p></div>`;
    return;
  }

  state.apiKeys.forEach((item, idx) => {
    const card = document.createElement('div');
    const isPrimary = idx === 0 && item.enabled;
    card.className = `key-item-card ${isPrimary ? 'active-key' : ''}`;

    const badgeText = !item.enabled
      ? 'Disabled'
      : isPrimary
      ? 'Primary Active'
      : `Auto-Backup #${idx + 1}`;

    card.innerHTML = `
      <div class="key-item-info">
        <div class="key-item-title">
          <span>${escapeHtml(item.label || `API Key #${idx + 1}`)}</span>
          <span class="key-badge ${isPrimary ? '' : 'standby'}">${badgeText}</span>
        </div>
        <div class="key-item-mask">${escapeHtml(maskApiKey(item.key))} • Used: ${item.usageCount || 0}x</div>
      </div>
      <div class="key-item-actions">
        ${idx > 0 ? `<button class="btn-small make-primary-btn" title="Use this key first">Use First</button>` : ''}
        <button class="btn-small copy-key-btn" title="Copy full API key">Copy</button>
        <button class="btn-small delete-key-btn" title="Delete key" style="color:#fca5a5;border-color:rgba(239,68,68,0.4);">✕</button>
      </div>
    `;

    const primaryBtn = card.querySelector('.make-primary-btn');
    if (primaryBtn) {
      primaryBtn.addEventListener('click', () => {
        const [picked] = state.apiKeys.splice(idx, 1);
        picked.enabled = true;
        state.apiKeys.unshift(picked);
        state.currentKeyIndex = 0;
        saveApiKeysPool();
        renderStoredKeysList();
        showToast(`${picked.label} set as Primary Key`);
      });
    }

    card.querySelector('.copy-key-btn').addEventListener('click', () => {
      navigator.clipboard.writeText(item.key);
      showToast(`Copied ${item.label}`);
    });

    card.querySelector('.delete-key-btn').addEventListener('click', () => {
      state.apiKeys.splice(idx, 1);
      saveApiKeysPool();
      renderStoredKeysList();
      showToast('API Key removed');
    });

    storedKeysList.appendChild(card);
  });
}

function getEnabledKeysOrdered() {
  const enabled = state.apiKeys.filter((k) => k.enabled && k.key);
  if (enabled.length === 0) return [];
  const start = state.currentKeyIndex % enabled.length;
  return [...enabled.slice(start), ...enabled.slice(0, start)];
}

// Removes leading/trailing colons when copying a value
function cleanCopiedValue(str) {
  return String(str)
    .replace(/^[:：\-\s]+/, '')
    .replace(/\s*[:：]$/, '')
    .trim();
}

// Load Image Files
function handleFiles(files) {
  const validImages = files.filter((file) => file.type.startsWith('image/'));
  if (validImages.length === 0) {
    showToast('Select valid image files');
    return;
  }

  let loaded = 0;
  validImages.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const tempImg = new Image();
      tempImg.onload = () => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        state.images.push({
          id,
          dataUrl,
          name: file.name,
          width: tempImg.naturalWidth || 800,
          height: tempImg.naturalHeight || 1000,
          ocrLines: [],
          spatialText: '',
        });
        state.activeImageId = id;
        loaded++;
        if (loaded === validImages.length) {
          renderImageQueue();
          showActivePreview();
        }
      };
      tempImg.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function showActivePreview() {
  destroyCropper();
  const activeImg = state.images.find((img) => img.id === state.activeImageId);
  if (!activeImg) {
    activePreviewBox.classList.add('hidden');
    return;
    }
  activePreviewBox.classList.remove('hidden');
  activePreviewImg.src = activeImg.dataUrl;
  const idx = state.images.findIndex((i) => i.id === activeImg.id) + 1;
  activeImgTitle.textContent = `#${idx} ${activeImg.name}`;
}

function startCropping() {
  if (!state.activeImageId || state.cropper) return;
  startCropBtn.classList.add('hidden');
  applyCropBtn.classList.remove('hidden');
  cancelCropBtn.classList.remove('hidden');

  state.cropper = new Cropper(activePreviewImg, {
    viewMode: 1,
    autoCropArea: 0.92,
    responsive: true,
    background: false,
  });
}

function applyCropping() {
  if (!state.cropper) return;
  const canvas = state.cropper.getCroppedCanvas();
  if (canvas) {
    const croppedUrl = canvas.toDataURL('image/png');
    const activeImg = state.images.find((img) => img.id === state.activeImageId);
    if (activeImg) {
      activeImg.dataUrl = croppedUrl;
      activeImg.width = canvas.width;
      activeImg.height = canvas.height;
      activePreviewImg.src = croppedUrl;
    }
  }
  destroyCropper();
  renderImageQueue();
  showToast('Image cropped');
}

function destroyCropper() {
  if (state.cropper) {
    state.cropper.destroy();
    state.cropper = null;
  }
  startCropBtn.classList.remove('hidden');
  applyCropBtn.classList.add('hidden');
  cancelCropBtn.classList.add('hidden');
}

function renderImageQueue() {
  imageList.innerHTML = '';
  if (state.images.length === 0) {
    imageQueueContainer.classList.add('hidden');
    activePreviewBox.classList.add('hidden');
    clearAllBtn.classList.add('hidden');
    extractBtn.disabled = true;
    return;
  }

  imageQueueContainer.classList.remove('hidden');
  clearAllBtn.classList.remove('hidden');
  extractBtn.disabled = state.isProcessing;
  queueCount.textContent = `${state.images.length} Image${state.images.length > 1 ? 's' : ''}`;

  state.images.forEach((img, index) => {
    const item = document.createElement('div');
    item.className = `image-item ${img.id === state.activeImageId ? 'selected' : ''}`;
    item.innerHTML = `
      <img src="${img.dataUrl}" alt="${escapeHtml(img.name)}">
      <button class="remove-img-btn" title="Remove">&times;</button>
      <div class="img-badge">#${index + 1}</div>
    `;
    item.addEventListener('click', () => {
      state.activeImageId = img.id;
      renderImageQueue();
      showActivePreview();
    });
    item.querySelector('.remove-img-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      removeImage(img.id);
    });
    imageList.appendChild(item);
  });
}

function removeImage(id) {
  if (state.isProcessing) return;
  state.images = state.images.filter((img) => img.id !== id);
  if (state.activeImageId === id) {
    state.activeImageId = state.images[0]?.id || null;
  }
  renderImageQueue();
  showActivePreview();
}

function clearAllImages() {
  if (state.isProcessing) return;
  destroyCropper();
  state.images = [];
  state.activeImageId = null;
  renderImageQueue();
  progressContainer.classList.add('hidden');
}

// =========================================================================
// MAIN EXTRACTION: GEMINI ULTRA AI (WITH MULTI-KEY FAILOVER) + COLON SPLIT
// =========================================================================
async function startExtraction() {
  if (state.images.length === 0 || state.isProcessing) return;
  if (state.cropper) applyCropping();

  const engine = engineSelect.value;
  const availableKeys = getEnabledKeysOrdered();

  state.isProcessing = true;
  extractBtn.disabled = true;
  progressContainer.classList.remove('hidden');
  updateProgress('Ultra AI Scanning...', 12);

  try {
    if (engine === 'ultra' && availableKeys.length > 0) {
      await scanWithGeminiUltraSpatial();
    } else {
      await scanImagesToInteractivePDF();
    }

    renderAllViews();
    showToast('Ultra AI Scan Complete');
  } catch (err) {
    console.warn('All Gemini API keys failed or quota exceeded, falling back to local OCR:', err);
    try {
      await scanImagesToInteractivePDF();
      renderAllViews();
      showToast('Scan Complete (Local OCR Fallback)');
    } catch (fallbackErr) {
      showToast(`Error: ${fallbackErr.message || 'Scan failed'}`);
    }
  } finally {
    state.isProcessing = false;
    extractBtn.disabled = state.images.length === 0;
    setTimeout(() => {
      progressContainer.classList.add('hidden');
    }, 800);
  }
}

// Calls Gemini with automatic multi-key rotation & failover if any key hits rate-limit or error
async function fetchGeminiWithKeyRotation(payload) {
  const orderedKeys = getEnabledKeysOrdered();
  if (orderedKeys.length === 0) {
    throw new Error('No enabled Gemini API keys in pool');
  }

  let lastError = null;

  for (let kIdx = 0; kIdx < orderedKeys.length; kIdx++) {
    const keyObj = orderedKeys[kIdx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keyObj.key)}`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const errMsg = errJson?.error?.message || `HTTP ${res.status}`;
        keyObj.lastStatus = `error (${res.status})`;
        // Rotate index to next key for subsequent requests
        state.currentKeyIndex = (state.currentKeyIndex + 1) % orderedKeys.length;
        throw new Error(`${keyObj.label}: ${errMsg}`);
      }

      const json = await res.json();
      keyObj.usageCount = (keyObj.usageCount || 0) + 1;
      keyObj.lastStatus = 'ok';
      // Advance round-robin pointer so multiple keys share the load evenly
      state.currentKeyIndex = (state.currentKeyIndex + 1) % orderedKeys.length;
      saveApiKeysPool();
      return json;
    } catch (err) {
      lastError = err;
      console.warn(`Key "${keyObj.label}" failed, rotating to next key...`, err.message);
    }
  }

  saveApiKeysPool();
  throw lastError || new Error('All stored API keys failed');
}

async function scanWithGeminiUltraSpatial() {
  const total = state.images.length;

  for (let i = 0; i < total; i++) {
    const img = state.images[i];
    const startPct = Math.round(((i + 0.2) / total) * 100);
    updateProgress(`Gemini Ultra AI scanning ${i + 1}/${total}...`, Math.max(18, startPct));

    const [metaPart, base64Data] = img.dataUrl.split(',');
    const mimeMatch = metaPart.match(/data:(.*?);base64/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';

    const prompt = `You are an Ultra-Precision Document & Book OCR engine for Bangla and English.
Extract all visible text segments from this image with 100% spelling accuracy and exact 2D bounding boxes.

CRITICAL RULES:
1. Ignore QR codes, logos, monograms, rubber stamps, and stray border marks.
2. NEVER attach a colon ":" to a value or label! If the image has "In Word : Fourteenth of March Two Thousand Twenty Six" or "নাম : হুমায়ুন কবির লিটন" or "Place of Death : Barishal, Bangladesh":
   - Output the label ("In Word", "নাম", "Place of Death") as one item (role: "label").
   - Output the value ("Fourteenth of March Two Thousand Twenty Six", "হুমায়ুন কবির লিটন", "Barishal, Bangladesh") as a SEPARATE item (role: "value") WITHOUT any leading or trailing colon ":"!
3. For each item, provide its bounding box "box_2d": [ymin, xmin, ymax, xmax] scaled from 0 to 1000.

Return ONLY valid JSON array of objects in this exact format:
[
  {"text": "clean text without colon", "role": "header|label|value|text", "box_2d": [ymin, xmin, ymax, xmax]}
]`;

    const payload = {
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    };

    const json = await fetchGeminiWithKeyRotation(payload);
    let rawJsonText = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '[]';
    rawJsonText = rawJsonText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();

    let items = [];
    try {
      items = JSON.parse(rawJsonText);
    } catch {
      const match = rawJsonText.match(/\[[\s\S]*\]/);
      if (match) items = JSON.parse(match[0]);
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Empty AI segments');
    }

    const segments = [];
    for (const item of items) {
      const rawTxt = String(item.text || '').trim();
      if (!rawTxt) continue;

      const box = Array.isArray(item.box_2d) && item.box_2d.length === 4 ? item.box_2d : [0, 0, 20, 100];
      const [ymin, xmin, ymax, xmax] = box;

      const bbox = {
        x0: (xmin / 1000) * img.width,
        y0: (ymin / 1000) * img.height,
        x1: (xmax / 1000) * img.width,
        y1: (ymax / 1000) * img.height,
      };

      const splitSegs = splitSegmentOnColon({
        text: rawTxt,
        role: item.role || 'text',
        bbox,
      });

      segments.push(...splitSegs);
    }

    img.ocrLines = segments;
    img.spatialText = buildSpatialTextFromSegments(segments);

    const donePercent = Math.round(((i + 1) / total) * 100);
    updateProgress(`Completed ${i + 1}/${total}`, donePercent);
  }
}

function splitSegmentOnColon(seg) {
  const txt = seg.text.trim();
  if (!txt || txt === ':') return [];

  if (/^[:：]\s*(.+)$/.test(txt)) {
    const cleanVal = txt.replace(/^[:：]\s*/, '').trim();
    if (!cleanVal) return [];
    const totalW = Math.max(10, seg.bbox.x1 - seg.bbox.x0);
    const colonShift = Math.min(totalW * 0.08, 18);
    return [
      {
        text: cleanVal,
        role: 'value',
        isColonPrefix: true,
        bbox: {
          x0: seg.bbox.x0 + colonShift,
          y0: seg.bbox.y0,
          x1: seg.bbox.x1,
          y1: seg.bbox.y1,
        },
      },
    ];
  }

  if (/^(.+?)\s*[:：]$/.test(txt)) {
    const cleanLabel = txt.replace(/\s*[:：]$/, '').trim();
    if (!cleanLabel) return [];
    return [
      {
        text: cleanLabel,
        role: 'label',
        bbox: seg.bbox,
      },
    ];
  }

  const colonIdx = txt.indexOf(':');
  if (colonIdx > 0 && colonIdx < txt.length - 1 && !/\d:\d/.test(txt)) {
    const leftPart = txt.slice(0, colonIdx).trim();
    const rightPart = txt.slice(colonIdx + 1).trim();
    if (leftPart && rightPart) {
      const totalWidth = Math.max(20, seg.bbox.x1 - seg.bbox.x0);
      const ratio = Math.max(0.2, Math.min(0.75, leftPart.length / txt.length));
      const splitX = seg.bbox.x0 + totalWidth * ratio;

      return [
        {
          text: leftPart,
          role: 'label',
          bbox: {
            x0: seg.bbox.x0,
            y0: seg.bbox.y0,
            x1: splitX - 4,
            y1: seg.bbox.y1,
          },
        },
        {
          text: rightPart,
          role: 'value',
          isColonPrefix: true,
          bbox: {
            x0: splitX + 6,
            y0: seg.bbox.y0,
            x1: seg.bbox.x1,
            y1: seg.bbox.y1,
          },
        },
      ];
    }
  }

  return [seg];
}

// Local Tesseract OCR with automatic Colon Splitting
async function scanImagesToInteractivePDF() {
  const lang = langSelect.value;
  const total = state.images.length;

  updateProgress('Loading Local OCR...', 10);

  const worker = await Tesseract.createWorker(lang, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        const sub = Math.round(m.progress * 100);
        progressStatus.textContent = `Scanning... (${sub}%)`;
      }
    },
  });

  try {
    for (let i = 0; i < total; i++) {
      const img = state.images[i];
      const basePercent = Math.round((i / total) * 100);
      updateProgress(`Scanning ${i + 1}/${total}...`, Math.max(12, basePercent));

      const { data } = await worker.recognize(img.dataUrl);
      const rawSegments = buildCleanSpatialSegments(data);
      const segments = [];
      rawSegments.forEach((seg) => {
        segments.push(...splitSegmentOnColon(seg));
      });

      img.ocrLines = segments;
      img.spatialText = buildSpatialTextFromSegments(segments);

      const donePercent = Math.round(((i + 1) / total) * 100);
      updateProgress(`Completed ${i + 1}/${total}`, donePercent);
    }
  } finally {
    await worker.terminate();
  }
}

function buildCleanSpatialSegments(ocrData) {
  const lines = ocrData.lines || [];
  const segments = [];

  for (const line of lines) {
    const lineWords = (line.words || [])
      .filter((w) => {
        const t = (w.text || '').replace(/[|¦~`^]/g, '').trim();
        if (!t) return false;
        const alpha = t.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '');
        if (alpha.length === 0 && !/[:/.,()-]/.test(t)) return false;
        if (w.confidence < 25 && alpha.length <= 2) return false;
        return true;
      })
      .sort((a, b) => a.bbox.x0 - b.bbox.x0);

    if (lineWords.length === 0) continue;

    let currentCell = null;

    for (const w of lineWords) {
      const cleanWord = w.text.replace(/[|¦~`^]/g, '').trim();
      if (!cleanWord) continue;

      if (cleanWord === ':') {
        if (currentCell && currentCell.words.length > 0) {
          segments.push({
            text: currentCell.words.join(' '),
            bbox: currentCell.bbox,
          });
          currentCell = null;
        }
        continue;
      }

      const wordHeight = Math.max(10, w.bbox.y1 - w.bbox.y0);

      if (!currentCell) {
        currentCell = {
          words: [cleanWord],
          bbox: { ...w.bbox },
        };
      } else {
        const gap = w.bbox.x0 - currentCell.bbox.x1;
        if (gap > wordHeight * 2.0) {
          segments.push({
            text: currentCell.words.join(' '),
            bbox: currentCell.bbox,
          });
          currentCell = {
            words: [cleanWord],
            bbox: { ...w.bbox },
          };
        } else {
          currentCell.words.push(cleanWord);
          currentCell.bbox.x0 = Math.min(currentCell.bbox.x0, w.bbox.x0);
          currentCell.bbox.y0 = Math.min(currentCell.bbox.y0, w.bbox.y0);
          currentCell.bbox.x1 = Math.max(currentCell.bbox.x1, w.bbox.x1);
          currentCell.bbox.y1 = Math.max(currentCell.bbox.y1, w.bbox.y1);
        }
      }
    }

    if (currentCell && currentCell.words.length > 0) {
      segments.push({
        text: currentCell.words.join(' '),
        bbox: currentCell.bbox,
      });
    }
  }

  return segments.filter((seg) => {
    const alpha = seg.text.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '');
    return alpha.length >= 1;
  });
}

function buildSpatialTextFromSegments(segments) {
  if (!segments || segments.length === 0) return '';

  const sorted = [...segments].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const rows = [];

  for (const seg of sorted) {
    const segCenterY = (seg.bbox.y0 + seg.bbox.y1) / 2;
    const segHeight = Math.max(10, seg.bbox.y1 - seg.bbox.y0);

    let matchedRow = null;
    for (const row of rows) {
      if (Math.abs(segCenterY - row.centerY) <= Math.max(segHeight, row.avgHeight) * 0.65) {
        matchedRow = row;
        break;
      }
    }

    if (matchedRow) {
      matchedRow.items.push(seg);
      matchedRow.centerY =
        matchedRow.items.reduce((sum, it) => sum + (it.bbox.y0 + it.bbox.y1) / 2, 0) / matchedRow.items.length;
    } else {
      rows.push({
        centerY: segCenterY,
        avgHeight: segHeight,
        items: [seg],
      });
    }
  }

  rows.sort((a, b) => a.centerY - b.centerY);

  return rows
    .map((row) => {
      row.items.sort((a, b) => a.bbox.x0 - b.bbox.x0);
      return row.items.map((it) => cleanCopiedValue(it.text)).join('    |    ');
    })
    .join('\n');
}

function renderAllViews() {
  pdfOverlayView.innerHTML = '';
  exactLayoutView.innerHTML = '';

  const allTextCombined = [];

  state.images.forEach((img) => {
    allTextCombined.push(img.spatialText || '');

    // 1. Interactive PDF Image Overlay Page
    const pageContainer = document.createElement('div');
    pageContainer.className = 'pdf-page-container';

    const imageEl = document.createElement('img');
    imageEl.className = 'pdf-page-image';
    imageEl.src = img.dataUrl;
    imageEl.alt = img.name;

    const textLayer = document.createElement('div');
    textLayer.className = 'pdf-text-layer';
    if (!showBoxesToggle || showBoxesToggle.checked) textLayer.classList.add('show-boxes');
    if (showReadableLayerToggle && showReadableLayerToggle.checked) textLayer.classList.add('show-readable');

    // 2. Clean White A4 Spatial Replica Page
    const replicaPaper = document.createElement('div');
    replicaPaper.className = 'replica-paper';
    const aspectPercent = (img.height / img.width) * 100;
    replicaPaper.style.paddingTop = `${aspectPercent}%`;

    const replicaInner = document.createElement('div');
    replicaInner.style.position = 'absolute';
    replicaInner.style.inset = '0';

    img.ocrLines.forEach((seg) => {
      const pureText = cleanCopiedValue(seg.text);
      if (!pureText) return;

      const leftPct = Math.max(0, Math.min(98, (seg.bbox.x0 / img.width) * 100));
      const topPct = Math.max(0, Math.min(98, (seg.bbox.y0 / img.height) * 100));
      const widthPct = Math.max(1, Math.min(100 - leftPct, ((seg.bbox.x1 - seg.bbox.x0) / img.width) * 100));
      const heightPct = Math.max(1.2, Math.min(100 - topPct, ((seg.bbox.y1 - seg.bbox.y0) / img.height) * 100));

      const box = document.createElement('div');
      box.className = 'pdf-line-box';
      box.style.left = `${leftPct}%`;
      box.style.top = `${topPct}%`;
      box.style.width = `${widthPct}%`;
      box.style.height = `${heightPct}%`;
      box.title = `Click to copy: ${pureText}`;

      const textSpan = document.createElement('span');
      textSpan.textContent = pureText + ' ';
      box.appendChild(textSpan);

      const quickCopyBtn = document.createElement('button');
      quickCopyBtn.className = 'line-quick-copy';
      quickCopyBtn.innerHTML = '📋';
      quickCopyBtn.title = `Copy "${pureText}"`;
      quickCopyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyTextToClipboard(pureText, `Copied: "${pureText}"`);
      });
      box.appendChild(quickCopyBtn);

      box.addEventListener('click', () => {
        const sel = window.getSelection()?.toString().trim();
        if (!sel) {
          copyTextToClipboard(pureText, `Copied: "${pureText}"`);
        }
      });

      textLayer.appendChild(box);

      const repLine = document.createElement('div');
      repLine.className = 'replica-line';
      if (seg.role === 'value') repLine.classList.add('replica-value');
      if (seg.role === 'label') repLine.classList.add('replica-label');
      repLine.style.left = `${leftPct}%`;
      repLine.style.top = `${topPct}%`;
      repLine.style.fontSize = `clamp(10px, ${(heightPct * 0.52).toFixed(2)}vw, 15px)`;
      repLine.textContent = pureText;
      repLine.title = `Click to copy: ${pureText}`;
      repLine.addEventListener('click', () => {
        const sel = window.getSelection()?.toString().trim();
        if (!sel) {
          copyTextToClipboard(pureText, `Copied: "${pureText}"`);
        }
      });
      replicaInner.appendChild(repLine);
    });

    pageContainer.appendChild(imageEl);
    pageContainer.appendChild(textLayer);
    pdfOverlayView.appendChild(pageContainer);

    replicaPaper.appendChild(replicaInner);
    exactLayoutView.appendChild(replicaPaper);
  });

  const combined = allTextCombined.join('\n\n====================================\n\n');
  resultTextarea.value = combined;

  const hasText = combined.trim().length > 0;
  copyAllBtn.disabled = !hasText;
  downloadTxtBtn.disabled = !hasText;
}

async function copyTextToClipboard(text, customMessage = 'Copied') {
  if (!text || !text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
    const originalLabel = copyBtnText.textContent;
    copyBtnText.textContent = 'Copied! ✓';
    showToast(customMessage);
    setTimeout(() => {
      copyBtnText.textContent = originalLabel;
    }, 1800);
  } catch {
    resultTextarea.select();
    document.execCommand('copy');
    showToast(customMessage);
  }
}

function downloadAsTxt() {
  const text = resultTextarea.value;
  if (!text.trim()) return;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `extracted-text-${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Downloaded .txt');
}

function updateProgress(statusText, percent) {
  progressStatus.textContent = statusText;
  progressPercent.textContent = `${percent}%`;
  progressBarFill.style.width = `${percent}%`;
}

function updateApiStatusUI() {
  const enabledCount = state.apiKeys.filter((k) => k.enabled).length;
  if (apiBtnLabel) {
    apiBtnLabel.textContent = `API Keys (${enabledCount})`;
  }
  if (enabledCount > 0) {
    apiStatusDot.classList.add('active');
  } else {
    apiStatusDot.classList.remove('active');
  }
}

function openApiModal() {
  renderStoredKeysList();
  apiModal.classList.remove('hidden');
}

function closeApiModal() {
  apiModal.classList.add('hidden');
}

let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2600);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
