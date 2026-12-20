const btnOpen = document.getElementById('btn-open');
const btnAppend = document.getElementById('btn-append');
const btnRotate = document.getElementById('btn-rotate');
const btnDelete = document.getElementById('btn-delete');
const btnSave = document.getElementById('btn-save');
const btnSelectAll = document.getElementById('btn-select-all');
const btnClearSel = document.getElementById('btn-clear-sel');

const banner = document.getElementById('banner');
const bannerText = document.getElementById('banner-text');
const bannerClose = document.getElementById('banner-close');

const docName = document.getElementById('doc-name');
const docCount = document.getElementById('doc-count');
const emptyState = document.getElementById('empty-state');
const pageList = document.getElementById('page-list');

let pages = [];
let selectedIndices = new Set();
let hasDocument = false;

function showBanner(message, type = 'error') {
  bannerText.textContent = message;
  banner.className = `banner ${type}`;
}

function hideBanner() {
  banner.className = 'banner hidden';
  bannerText.textContent = '';
}

function updateButtons() {
  const hasSelection = selectedIndices.size > 0;
  btnAppend.disabled = !hasDocument;
  btnSave.disabled = !hasDocument;
  btnSelectAll.disabled = !hasDocument || pages.length === 0;
  btnClearSel.disabled = !hasSelection;
  btnRotate.disabled = !hasDocument || !hasSelection;
  btnDelete.disabled = !hasDocument || !hasSelection;
}

function renderPages() {
  pageList.innerHTML = '';

  if (!hasDocument) {
    emptyState.classList.remove('hidden');
    pageList.classList.add('hidden');
    docCount.textContent = '0 pages';
    updateButtons();
    return;
  }

  emptyState.classList.add('hidden');
  pageList.classList.remove('hidden');
  docCount.textContent = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;

  for (const page of pages) {
    const li = document.createElement('li');
    li.className = `page-card${selectedIndices.has(page.index) ? ' selected' : ''}`;
    li.dataset.index = String(page.index);

    const header = document.createElement('div');
    header.className = 'page-card-header';

    const title = document.createElement('span');
    title.textContent = `Page ${page.pageNumber}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selectedIndices.has(page.index);
    checkbox.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSelection(page.index);
    });

    header.appendChild(title);
    header.appendChild(checkbox);

    const meta = document.createElement('div');
    meta.className = 'page-meta';
    meta.innerHTML = `<span>${page.width} × ${page.height} pt</span><span>Rotation: ${page.rotation}°</span>`;

    li.appendChild(header);
    li.appendChild(meta);
    li.addEventListener('click', () => toggleSelection(page.index));

    pageList.appendChild(li);
  }

  updateButtons();
}

function toggleSelection(index) {
  if (selectedIndices.has(index)) {
    selectedIndices.delete(index);
  } else {
    selectedIndices.add(index);
  }
  renderPages();
}

bannerClose.addEventListener('click', hideBanner);

btnOpen.addEventListener('click', async () => {
  hideBanner();
  try {
    const res = await window.pdfApi.openPdf();
    if (!res) {
      showBanner('Failed to open the selected file.', 'error');
      return;
    }
    if (res.canceled) return;
    if (res.error) {
      showBanner(res.error, 'error');
      return;
    }

    hasDocument = true;
    pages = res.pages;
    selectedIndices = new Set();
    docName.textContent = res.fileName;
    renderPages();
    showBanner(`Opened "${res.fileName}" (${res.pageCount} pages).`, 'info');
  } catch (err) {
    console.error('Error opening PDF:', err);
    showBanner(err?.message || 'Failed to open the selected file.', 'error');
  }
});

btnAppend.addEventListener('click', async () => {
  hideBanner();
  const res = await window.pdfApi.appendPdf();
  if (res.canceled) return;
  if (res.error) {
    showBanner(res.error, 'error');
    return;
  }

  pages = res.pages;
  selectedIndices = new Set();
  renderPages();
  showBanner(
    `Appended ${res.appendedCount} page(s) from "${res.appendedFileName}".`,
    'info'
  );
});

btnRotate.addEventListener('click', async () => {
  hideBanner();
  const indices = [...selectedIndices];
  const res = await window.pdfApi.rotatePages(indices);
  if (res.error) {
    showBanner(res.error, 'error');
    return;
  }

  pages = res.pages;
  renderPages();
});

btnDelete.addEventListener('click', async () => {
  hideBanner();
  const indices = [...selectedIndices];
  const res = await window.pdfApi.deletePages(indices);
  if (res.error) {
    showBanner(res.error, 'error');
    return;
  }

  pages = res.pages;
  selectedIndices = new Set();
  renderPages();
});

btnSave.addEventListener('click', async () => {
  hideBanner();
  const res = await window.pdfApi.savePdfAs();
  if (res.canceled) return;
  if (res.error) {
    showBanner(res.error, 'error');
    return;
  }

  showBanner(`Saved new PDF to "${res.fileName}".`, 'info');
});

btnSelectAll.addEventListener('click', () => {
  selectedIndices = new Set(pages.map((p) => p.index));
  renderPages();
});

btnClearSel.addEventListener('click', () => {
  selectedIndices.clear();
  renderPages();
});

renderPages();
