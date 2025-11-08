/**
 * LibraryPage - Manages the user's reading library
 * 
 * This class handles:
 * - Displaying user's saved books
 * - Filtering books (all, read, unread, favourites)
 * - Displaying followed authors
 * - Library statistics
 */
class LibraryPage {
  /**
   * Initialize the LibraryPage
   * @param {Object} bookTracker - The main BookTracker instance
   */
  constructor(bookTracker) {
    this.bookTracker = bookTracker;
    this.currentFilter = 'all';
    this.init();
  }

  /**
   * Escape HTML to prevent XSS attacks
   * Safely converts text to HTML-safe format
   * 
   * @param {string} text - Text to escape
   * @returns {string} - HTML-safe text
   */
  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  init() {
    console.log('LibraryPage initialized');
    this.bindEvents();
    this.updateStats();
    this.renderLibrary();
    this.loadFollowedAuthors();
  }

  bindEvents() {
    // Library filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.filterLibrary(e.target.dataset.filter);
      });
    });
  }

  filterLibrary(filter) {
    // Update filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const filterBtn = document.querySelector(`[data-filter="${filter}"]`);
    if (filterBtn) {
      filterBtn.classList.add('active');
    }

    this.currentFilter = filter;
    this.renderLibrary(filter);
  }

  renderLibrary(filter = 'all') {
    const container = document.getElementById('library-books');
    if (!container) return;

    let booksToShow = this.bookTracker.library;

    if (filter === 'read') {
      booksToShow = this.bookTracker.library.filter(book => book.read);
    } else if (filter === 'unread') {
      booksToShow = this.bookTracker.library.filter(book => !book.read);
    } else if (filter === 'favourites') {
      booksToShow = this.bookTracker.library.filter(book => book.favourite === true);
    }

    if (booksToShow.length === 0) {
      container.innerHTML = `
        <div class="empty-library">
          <i class="fas fa-book-open"></i>
          <h3>No books found</h3>
          <p>${filter === 'all' ? 'Add some books to your library to get started!' : filter === 'favourites' ? 'No favourite books found. Mark some books as favourites to see them here!' : `No ${filter} books found.`}</p>
        </div>
      `;
      return;
    }

    container.innerHTML = booksToShow.map(book => this.createLibraryBookCard(book)).join('');
  }

  createLibraryBookCard(book) {
    // Try to get cover URL, with fallback
    let coverUrl = book.coverUrl;
    if (!coverUrl && book.isbn) {
      // Try to construct cover URL from ISBN if available
      const isbn = Array.isArray(book.isbn) ? book.isbn[0] : book.isbn;
      coverUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
    }

    // Escape HTML for safe display
    const title = this.escapeHtml(book.title || 'Unknown Title');
    const author = this.escapeHtml(book.author || 'Unknown Author');
    const year = this.escapeHtml(String(book.year || ''));
    const key = this.escapeHtml(book.key || '');
    const coverUrlAttr = coverUrl ? this.escapeHtml(coverUrl) : '';
    
    // Escape for onclick attribute (need to escape quotes)
    const titleAttr = (book.title || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
    const authorAttr = (book.author || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
    const coverUrlAttrOnClick = (coverUrl || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');

    // Format genres for display
    let genresHtml = '';
    if (book.genres && book.genres.length > 0) {
      const genresList = book.genres.slice(0, 3).map(genre => {
        // Handle both string and object formats
        const genreName = typeof genre === 'string' ? genre : (genre.name || genre);
        return `<span class="book-genre">${this.escapeHtml(String(genreName))}</span>`;
      }).join('');
      genresHtml = `<div class="book-genres">${genresList}</div>`;
    }

    const summaryHtml = book.summary ? `<p class="book-summary">${this.escapeHtml(book.summary)}</p>` : '';

    return `
      <div class="library-book-card clickable ${book.read ? 'read' : 'unread'}" data-book-id="${key}" onclick="bookTracker.openBookModalAsync('${key}', '${titleAttr}', '${authorAttr}', '${year}', ${book.edition || 1}, ${book.hasEbook ? 'true' : 'false'}, '${coverUrlAttrOnClick}')">
        <div class="book-cover">
          ${coverUrl ?
        `<img src="${coverUrlAttr}" alt="${title}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
        ``
      }
          <div class="no-cover" style="${coverUrl ? 'display:none;' : ''}"><i class="fas fa-book"></i></div>
          <div class="book-status">
            <i class="fas fa-${book.read ? 'check-circle' : 'bookmark'}"></i>
          </div>
          ${(book.favourite === true) ? '<div class="book-favourite"><i class="fas fa-heart"></i></div>' : ''}
          <div class="book-overlay">
            <i class="fas fa-eye"></i>
            <span>Click to open</span>
          </div>
        </div>
        <div class="book-info">
          <h4 class="book-title">${title}</h4>
          <p class="book-author">${author}</p>
          ${genresHtml}
          <div class="book-details">
            <span class="book-year">${year}</span>
            <span class="ebook-status ${book.hasEbook ? 'available' : 'unavailable'}">
              <i class="fas fa-${book.hasEbook ? 'check' : 'times'}"></i>
            </span>
          </div>
          ${summaryHtml}
          <div class="book-actions">
            <button onclick="event.stopPropagation(); bookTracker.openBookModalAsync('${key}', '${titleAttr}', '${authorAttr}', '${year}', ${book.edition || 1}, ${book.hasEbook ? 'true' : 'false'}, '${coverUrlAttrOnClick}')">
              <i class="fas fa-edit"></i> Edit
            </button>
            <button onclick="event.stopPropagation(); libraryPage.removeFromLibrary('${key}')" class="remove-btn">
              <i class="fas fa-trash"></i> Remove
            </button>
          </div>
        </div>
      </div>
    `;
  }

  removeFromLibrary(bookKey) {
    if (confirm('Are you sure you want to remove this book from your library?')) {
      this.bookTracker.library = this.bookTracker.library.filter(book => book.key !== bookKey);
      this.bookTracker.saveLibrary();
      this.updateStats();
      this.renderLibrary(this.currentFilter);
      this.bookTracker.showNotification('Book removed from library!', 'info');
    }
  }

  updateStats() {
    const totalBooks = this.bookTracker.library.length;
    const readBooks = this.bookTracker.library.filter(book => book.read).length;
    const unreadBooks = totalBooks - readBooks;
    const favouriteBooks = this.bookTracker.library.filter(book => book.favourite === true).length;

    const totalBooksEl = document.getElementById('total-books');
    const readBooksEl = document.getElementById('read-books');
    const unreadBooksEl = document.getElementById('unread-books');
    const favouriteBooksEl = document.getElementById('favourite-books');

    if (totalBooksEl) totalBooksEl.textContent = totalBooks;
    if (readBooksEl) readBooksEl.textContent = readBooks;
    if (unreadBooksEl) unreadBooksEl.textContent = unreadBooks;
    if (favouriteBooksEl) favouriteBooksEl.textContent = favouriteBooks;
  }

  loadFollowedAuthors() {
    const followedAuthors = this.getFollowedAuthors();
    const grid = document.getElementById('followed-authors-grid');
    const countEl = document.getElementById('followed-authors-count');
    
    if (!grid) return;

    if (followedAuthors.length === 0) {
      grid.innerHTML = `
        <div class="empty-followed-authors">
          <i class="fas fa-user-plus"></i>
          <p>You haven't followed any authors yet. Visit an author's profile to follow them!</p>
        </div>
      `;
      if (countEl) countEl.textContent = '0 authors';
      return;
    }

    if (countEl) {
      countEl.textContent = `${followedAuthors.length} ${followedAuthors.length === 1 ? 'author' : 'authors'}`;
    }

    // Load author data for each followed author
    this.loadAuthorDataForFollowed(followedAuthors);
  }

  getFollowedAuthors() {
    const saved = localStorage.getItem('bookTrackerFollowedAuthors');
    return saved ? JSON.parse(saved) : [];
  }

  /**
   * Normalize author key to handle different API formats
   * 
   * Ensures consistent key format to prevent duplicate authors in followed list
   * 
   * @param {string} key - The author key in any format
   * @returns {string|null} - Normalized key in /authors/OL123456A format, or null if invalid
   */
  normalizeAuthorKey(key) {
    if (!key) return null;
    
    // Extract OLID (Open Library ID) from key
    const olidMatch = key.match(/OL\d+[A-Z]/);
    if (olidMatch) {
      return `/authors/${olidMatch[0]}`;
    }
    
    // If already in standard format, return as is
    if (key.startsWith('/authors/')) {
      return key;
    }
    
    // If in alternative format, convert to standard
    if (key.startsWith('/a/')) {
      return key.replace('/a/', '/authors/');
    }
    
    // Otherwise, clean up and construct proper format
    const keyPart = key.replace(/^\//, '').replace(/^authors\//, '').replace(/^a\//, '');
    return `/authors/${keyPart}`;
  }

  /**
   * Load and display followed authors
   * 
   * This function:
   * 1. Deduplicates author keys by normalizing them
   * 2. Fetches author data from Open Library API
   * 3. Displays authors in a grid
   * 
   * @param {Array<string>} authorKeys - Array of author keys from localStorage
   */
  async loadAuthorDataForFollowed(authorKeys) {
    const grid = document.getElementById('followed-authors-grid');
    if (!grid) return;

    // Show loading state
    grid.innerHTML = `
      <div class="loading" style="grid-column: 1 / -1;">
        <i class="fas fa-spinner fa-spin"></i> Loading followed authors...
      </div>
    `;

    try {
      // Step 1: Deduplicate author keys by normalizing them
      // This prevents the same author from appearing multiple times with different key formats
      const seenKeys = new Set();
      const uniqueAuthorKeys = [];
      
      for (const key of authorKeys) {
        const normalizedKey = this.normalizeAuthorKey(key);
        if (normalizedKey && !seenKeys.has(normalizedKey)) {
          seenKeys.add(normalizedKey);
          uniqueAuthorKeys.push(normalizedKey);
        }
      }

      const authorsData = await Promise.all(
        uniqueAuthorKeys.map(async (authorKey) => {
          try {
            const response = await fetch(`https://openlibrary.org${authorKey}.json`);
            if (!response.ok) {
              // Try alternative format
              const altKey = authorKey.replace('/authors/', '/a/');
              const altResponse = await fetch(`https://openlibrary.org${altKey}.json`);
              if (altResponse.ok) {
                const data = await altResponse.json();
                return { key: altKey, data: data };
              }
              return null;
            }
            const data = await response.json();
            return { key: authorKey, data: data };
          } catch (error) {
            console.error(`Error loading author ${authorKey}:`, error);
            return null;
          }
        })
      );

      const validAuthors = authorsData.filter(author => author !== null);

      if (validAuthors.length === 0) {
        grid.innerHTML = `
          <div class="empty-followed-authors">
            <i class="fas fa-user-plus"></i>
            <p>Unable to load followed authors.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = validAuthors.map(author => this.createFollowedAuthorCard(author)).join('');
    } catch (error) {
      console.error('Error loading followed authors:', error);
      grid.innerHTML = `
        <div class="empty-followed-authors">
          <i class="fas fa-exclamation-triangle"></i>
          <p>Error loading followed authors. Please try again.</p>
        </div>
      `;
    }
  }

  createFollowedAuthorCard(author) {
    const authorData = author.data;
    const authorKey = author.key;
    const authorName = authorData.name || 'Unknown Author';
    
    // Get author photo
    let photoUrl = null;
    if (authorData.photos && authorData.photos.length > 0) {
      photoUrl = `https://covers.openlibrary.org/a/id/${authorData.photos[0]}-M.jpg`;
    } else if (authorKey) {
      const olidMatch = authorKey.match(/OL\d+[A-Z]/);
      if (olidMatch) {
        const olid = olidMatch[0];
        photoUrl = `https://covers.openlibrary.org/a/olid/${olid}-M.jpg`;
      }
    }

    const years = authorData.birth_date ? 
      `${authorData.birth_date}${authorData.death_date ? ` - ${authorData.death_date}` : ''}` : 
      'Unknown';
    
    const workCount = authorData.work_count || 0;
    const authorPageUrl = `author.html?key=${encodeURIComponent(authorKey)}&name=${encodeURIComponent(authorName)}`;

    return `
      <div class="followed-author-card">
        <a href="${authorPageUrl}" class="followed-author-link">
          <div class="followed-author-photo">
            ${photoUrl ?
              `<img src="${photoUrl}" alt="${authorName}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
              ``
            }
            <div class="no-photo" style="${photoUrl ? 'display:none;' : ''}"><i class="fas fa-user"></i></div>
          </div>
          <div class="followed-author-info">
            <h4 class="followed-author-name">${this.escapeHtml(authorName)}</h4>
            <p class="followed-author-years">${this.escapeHtml(years)}</p>
            <div class="followed-author-works">
              <i class="fas fa-book"></i>
              <span>${workCount} ${workCount === 1 ? 'Work' : 'Works'}</span>
            </div>
          </div>
        </a>
        <button class="unfollow-btn" onclick="event.stopPropagation(); event.preventDefault(); libraryPage.unfollowAuthor('${authorKey}')" title="Unfollow">
          <i class="fas fa-user-minus"></i>
        </button>
      </div>
    `;
  }

  unfollowAuthor(authorKey) {
    if (confirm('Are you sure you want to unfollow this author?')) {
      const followedAuthors = this.getFollowedAuthors();
      const updated = followedAuthors.filter(key => key !== authorKey);
      localStorage.setItem('bookTrackerFollowedAuthors', JSON.stringify(updated));
      
      this.loadFollowedAuthors();
      this.bookTracker.showNotification('Author unfollowed', 'info');
    }
  }
}

// Global function to update library view (called from common.js)
function updateLibraryView() {
  if (typeof libraryPage !== 'undefined') {
    libraryPage.updateStats();
    libraryPage.renderLibrary(libraryPage.currentFilter);
    libraryPage.loadFollowedAuthors();
  }
}

// Initialize library page when DOM is ready
let libraryPage;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    libraryPage = new LibraryPage(bookTracker);
    bookTracker.bindModalEvents();
  });
} else {
  libraryPage = new LibraryPage(bookTracker);
  bookTracker.bindModalEvents();
}

