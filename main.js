const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PDFDocument, degrees } = require('pdf-lib');

let mainWindow = null;
let currentPdfDoc = null;
let currentSourcePath = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 700,
    minWidth: 760,
    minHeight: 520,
    title: 'Electron PDF Editor',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

function getPageSummaries(pdfDoc) {
  const pages = pdfDoc.getPages();
  return pages.map((page, index) => {
    const { width, height } = page.getSize();
    const rotation = page.getRotation().angle;
    return {
      index,
      pageNumber: index + 1,
      width: Math.round(width),
      height: Math.round(height),
      rotation
    };
  });
}

async function loadPdfFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.pdf') {
    throw new Error(
      `The selected file "${path.basename(filePath)}" is not a PDF file. Please choose a valid .pdf document.`
    );
  }

  const bytes = await fs.readFile(filePath);
  const header = bytes.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error(
      `The file "${path.basename(filePath)}" does not appear to be a valid PDF document.`
    );
  }

  try {
    return await PDFDocument.load(bytes);
  } catch {
    throw new Error(
      `Could not open "${path.basename(filePath)}". The file may be corrupted or encrypted.`
    );
  }
}

ipcMain.handle('pdf:open', async () => {
  const targetWindow = BrowserWindow.getFocusedWindow() || mainWindow;
  const dialogOptions = {
    title: 'Open PDF File',
    properties: ['openFile'],
    filters: [
      { name: 'PDF Files', extensions: ['pdf'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  };
  const result = targetWindow
    ? await dialog.showOpenDialog(targetWindow, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  try {
    const pdfDoc = await loadPdfFromPath(filePath);
    currentPdfDoc = pdfDoc;
    currentSourcePath = filePath;

    return {
      canceled: false,
      fileName: path.basename(filePath),
      filePath,
      pageCount: currentPdfDoc.getPageCount(),
      pages: getPageSummaries(currentPdfDoc)
    };
  } catch (err) {
    console.error('Failed to open PDF:', err);
    return {
      canceled: false,
      error: err.message || 'Failed to open the selected file.'
    };
  }
});

ipcMain.handle('pdf:append', async () => {
  if (!currentPdfDoc) {
    return { error: 'Please open a PDF file first before appending another PDF.' };
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Append PDF File',
    properties: ['openFile'],
    filters: [
      { name: 'PDF Files', extensions: ['pdf'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const appendPath = result.filePaths[0];
  try {
    const secondPdf = await loadPdfFromPath(appendPath);
    const copiedPages = await currentPdfDoc.copyPages(secondPdf, secondPdf.getPageIndices());
    for (const page of copiedPages) {
      currentPdfDoc.addPage(page);
    }

    return {
      canceled: false,
      appendedFileName: path.basename(appendPath),
      appendedCount: copiedPages.length,
      pageCount: currentPdfDoc.getPageCount(),
      pages: getPageSummaries(currentPdfDoc)
    };
  } catch (err) {
    return {
      canceled: false,
      error: err.message || 'Failed to append the selected file.'
    };
  }
});

ipcMain.handle('pdf:rotate', async (_event, indices) => {
  if (!currentPdfDoc) {
    return { error: 'No PDF document is currently open.' };
  }
  if (!Array.isArray(indices) || indices.length === 0) {
    return { error: 'Select at least one page to rotate.' };
  }

  const pages = currentPdfDoc.getPages();
  for (const idx of indices) {
    if (Number.isInteger(idx) && idx >= 0 && idx < pages.length) {
      const page = pages[idx];
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + 90) % 360));
    }
  }

  return {
    pageCount: currentPdfDoc.getPageCount(),
    pages: getPageSummaries(currentPdfDoc)
  };
});

ipcMain.handle('pdf:delete', async (_event, indices) => {
  if (!currentPdfDoc) {
    return { error: 'No PDF document is currently open.' };
  }
  if (!Array.isArray(indices) || indices.length === 0) {
    return { error: 'Select at least one page to delete.' };
  }

  const totalPages = currentPdfDoc.getPageCount();
  const uniqueSortedDesc = [...new Set(indices)]
    .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < totalPages)
    .sort((a, b) => b - a);

  if (uniqueSortedDesc.length === 0) {
    return { error: 'No valid pages selected for deletion.' };
  }
  if (uniqueSortedDesc.length >= totalPages) {
    return { error: 'Cannot delete all pages. A PDF must contain at least one page.' };
  }

  for (const idx of uniqueSortedDesc) {
    currentPdfDoc.removePage(idx);
  }

  return {
    pageCount: currentPdfDoc.getPageCount(),
    pages: getPageSummaries(currentPdfDoc)
  };
});

ipcMain.handle('pdf:save-as', async () => {
  if (!currentPdfDoc) {
    return { error: 'No PDF document is currently open to save.' };
  }

  let defaultPath = 'edited.pdf';
  if (currentSourcePath) {
    const dir = path.dirname(currentSourcePath);
    const base = path.basename(currentSourcePath, path.extname(currentSourcePath));
    defaultPath = path.join(dir, `${base}-edited.pdf`);
  }

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save PDF As',
    defaultPath,
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const targetPath = result.filePath;
  if (
    currentSourcePath &&
    path.resolve(targetPath).toLowerCase() === path.resolve(currentSourcePath).toLowerCase()
  ) {
    return {
      canceled: false,
      error: 'Please choose a different file name so the original source PDF is not overwritten.'
    };
  }

  try {
    const pdfBytes = await currentPdfDoc.save();
    await fs.writeFile(targetPath, pdfBytes);
    return {
      canceled: false,
      savedPath: targetPath,
      fileName: path.basename(targetPath)
    };
  } catch (err) {
    return {
      canceled: false,
      error: err.message || 'Failed to save the PDF file.'
    };
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
