# Reading Tracker

A desktop application designed to track reading progress, manage a personal library of books, document author profiles, and search through collection data. The application is built using the **Electron** framework, utilizing HTML, CSS, and JavaScript.

---

## Features

* **Interactive Navigation Hub**: A main menu dashboard (`menu.html`) to access different modules of the application.
* **Library Management**: View and track your digital bookshelf, reading status, and collection progress (`library.html`).
* **Author Directory**: Dedicated views for managing author details, profiles, and their associated publications (`author.html`).
* **Advanced Search**: Filter and search through books and reading logs dynamically (`index.html` / `search.js`).
* **Desktop Desktop Shell**: Runs in a native desktop window shell with optimized window controls, size limits, and preload settings for context isolation.

---

## How to Setup and Run the Code Locally

### Prerequisites
To run this application locally, you must have the following installed:
* **Node.js** (LTS version recommended)
* **npm** (Node Package Manager, installed automatically with Node.js)

---

### Step 1: Clone the Repository
Clone the repository to your local computer:

```bash
git clone https://github.com/DARKNIGHT1028/ReadingTracker.git
cd ReadingTracker
```

---

### Step 2: Install Node Dependencies
Install Electron and other necessary packages specified in `package.json`:

```bash
npm install
```

---

### Step 3: Run the Application
Start the desktop client:

```bash
npm start
```

This command runs `electron .`, compiling the app and launching the main menu window.

---

## Project Structure

* **`main.js`**: Electron's main process script. Responsible for window lifecycle, shell configuration, and application initialization.
* **`preload.js`**: Exposes specific APIs safely to the renderer processes while keeping Node integration disabled for security.
* **`html/`**: Contains the page layouts:
  * **`menu.html`**: Entry menu layout.
  * **`library.html`**: Book collection layout.
  * **`author.html`**: Author manager layout.
  * **`index.html`**: Main search and dashboard layout.
* **`Javascript/`**: Source scripts for each of the views (`author.js`, `common.js`, `library.js`, `search.js`).
* **`CSS/`**: Contains [`MainPage.css`](CSS/MainPage.css) which provides the visual styling across the application interface.
