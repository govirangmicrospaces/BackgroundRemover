// BG Remover - Production-ready background removal with edge smoothing
(function() {
  'use strict';

  // DOM Elements - cached for performance
  const DOM = {
    themeBtn: document.getElementById('themeBtn'),
    guideBtn: document.getElementById('guideBtn'),
    guideModal: document.getElementById('guideModal'),
    closeGuideBtn: document.getElementById('closeGuideBtn'),
    fileInput: document.getElementById('fileInput'),
    uploadArea: document.getElementById('uploadArea'),
    uploadSection: document.getElementById('uploadSection'),
    processSection: document.getElementById('processSection'),
    canvas: document.getElementById('canvas'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    toleranceSlider: document.getElementById('toleranceSlider'),
    toleranceValue: document.getElementById('toleranceValue'),
    featherSlider: document.getElementById('featherSlider'),
    featherValue: document.getElementById('featherValue'),
    invertToggle: document.getElementById('invertToggle'),
    blurToggle: document.getElementById('blurToggle'),
    downloadBtn: document.getElementById('downloadBtn'),
    resetBtn: document.getElementById('resetBtn')
  };

  // Canvas context
  const ctx = DOM.canvas.getContext('2d', { willReadFrequently: true });

  // Application state
  const state = {
    originalImageData: null,
    selectedColor: null,
    currentImage: null
  };

  // Initialize app
  function init() {
    // Ensure loading overlay is hidden on startup
    DOM.loadingOverlay.hidden = true;
    DOM.processSection.hidden = true;

    // Setup all event listeners
    setupEventListeners();
  }

  // Setup all event listeners
  function setupEventListeners() {
    // Theme toggle
    DOM.themeBtn.addEventListener('click', handleThemeToggle);

    // Guide modal
    DOM.guideBtn.addEventListener('click', () => DOM.guideModal.showModal());
    DOM.closeGuideBtn.addEventListener('click', () => DOM.guideModal.close());
    DOM.guideModal.addEventListener('click', handleModalBackdropClick);

    // File upload
    DOM.uploadArea.addEventListener('click', () => DOM.fileInput.click());
    DOM.uploadArea.addEventListener('keypress', handleUploadAreaKeypress);
    DOM.uploadArea.addEventListener('dragover', handleDragOver);
    DOM.uploadArea.addEventListener('dragleave', handleDragLeave);
    DOM.uploadArea.addEventListener('drop', handleDrop);
    DOM.fileInput.addEventListener('change', handleFileInputChange);

    // Canvas interaction
    DOM.canvas.addEventListener('click', handleCanvasClick);

    // Control sliders
    DOM.toleranceSlider.addEventListener('input', handleToleranceChange);
    DOM.featherSlider.addEventListener('input', handleFeatherChange);

    // Toggles
    DOM.invertToggle.addEventListener('change', handleToggleChange);
    DOM.blurToggle.addEventListener('change', handleToggleChange);

    // Action buttons
    DOM.downloadBtn.addEventListener('click', handleDownload);
    DOM.resetBtn.addEventListener('click', handleReset);
  }

  // Theme toggle handler
  function handleThemeToggle() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    DOM.themeBtn.innerHTML = '<span role="img" aria-label="Theme">' + (isDark ? '☀️' : '🌙') + '</span>';
  }

  // Modal backdrop click handler
  function handleModalBackdropClick(e) {
    const rect = DOM.guideModal.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || 
        e.clientY < rect.top || e.clientY > rect.bottom) {
      DOM.guideModal.close();
    }
  }

  // Upload area keypress handler
  function handleUploadAreaKeypress(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      DOM.fileInput.click();
    }
  }

  // Drag handlers
  function handleDragOver(e) {
    e.preventDefault();
    DOM.uploadArea.style.borderColor = 'var(--growth-harmony-tranquility)';
  }

  function handleDragLeave(e) {
    e.preventDefault();
    DOM.uploadArea.style.borderColor = '';
  }

  function handleDrop(e) {
    e.preventDefault();
    DOM.uploadArea.style.borderColor = '';
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }

  function handleFileInputChange(e) {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  }

  // File processing
  function processFile(file) {
    // Validate file type
    if (!file.type.match(/^image\/(png|jpeg|jpg|webp)$/i)) {
      alert('Please upload a valid image file (PNG, JPG, or WebP)');
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be less than 10MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        loadImageToCanvas(img);
      };
      img.onerror = function() {
        alert('Failed to load image. Please try another file.');
      };
      img.src = e.target.result;
    };
    reader.onerror = function() {
      alert('Failed to read file. Please try again.');
    };
    reader.readAsDataURL(file);
  }

  // Load image to canvas
  function loadImageToCanvas(img) {
    // Set canvas dimensions to match image
    DOM.canvas.width = img.width;
    DOM.canvas.height = img.height;

    // Draw image
    ctx.clearRect(0, 0, DOM.canvas.width, DOM.canvas.height);
    ctx.drawImage(img, 0, 0);

    // Store original image data
    state.originalImageData = ctx.getImageData(0, 0, DOM.canvas.width, DOM.canvas.height);
    state.currentImage = img;
    state.selectedColor = null;

    // Show process section, hide upload section
    DOM.uploadSection.hidden = true;
    DOM.processSection.hidden = false;
    DOM.loadingOverlay.hidden = true; // Ensure loading is hidden
  }

  // Canvas click handler - select background color
  function handleCanvasClick(e) {
    if (!state.originalImageData) return;

    const rect = DOM.canvas.getBoundingClientRect();
    const scaleX = DOM.canvas.width / rect.width;
    const scaleY = DOM.canvas.height / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    // Bounds check
    if (x < 0 || x >= DOM.canvas.width || y < 0 || y >= DOM.canvas.height) return;

    // Get pixel color
    const pixelIndex = (y * DOM.canvas.width + x) * 4;
    const data = state.originalImageData.data;

    state.selectedColor = {
      r: data[pixelIndex],
      g: data[pixelIndex + 1],
      b: data[pixelIndex + 2]
    };

    // Process image
    processImage();
  }

  // Slider handlers
  function handleToleranceChange(e) {
    DOM.toleranceValue.textContent = e.target.value;
    if (state.selectedColor) {
      processImage();
    }
  }

  function handleFeatherChange(e) {
    DOM.featherValue.textContent = e.target.value;
    if (state.selectedColor) {
      processImage();
    }
  }

  // Toggle change handler
  function handleToggleChange() {
    if (state.selectedColor) {
      processImage();
    }
  }

  // Main image processing function
  function processImage() {
    if (!state.originalImageData || !state.selectedColor) return;

    // Show loading overlay
    DOM.loadingOverlay.hidden = false;

    // Use requestAnimationFrame for smooth UI updates
    requestAnimationFrame(function() {
      try {
        const tolerance = parseInt(DOM.toleranceSlider.value);
        const feather = parseInt(DOM.featherSlider.value);
        const invert = DOM.invertToggle.checked;
        const blur = DOM.blurToggle.checked;

        // Create new image data from original
        const imageData = new ImageData(
          new Uint8ClampedArray(state.originalImageData.data),
          DOM.canvas.width,
          DOM.canvas.height
        );

        // Create alpha mask
        const mask = createAlphaMask(imageData, state.selectedColor, tolerance);

        // Apply invert if needed
        if (invert) {
          for (let i = 0; i < mask.length; i++) {
            mask[i] = 1 - mask[i];
          }
        }

        // Apply edge smoothing
        let finalMask = mask;
        if (feather > 0) {
          finalMask = applyFeathering(mask, DOM.canvas.width, DOM.canvas.height, feather);
        }

        // Apply mask to image
        applyMaskToImage(imageData, finalMask);

        // Apply background blur if enabled
        if (blur) {
          applyBackgroundBlur(imageData, finalMask);
        }

        // Draw result
        ctx.putImageData(imageData, 0, 0);

      } catch (error) {
        console.error('Processing error:', error);
        alert('An error occurred while processing the image.');
      } finally {
        // Hide loading overlay
        DOM.loadingOverlay.hidden = true;
      }
    });
  }

  // Create alpha mask based on color similarity
  function createAlphaMask(imageData, targetColor, tolerance) {
    const data = imageData.data;
    const mask = new Float32Array(imageData.width * imageData.height);
    const toleranceSquared = tolerance * tolerance * 3;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Calculate Euclidean color distance
      const dr = r - targetColor.r;
      const dg = g - targetColor.g;
      const db = b - targetColor.b;
      const distanceSquared = dr * dr + dg * dg + db * db;

      // Set mask value (0 = transparent, 1 = opaque)
      mask[i / 4] = distanceSquared <= toleranceSquared ? 0 : 1;
    }

    return mask;
  }

  // Apply feathering for smooth edges
  function applyFeathering(mask, width, height, featherRadius) {
    const result = new Float32Array(mask.length);
    const radius = Math.max(1, featherRadius);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let totalWeight = 0;

        // Sample surrounding pixels with distance-based weighting
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            const ny = y + dy;

            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const distance = Math.sqrt(dx * dx + dy * dy);
              if (distance <= radius) {
                const weight = 1 - (distance / (radius + 1));
                sum += mask[ny * width + nx] * weight;
                totalWeight += weight;
              }
            }
          }
        }

        result[y * width + x] = totalWeight > 0 ? sum / totalWeight : mask[y * width + x];
      }
    }

    return result;
  }

  // Apply mask to image (set alpha channel)
  function applyMaskToImage(imageData, mask) {
    const data = imageData.data;

    for (let i = 0; i < mask.length; i++) {
      data[i * 4 + 3] = Math.round(mask[i] * 255);
    }
  }

  // Apply blur to background areas
  function applyBackgroundBlur(imageData, mask) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const original = new Uint8ClampedArray(data);
    const blurRadius = 3;

    for (let y = blurRadius; y < height - blurRadius; y++) {
      for (let x = blurRadius; x < width - blurRadius; x++) {
        const idx = y * width + x;

        // Only blur background (where mask is low)
        if (mask[idx] < 0.5) {
          let r = 0, g = 0, b = 0, count = 0;

          for (let dy = -blurRadius; dy <= blurRadius; dy++) {
            for (let dx = -blurRadius; dx <= blurRadius; dx++) {
              const nidx = ((y + dy) * width + (x + dx)) * 4;
              r += original[nidx];
              g += original[nidx + 1];
              b += original[nidx + 2];
              count++;
            }
          }

          const pixelIdx = idx * 4;
          data[pixelIdx] = Math.round(r / count);
          data[pixelIdx + 1] = Math.round(g / count);
          data[pixelIdx + 2] = Math.round(b / count);
        }
      }
    }
  }

  // Download handler
  function handleDownload() {
    if (!DOM.canvas.width || !DOM.canvas.height) {
      alert('No image to download');
      return;
    }

    try {
      DOM.canvas.toBlob(function(blob) {
        if (!blob) {
          alert('Failed to generate image');
          return;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = 'bg-removed-' + Date.now() + '.png';
        link.href = url;
        link.click();

        // Clean up
        setTimeout(() => URL.revokeObjectURL(url), 100);
      }, 'image/png');
    } catch (error) {
      console.error('Download error:', error);
      alert('Failed to download image');
    }
  }

  // Reset handler
  function handleReset() {
    // Clear state
    state.originalImageData = null;
    state.selectedColor = null;
    state.currentImage = null;

    // Clear canvas
    ctx.clearRect(0, 0, DOM.canvas.width, DOM.canvas.height);

    // Reset file input
    DOM.fileInput.value = '';

    // Reset controls to defaults
    DOM.toleranceSlider.value = 30;
    DOM.toleranceValue.textContent = '30';
    DOM.featherSlider.value = 2;
    DOM.featherValue.textContent = '2';
    DOM.invertToggle.checked = false;
    DOM.blurToggle.checked = false;

    // Show upload section, hide process section
    DOM.processSection.hidden = true;
    DOM.uploadSection.hidden = false;
    DOM.loadingOverlay.hidden = true;
  }

  // Initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
