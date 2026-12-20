# Electron PDF Editor

A standalone desktop PDF editor built with **Electron** and **pdf-lib** (no API key or external services required).

## Features

- **Open PDF**: Load any local `.pdf` file and view its page count and page list (dimensions and rotation).
- **Rotate Pages**: Rotate one or more selected pages by 90° clockwise.
- **Delete Pages**: Remove selected pages from the document (prevents deleting the last remaining page).
- **Append PDF**: Select a second `.pdf` file and append all of its pages to the end of the current document.
- **Save As**: Export the modified document to a new `.pdf` file without overwriting the original source file.
- **Friendly Error Handling**: Displays clear error messages if a non-PDF or invalid file is selected.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the application:
   ```bash
   npm start
   ```
