/**
 * upload-manager.js — NyumbaHub Media Upload Manager
 *
 * Handles ONLY media: selecting, previewing, validating, reordering,
 * and removing images/videos for the property upload wizard. This file
 * does not know anything about property fields, drafts, or publishing —
 * that's upload-property.js's job. The two communicate through the
 * small public API exposed on window.UploadManager below.
 *
 * Image previews use browser object URLs. Images are resized and compressed
 * in the background while the user fills in the listing details.
 */
(function () {
  'use strict';

  const MAX_IMAGES = 20;
  const MAX_VIDEOS = 3;
  const MAX_IMAGE_SIZE = 25 * 1024 * 1024;  // allow large phone photos; optimize before upload
  const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // internal validation limit — not shown to the user
  const MAX_IMAGE_DIMENSION = 1800;
  const COMPRESS_FROM_BYTES = 1.2 * 1024 * 1024;
  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

  /* Internal state — each image keeps its original preview and an optimized upload file. */
  let images = [];
  let videos = [];
  let draggedId = null;

  /* Callback the host page (upload-property.js) can register to be told
     whenever media changes, without this file needing to know anything
     about the wizard's own state. */
  let onChangeCallback = null;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    bindDropzone('imageDropzone', 'imageInput', handleImageFiles);
    bindDropzone('videoDropzone', 'videoInput', handleVideoFiles);
    bindMediaTabs();
  }

  /* ─────────────────────────────────────────
     DROPZONE BINDING (shared for images & videos)
  ───────────────────────────────────────── */
  function bindDropzone (zoneId, inputId, handler) {
    const zone  = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    if (!zone || !input) return;

    ['dragover', 'dragenter'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => handler(e.dataTransfer.files));
    input.addEventListener('change', () => { handler(input.files); input.value = ''; });
  }

  function bindMediaTabs () {
    document.querySelectorAll('.up-media-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.up-media-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.up-media-panel').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.mt === 'images' ? 'imagesPanel' : 'videosPanel').classList.add('active');
      });
    });
  }

  /* ─────────────────────────────────────────
     VALIDATION
  ───────────────────────────────────────── */
  function validateImage (file) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return { valid: false, message: `"${file.name}" isn't a supported image type. Please use JPG, PNG or WEBP.` };
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return { valid: false, message: `That image is too large. Please choose a smaller photo.` };
    }
    if (images.length >= MAX_IMAGES) {
      return { valid: false, message: `You can add up to ${MAX_IMAGES} images per property.` };
    }
    if (isDuplicate(images, file)) {
      return { valid: false, message: `"${file.name}" looks like it's already added.` };
    }
    return { valid: true };
  }

  function validateVideo (file) {
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      return { valid: false, message: `"${file.name}" isn't a supported video type. Please use MP4, WEBM or MOV.` };
    }
    if (file.size > MAX_VIDEO_SIZE) {
      return { valid: false, message: `That video is too large. Please choose a shorter or smaller video.` };
    }
    if (videos.length >= MAX_VIDEOS) {
      return { valid: false, message: `You can add up to ${MAX_VIDEOS} videos per property.` };
    }
    if (isDuplicate(videos, file)) {
      return { valid: false, message: `"${file.name}" looks like it's already added.` };
    }
    return { valid: true };
  }

  /* Simple duplicate check based on name + size — good enough for a
     frontend-only prototype without hashing file contents. */
  function isDuplicate (list, file) {
    return list.some(item => item.file.name === file.name && item.file.size === file.size);
  }

  /* ─────────────────────────────────────────
     ADD MEDIA
  ───────────────────────────────────────── */
  function addImages (fileList) {
    const files = Array.from(fileList);
    const accepted = [];

    files.forEach(file => {
      const result = validateImage(file);
      if (!result.valid) { notifyMessage(result.message); return; }

      const item = {
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        uploadFile: file,
        processing: true,
        url: URL.createObjectURL(file),
        name: file.name,
        coverImage: images.length === 0 && accepted.length === 0, // first image ever added becomes cover
      };
      images.push(item);
      accepted.push(item);
    });

    renderImages();
    fireChange();
    accepted.forEach(item => {
      item.readyPromise = optimizeImage(item.file).then(uploadFile => {
        if (!images.includes(item)) return uploadFile;
        item.uploadFile = uploadFile;
        item.processing = false;
        renderImages();
        fireChange();
        return uploadFile;
      }).catch(() => {
        item.uploadFile = item.file;
        item.processing = false;
        renderImages();
        fireChange();
        return item.file;
      });
    });
    return accepted;
  }

  function addVideos (fileList) {
    const files = Array.from(fileList);
    const accepted = [];

    files.forEach(file => {
      const result = validateVideo(file);
      if (!result.valid) { notifyMessage(result.message); return; }

      const item = {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: URL.createObjectURL(file),
        name: file.name,
      };
      videos.push(item);
      accepted.push(item);
    });

    renderVideos();
    fireChange();
    return accepted;
  }

  function handleImageFiles (fileList) { addImages(fileList); }
  function handleVideoFiles (fileList) { addVideos(fileList); }

  async function optimizeImage (file) {
    if (!window.File || file.size < COMPRESS_FROM_BYTES) return file;

    let bitmap;
    let fallbackUrl;
    try {
      let source;
      if (window.createImageBitmap) {
        bitmap = await createImageBitmap(file);
        source = bitmap;
      } else {
        fallbackUrl = URL.createObjectURL(file);
        source = await loadImageElement(fallbackUrl);
      }
      const width = source.width || source.naturalWidth;
      const height = source.height || source.naturalHeight;
      const longestSide = Math.max(width, height);
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / longestSide);
      if (scale === 1 && file.size < 2 * 1024 * 1024) return file;

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) return file;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);

      let blob = await canvasToBlob(canvas, 'image/webp', 0.84);
      if (!blob || blob.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
      if (!blob || blob.size >= file.size) return file;

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'property-photo';
      const extension = blob.type === 'image/webp' ? '.webp' : '.jpg';
      return new File([blob], `${baseName}${extension}`, { type: blob.type, lastModified: file.lastModified });
    } catch (_) {
      return file;
    } finally {
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    }
  }

  function loadImageElement (url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read this image.'));
      image.src = url;
    });
  }

  function canvasToBlob (canvas, type, quality) {
    return new Promise(resolve => canvas.toBlob(resolve, type, quality));
  }

  function formatBytes (bytes) {
    if (!bytes) return 'Ready';
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  /* ─────────────────────────────────────────
     REMOVE MEDIA
  ───────────────────────────────────────── */
  function removeImage (id) {
    const item = images.find(i => i.id === id);
    if (item) URL.revokeObjectURL(item.url);
    const wasCover = item?.coverImage;
    images = images.filter(i => i.id !== id);
    if (wasCover && images.length) images[0].coverImage = true; // promote next image to cover
    renderImages();
    fireChange();
  }

  function removeVideo (id) {
    const item = videos.find(v => v.id === id);
    if (item) URL.revokeObjectURL(item.url);
    videos = videos.filter(v => v.id !== id);
    renderVideos();
    fireChange();
  }

  /* ─────────────────────────────────────────
     COVER IMAGE
  ───────────────────────────────────────── */
  function setCoverImage (id) {
    images.forEach(i => { i.coverImage = i.id === id; });
    renderImages();
    fireChange();
  }

  function getCoverImage () {
    return images.find(i => i.coverImage) || images[0] || null;
  }

  /* ─────────────────────────────────────────
     REORDER (drag-and-drop)
  ───────────────────────────────────────── */
  function reorderImages (fromId, toId) {
    const fromIndex = images.findIndex(i => i.id === fromId);
    const toIndex   = images.findIndex(i => i.id === toId);
    if (fromIndex === -1 || toIndex === -1) return;
    const [moved] = images.splice(fromIndex, 1);
    images.splice(toIndex, 0, moved);
    renderImages();
    fireChange();
  }

  function bindDragReorder (card, id) {
    card.draggable = true;
    card.addEventListener('dragstart', () => { draggedId = id; card.classList.add('dragging'); });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); draggedId = null; });
    card.addEventListener('dragover', e => e.preventDefault());
    card.addEventListener('drop', e => {
      e.preventDefault();
      if (draggedId && draggedId !== id) reorderImages(draggedId, id);
    });
  }

  /* ─────────────────────────────────────────
     RENDER
  ───────────────────────────────────────── */
  function renderImages () {
    const grid = document.getElementById('imageGrid');
    const counter = document.getElementById('imageCounter');
    if (counter) counter.textContent = `${images.length} / ${MAX_IMAGES}`;
    if (!grid) return;

    grid.innerHTML = images.map(item => `
      <div class="up-media-card" data-media-id="${item.id}">
        ${item.coverImage ? '<span class="up-media-card__cover-badge">Cover</span>' : ''}
        <img src="${item.url}" alt="${escapeHtml(item.name)}">
        <button type="button" class="up-media-card__del" data-remove-image="${item.id}" aria-label="Remove image"><i class="fa-solid fa-xmark"></i></button>
        ${!item.coverImage ? `<div class="up-media-card__setcover" data-set-cover="${item.id}">Set as Cover</div>` : ''}
        <span class="up-media-card__status" aria-live="polite">${item.processing ? 'Optimizing…' : formatBytes(item.uploadFile?.size || item.file.size)}</span>
      </div>`).join('');

    grid.querySelectorAll('[data-remove-image]').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); removeImage(btn.dataset.removeImage); }));
    grid.querySelectorAll('[data-set-cover]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); setCoverImage(el.dataset.setCover); }));
    grid.querySelectorAll('.up-media-card').forEach(card => bindDragReorder(card, card.dataset.mediaId));
  }

  function renderVideos () {
    const grid = document.getElementById('videoGrid');
    const counter = document.getElementById('videoCounter');
    if (counter) counter.textContent = `${videos.length} / ${MAX_VIDEOS}`;
    if (!grid) return;

    grid.innerHTML = videos.map(item => `
      <div class="up-media-card" data-media-id="${item.id}">
        <video src="${item.url}" muted></video>
        <button type="button" class="up-media-card__del" data-remove-video="${item.id}" aria-label="Remove video"><i class="fa-solid fa-xmark"></i></button>
        <span class="up-media-card__status">${formatBytes(item.file.size)}</span>
      </div>`).join('');

    grid.querySelectorAll('[data-remove-video]').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); removeVideo(btn.dataset.removeVideo); }));
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* ─────────────────────────────────────────
     CLEAR / RESET
  ───────────────────────────────────────── */
  function clearMedia () {
    images.forEach(i => URL.revokeObjectURL(i.url));
    videos.forEach(v => URL.revokeObjectURL(v.url));
    images = [];
    videos = [];
    renderImages();
    renderVideos();
    fireChange();
  }

  /* ─────────────────────────────────────────
     GETTERS — used by upload-property.js for validation/review/publish
  ───────────────────────────────────────── */
  function getMediaData () {
    return {
      images: images.map(i => ({ id: i.id, name: i.name, url: i.url, coverImage: i.coverImage, file: i.file, uploadFile: i.uploadFile || i.file, processing: !!i.processing, readyPromise: i.readyPromise || Promise.resolve(i.uploadFile || i.file) })),
      videos: videos.map(v => ({ id: v.id, name: v.name, url: v.url, file: v.file })),
    };
  }
  function getImageCount () { return images.length; }
  function getVideoCount () { return videos.length; }

  function notifyMessage (msg) {
    if (window.UploadPropertyPage && typeof window.UploadPropertyPage.toast === 'function') {
      window.UploadPropertyPage.toast(msg);
    } else {
      console.warn('[UploadManager]', msg);
    }
  }

  function fireChange () {
    if (typeof onChangeCallback === 'function') onChangeCallback(getMediaData());
  }

  /* ─────────────────────────────────────────
     PUBLIC API — how upload-property.js talks to this file
  ───────────────────────────────────────── */
  window.UploadManager = {
    addImages, addVideos,
    removeImage, removeVideo,
    setCoverImage, getCoverImage,
    reorderImages,
    validateImage, validateVideo,
    clearMedia,
    getMediaData, getImageCount, getVideoCount,
    onChange: (cb) => { onChangeCallback = cb; },
    MAX_IMAGES, MAX_VIDEOS,
  };

})();
