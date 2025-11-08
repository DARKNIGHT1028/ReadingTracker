/**
 * SearchPage - Handles all search and recommendation functionality
 * 
 * This class manages:
 * - Author search functionality
 * - Book and author recommendations
 * - Search result display
 * - Author carousel navigation
 */
class SearchPage {
  /**
   * Initialize the SearchPage
   * @param {Object} bookTracker - The main BookTracker instance
   */
  constructor(bookTracker) {
    this.bookTracker = bookTracker;
    this.init();
  }

  /**
   * Initialize the page - set up event listeners and load initial content
   */
  init() {
    console.log('SearchPage initialized');
    this.bindEvents();
    this.loadRandomBooks();
    this.loadBookRecommendations();
    this.loadAuthorRecommendations();
  }

  /**
   * Bind event listeners for search functionality
   * Handles both button clicks and Enter key presses
   */
  bindEvents() {
    const searchBtn = document.getElementById('search-btn');
    const authorSearch = document.getElementById('author-search');

    // Handle search button click
    if (searchBtn) {
      searchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('Search button clicked');
        this.searchBooks();
      });
    } else {
      console.error('Search button not found!');
    }

    // Handle Enter key press in search input
    if (authorSearch) {
      authorSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.searchBooks();
        }
      });
    } else {
      console.error('Author search input not found!');
    }
  }

  /**
   * Search for authors by name
   * Fetches author data from Open Library API and displays results
   */
  async searchBooks() {
    console.log('searchBooks method called');
    const authorSearch = document.getElementById('author-search');
    if (!authorSearch) {
      console.error('Author search input not found in searchBooks');
      return;
    }

    const searchQuery = authorSearch.value.trim();
    console.log('Search query:', searchQuery);

    // Validate search query
    if (!searchQuery) {
      console.log('No query entered');
      if (this.bookTracker && this.bookTracker.showNotification) {
        this.bookTracker.showNotification('Please enter an author name to search', 'info');
      }
      return;
    }

    console.log('Starting search...');
    this.showLoading(true);

    try {
      // Search for authors using Open Library API
      const apiUrl = `https://openlibrary.org/search/authors.json?q=${encodeURIComponent(searchQuery)}&limit=10`;
      const authorsResponse = await fetch(apiUrl);
      const authorsData = await authorsResponse.json();

      if (authorsData.docs && authorsData.docs.length > 0) {
        // Display authors with their recommended books
        await this.displayAuthorSearchResults(authorsData.docs);
      } else {
        // No results found - hide recommendations and show empty state
        this.hideRecommendations();
        this.displaySearchResults([], searchQuery);
      }
    } catch (error) {
      console.error('Search error:', error);
      this.hideRecommendations();
      this.displayError('Failed to search for authors. Please try again.');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * Normalize author key to handle different API formats
   * 
   * Open Library API sometimes returns author keys in different formats:
   * - /authors/OL123456A (standard format)
   * - /a/OL123456A (alternative format)
   * - OL123456A (just the OLID)
   * 
   * This function ensures all keys are in the standard /authors/OL123456A format
   * to prevent duplicate authors from appearing.
   * 
   * @param {string} key - The author key in any format
   * @returns {string|null} - Normalized key in /authors/OL123456A format, or null if invalid
   * 
   * @example
   * normalizeAuthorKey('/a/OL123A') // Returns '/authors/OL123A'
   * normalizeAuthorKey('/authors/OL123A') // Returns '/authors/OL123A'
   */
  normalizeAuthorKey(key) {
    if (!key) return null;

    // Extract OLID (Open Library ID) from key - format: OL followed by digits and a letter
    const olidMatch = key.match(/OL\d+[A-Z]/);
    if (olidMatch) {
      return `/authors/${olidMatch[0]}`;
    }

    // If already in standard /authors/ format, return as is
    if (key.startsWith('/authors/')) {
      return key;
    }

    // If in alternative /a/ format, convert to standard format
    if (key.startsWith('/a/')) {
      return key.replace('/a/', '/authors/');
    }

    // Otherwise, try to construct proper format by cleaning up the key
    const keyPart = key.replace(/^\//, '').replace(/^authors\//, '').replace(/^a\//, '');
    return `/authors/${keyPart}`;
  }

  /**
   * Display search results for authors with their recommended books
   * 
   * This function:
   * 1. Deduplicates authors by normalizing their keys
   * 2. Fetches detailed author information
   * 3. Fetches each author's books
   * 4. Displays authors with their book recommendations
   * 
   * @param {Array} authors - Array of author objects from search API
   */
  async displayAuthorSearchResults(authors) {
    const resultsContainer = document.getElementById('search-results');
    if (!resultsContainer) return;

    // Hide general recommendations when showing search results
    this.hideRecommendations();

    // Step 1: Deduplicate authors by normalizing their keys
    // This prevents the same author from appearing multiple times with different key formats
    const seenAuthorKeys = new Set();
    const uniqueAuthors = [];

    for (const authorDoc of authors) {
      const normalizedKey = this.normalizeAuthorKey(authorDoc.key);
      if (normalizedKey && !seenAuthorKeys.has(normalizedKey)) {
        seenAuthorKeys.add(normalizedKey);
        // Update author key to normalized version for consistency
        authorDoc.key = normalizedKey;
        uniqueAuthors.push(authorDoc);
      }
    }

    resultsContainer.innerHTML = `
      <div class="search-header">
        <h3>Search Results</h3>
        <span class="result-count">${uniqueAuthors.length} ${uniqueAuthors.length === 1 ? 'author' : 'authors'} found</span>
      </div>
      <div class="loading" style="margin: 20px 0;">
        <i class="fas fa-spinner fa-spin"></i> Loading author details and books...
      </div>
    `;

    try {
      // Load author details and their books
      const authorsWithBooks = await Promise.all(
        uniqueAuthors.map(async (authorDoc) => {
          try {
            // Fetch author details
            const authorKey = authorDoc.key;
            let authorData = authorDoc;

            try {
              const authorResponse = await fetch(`https://openlibrary.org${authorKey}.json`);
              if (authorResponse.ok) {
                authorData = await authorResponse.json();
                authorData.key = authorKey;
              }
            } catch (e) {
              // Use search result data if detailed fetch fails
              authorData = { ...authorDoc, key: authorKey };
            }

            // Step 3: Fetch author's books (works)
            let books = [];
            try {
              // Use normalized key for works endpoint to ensure consistency
              const worksKey = this.normalizeAuthorKey(authorKey) || authorKey;

              // Try fetching books with standard format
              const booksResponse = await fetch(`https://openlibrary.org${worksKey}/works.json?limit=10`);
              if (booksResponse.ok) {
                const booksData = await booksResponse.json();
                books = booksData.entries || [];
              } else {
                // If standard format fails, try alternative /a/ format
                const alternativeKey = worksKey.replace('/authors/', '/a/');
                const altResponse = await fetch(`https://openlibrary.org${alternativeKey}/works.json?limit=10`);
                if (altResponse.ok) {
                  const booksData = await altResponse.json();
                  books = booksData.entries || [];
                }
              }

              // Deduplicate books by work key to prevent duplicate books
              const seenBookKeys = new Set();
              books = books.filter(book => {
                if (!book.key) return false; // Skip books without keys
                if (seenBookKeys.has(book.key)) return false; // Skip duplicates
                seenBookKeys.add(book.key);
                return true;
              });

              // Limit to 6 books per author for better UI performance
              books = books.slice(0, 6);
            } catch (e) {
              console.error('Error fetching books for author:', e);
            }

            return {
              author: authorData,
              books: books
            };
          } catch (error) {
            console.error('Error processing author:', error);
            return null;
          }
        })
      );

      const validAuthors = authorsWithBooks.filter(item => item !== null);

      if (validAuthors.length === 0) {
        resultsContainer.innerHTML = `
          <div class="no-results">
            <i class="fas fa-search"></i>
            <h3>No authors found</h3>
            <p>Try a different search query.</p>
          </div>
        `;
        return;
      }

      // Display authors with their books
      resultsContainer.innerHTML = `
        <div class="search-header">
          <h3>Search Results</h3>
          <span class="result-count">${validAuthors.length} ${validAuthors.length === 1 ? 'author' : 'authors'} found</span>
        </div>
        ${validAuthors.map(item => this.createAuthorWithBooksCard(item.author, item.books)).join('')}
      `;
    } catch (error) {
      console.error('Error displaying search results:', error);
      resultsContainer.innerHTML = `
        <div class="no-results">
          <i class="fas fa-exclamation-triangle"></i>
          <h3>Error</h3>
          <p>Failed to load author details. Please try again.</p>
        </div>
      `;
    }
  }

  createAuthorWithBooksCard(author, books) {
    const authorName = author.name || 'Unknown Author';
    const authorKey = author.key || '';

    // Get author photo
    let photoUrl = null;
    if (author.photos && author.photos.length > 0) {
      photoUrl = `https://covers.openlibrary.org/a/id/${author.photos[0]}-M.jpg`;
    } else if (authorKey) {
      const olidMatch = authorKey.match(/OL\d+[A-Z]/);
      if (olidMatch) {
        const olid = olidMatch[0];
        photoUrl = `https://covers.openlibrary.org/a/olid/${olid}-M.jpg`;
      }
    }

    const years = author.birth_date ?
      `${author.birth_date}${author.death_date ? ` - ${author.death_date}` : ''}` :
      'Unknown';

    const workCount = author.work_count || books.length || 0;
    const authorPageUrl = `author.html?key=${encodeURIComponent(authorKey)}&name=${encodeURIComponent(authorName)}`;

    const booksHtml = books.length > 0 ? `
      <div class="author-books-preview">
        <h4 class="author-books-preview-title">Recommended Books:</h4>
        <div class="author-books-preview-grid">
          ${books.map(book => {
      const title = book.title || 'Unknown Title';
      const firstPublished = book.first_publish_date || 'Unknown';
      const edition = book.edition_count || 1;
      const hasEbook = book.ebook_count_i > 0;
      const coverUrl = this.bookTracker.getCoverUrl(book);

      return `
              <div class="author-book-preview-card clickable" onclick="bookTracker.openBookModalAsync('${book.key}', '${title.replace(/'/g, "\\'")}', '${authorName.replace(/'/g, "\\'")}', '${firstPublished}', ${edition}, ${hasEbook}, '${coverUrl || ''}')">
                <div class="author-book-preview-cover">
                  ${coverUrl ?
          `<img src="${coverUrl}" alt="${title}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
          ``
        }
                  <div class="no-cover" style="${coverUrl ? 'display:none;' : ''}"><i class="fas fa-book"></i></div>
                </div>
                <div class="author-book-preview-info">
                  <h5 class="author-book-preview-title">${title}</h5>
                  <p class="author-book-preview-year">${firstPublished}</p>
                </div>
              </div>
            `;
    }).join('')}
        </div>
      </div>
    ` : `
      <div class="author-books-preview">
        <p class="no-books-message">No books available for this author.</p>
      </div>
    `;

    return `
      <div class="author-with-books-card">
        <div class="author-with-books-header">
          <a href="${authorPageUrl}" class="author-with-books-link">
            <div class="author-with-books-photo">
              ${photoUrl ?
        `<img src="${photoUrl}" alt="${authorName}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
        ``
      }
              <div class="no-photo" style="${photoUrl ? 'display:none;' : ''}"><i class="fas fa-user"></i></div>
            </div>
            <div class="author-with-books-info">
              <h3 class="author-with-books-name">${authorName}</h3>
              <p class="author-with-books-years">${years}</p>
              <div class="author-with-books-count">
                <i class="fas fa-book"></i>
                <span>${workCount} ${workCount === 1 ? 'Work' : 'Works'}</span>
              </div>
            </div>
          </a>
        </div>
        ${booksHtml}
      </div>
    `;
  }

  displaySearchResults(books, authorName) {
    const resultsContainer = document.getElementById('search-results');
    if (!resultsContainer) return;

    // Hide recommendations when showing search results (even if empty)
    this.hideRecommendations();

    if (books.length === 0) {
      resultsContainer.innerHTML = `
        <div class="no-results">
          <i class="fas fa-search"></i>
          <h3>No authors found</h3>
          <p>No authors found for "${authorName}". Try a different search query.</p>
        </div>
      `;
      return;
    }
  }

  displayError(message) {
    const resultsContainer = document.getElementById('search-results');
    if (resultsContainer) {
      // Hide recommendations when showing error
      this.hideRecommendations();
      resultsContainer.innerHTML = `
        <div class="error-message">
          <i class="fas fa-exclamation-triangle"></i>
          <h3>Error</h3>
          <p>${message}</p>
        </div>
      `;
    }
  }

  createBookCard(book, authorName) {
    const title = book.title || 'Unknown Title';
    const firstPublished = book.first_publish_date || 'Unknown';
    const edition = book.edition_count || 1;
    const hasEbook = book.ebook_count_i > 0;
    // Use enhanced cover fetching from bookTracker
    const coverUrl = this.bookTracker.getCoverUrl(book);

    return `
      <div class="book-card clickable" data-book-id="${book.key}" onclick="bookTracker.openBookModalAsync('${book.key}', '${title.replace(/'/g, "\\'")}', '${authorName.replace(/'/g, "\\'")}', '${firstPublished}', ${edition}, ${hasEbook}, '${coverUrl || ''}')">
        <div class="book-cover">
          ${coverUrl ?
        `<img src="${coverUrl}" alt="${title}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
        ``
      }
          <div class="no-cover" style="${coverUrl ? 'display:none;' : ''}"><i class="fas fa-book"></i></div>
          <div class="book-overlay">
            <i class="fas fa-eye"></i>
            <span>Click to open</span>
          </div>
        </div>
        <div class="book-info">
          <h4 class="book-title">${title}</h4>
          <p class="book-author">${authorName}</p>
          <div class="book-details">
            <span class="book-year">${firstPublished}</span>
            <span class="book-edition">Edition ${edition}</span>
            <span class="ebook-status ${hasEbook ? 'available' : 'unavailable'}">
              <i class="fas fa-${hasEbook ? 'check' : 'times'}"></i>
              E-book ${hasEbook ? 'Available' : 'Not Available'}
            </span>
          </div>
        </div>
      </div>
    `;
  }

  showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
      if (show) {
        loading.classList.remove('hidden');
      } else {
        loading.classList.add('hidden');
      }
    }
  }


  // Enhance books with better cover information
  async enhanceBooksWithCovers(books, authorName) {
    // Try to get more detailed information for books without covers
    const enhancedBooks = await Promise.all(books.map(async (book) => {
      // If book already has cover_id, return as is
      if (book.cover_id || book.cover_i) {
        return book;
      }

      // Try to fetch detailed book info to get ISBN or other cover sources
      try {
        const bookKey = book.key || book.work?.[0]?.key;
        if (bookKey) {
          const response = await fetch(`https://openlibrary.org${bookKey}.json`);
          const bookData = await response.json();

          // Merge additional data
          if (bookData.isbn && !book.isbn) {
            book.isbn = Array.isArray(bookData.isbn) ? bookData.isbn : [bookData.isbn];
          }
          if (bookData.covers && bookData.covers.length > 0 && !book.cover_id) {
            book.cover_id = bookData.covers[0];
          }
        }
      } catch (error) {
        console.log('Could not enhance book cover for:', book.title);
      }

      return book;
    }));

    return enhancedBooks;
  }

  // Show recommendations sections
  showRecommendations() {
    const bookRecSection = document.getElementById('book-recommendations');
    const authorRecSection = document.getElementById('author-recommendations');

    if (bookRecSection) bookRecSection.style.display = 'block';
    if (authorRecSection) authorRecSection.style.display = 'block';
  }

  // Hide recommendations sections
  hideRecommendations() {
    const bookRecSection = document.getElementById('book-recommendations');
    const authorRecSection = document.getElementById('author-recommendations');

    if (bookRecSection) bookRecSection.style.display = 'none';
    if (authorRecSection) authorRecSection.style.display = 'none';
  }

  // Load and display random books
  async loadRandomBooks() {
    const resultsContainer = document.getElementById('search-results');
    if (!resultsContainer) return;

    // Show recommendations when loading featured books
    this.showRecommendations();

    // Show loading state
    resultsContainer.innerHTML = `
      <div class="loading">
        <i class="fas fa-spinner fa-spin"></i> Loading featured books...
      </div>
    `;

    try {
      // Fetch random books using Open Library's trending/popular books endpoint
      // Using subjects endpoint to get books from popular categories
      const subjects = ['fiction', 'mystery', 'science_fiction', 'fantasy', 'romance', 'thriller'];
      const randomSubject = subjects[Math.floor(Math.random() * subjects.length)];

      const response = await fetch(`https://openlibrary.org/subjects/${randomSubject}.json?limit=12`);
      const data = await response.json();

      if (data.works && data.works.length > 0) {
        // Deduplicate books by work key first
        const seenWorkKeys = new Set();
        const uniqueWorks = data.works.filter(work => {
          if (!work.key) return false;
          if (seenWorkKeys.has(work.key)) return false;
          seenWorkKeys.add(work.key);
          return true;
        });

        // Get author names for each book
        const booksWithAuthors = await Promise.all(uniqueWorks.slice(0, 12).map(async (work) => {
          try {
            // Fetch work details to get author
            const workResponse = await fetch(`https://openlibrary.org${work.key}.json`);
            const workData = await workResponse.json();

            let authorName = 'Unknown Author';
            if (workData.authors && workData.authors.length > 0) {
              // Fetch author name
              try {
                const authorKey = workData.authors[0].author?.key || workData.authors[0].key;
                if (authorKey) {
                  const authorResponse = await fetch(`https://openlibrary.org${authorKey}.json`);
                  const authorData = await authorResponse.json();
                  authorName = authorData.name || authorName;
                }
              } catch (e) {
                // Use author name from work if available
                if (workData.authors[0].name) {
                  authorName = workData.authors[0].name;
                }
              }
            }

            return {
              ...work,
              author_name: authorName,
              first_publish_date: work.first_publish_date || workData.first_publish_date || 'Unknown',
              edition_count: work.edition_count || 1,
              ebook_count_i: work.ebook_count_i || 0
            };
          } catch (error) {
            return {
              ...work,
              author_name: 'Unknown Author',
              first_publish_date: 'Unknown',
              edition_count: 1,
              ebook_count_i: 0
            };
          }
        }));

        // Display random books
        resultsContainer.innerHTML = `
          <div class="search-header">
            <h3><i class="fas fa-star"></i> Featured Books</h3>
            <span class="result-count">${booksWithAuthors.length} books</span>
          </div>
          <div class="books-grid">
            ${booksWithAuthors.map(book => this.createBookCard(book, book.author_name)).join('')}
          </div>
        `;
      } else {
        // Fallback: show message if no books found
        resultsContainer.innerHTML = `
          <div class="no-results">
            <i class="fas fa-book"></i>
            <h3>Welcome to BookTracker</h3>
            <p>Search for books by author name to get started!</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Error loading random books:', error);
      resultsContainer.innerHTML = `
        <div class="no-results">
          <i class="fas fa-book"></i>
          <h3>Welcome to BookTracker</h3>
          <p>Search for books by author name to get started!</p>
        </div>
      `;
    }
  }

  // Load book recommendations
  async loadBookRecommendations() {
    const recommendationsGrid = document.getElementById('book-recommendations-grid');
    if (!recommendationsGrid) return;

    // Show loading state
    recommendationsGrid.innerHTML = `
      <div class="loading" style="grid-column: 1 / -1;">
        <i class="fas fa-spinner fa-spin"></i> Loading book recommendations...
      </div>
    `;

    try {
      // Fetch popular books from multiple popular subjects
      const popularSubjects = ['bestsellers', 'fiction', 'mystery', 'science_fiction'];
      const allBooks = [];

      // Fetch from multiple subjects to get diverse recommendations
      for (const subject of popularSubjects.slice(0, 2)) {
        try {
          const response = await fetch(`https://openlibrary.org/subjects/${subject}.json?limit=8`);
          const data = await response.json();

          if (data.works && data.works.length > 0) {
            allBooks.push(...data.works.slice(0, 4));
          }
        } catch (error) {
          console.error(`Error fetching books for subject ${subject}:`, error);
        }
      }

      // Remove duplicates and limit to 12 books
      const uniqueBooks = [];
      const seenKeys = new Set();
      for (const book of allBooks) {
        if (!seenKeys.has(book.key) && uniqueBooks.length < 12) {
          seenKeys.add(book.key);
          uniqueBooks.push(book);
        }
      }

      if (uniqueBooks.length > 0) {
        // Get author names for each book
        const booksWithAuthors = await Promise.all(uniqueBooks.map(async (work) => {
          try {
            const workResponse = await fetch(`https://openlibrary.org${work.key}.json`);
            const workData = await workResponse.json();

            let authorName = 'Unknown Author';
            if (workData.authors && workData.authors.length > 0) {
              try {
                const authorKey = workData.authors[0].author?.key || workData.authors[0].key;
                if (authorKey) {
                  const authorResponse = await fetch(`https://openlibrary.org${authorKey}.json`);
                  const authorData = await authorResponse.json();
                  authorName = authorData.name || authorName;
                }
              } catch (e) {
                if (workData.authors[0].name) {
                  authorName = workData.authors[0].name;
                }
              }
            }

            return {
              ...work,
              author_name: authorName,
              first_publish_date: work.first_publish_date || workData.first_publish_date || 'Unknown',
              edition_count: work.edition_count || 1,
              ebook_count_i: work.ebook_count_i || 0
            };
          } catch (error) {
            return {
              ...work,
              author_name: 'Unknown Author',
              first_publish_date: 'Unknown',
              edition_count: 1,
              ebook_count_i: 0
            };
          }
        }));

        recommendationsGrid.innerHTML = booksWithAuthors.map(book =>
          this.createBookCard(book, book.author_name)
        ).join('');
      } else {
        recommendationsGrid.innerHTML = `
          <div class="no-results" style="grid-column: 1 / -1;">
            <p>No book recommendations available at the moment.</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Error loading book recommendations:', error);
      recommendationsGrid.innerHTML = `
        <div class="no-results" style="grid-column: 1 / -1;">
          <p>Unable to load book recommendations.</p>
        </div>
      `;
    }
  }

  // Load author recommendations
  async loadAuthorRecommendations() {
    const carousel = document.getElementById('author-recommendations-carousel');
    if (!carousel) return;

    // Show loading state
    carousel.innerHTML = `
      <div class="loading" style="width: 100%;">
        <i class="fas fa-spinner fa-spin"></i> Loading author recommendations...
      </div>
    `;

    try {
      // Fetch popular authors directly using author search API
      // Using popular author names to get diverse recommendations
      const popularQueries = [
        'Shakespeare', 'Dickens', 'Tolkien', 'Rowling', 'Austen',
        'Orwell', 'Hemingway', 'Twain', 'Poe', 'Fitzgerald',
        'Bronte', 'Wilde', 'Doyle', 'Christie', 'King', 'Atwood'
      ];

      const allAuthors = [];
      const seenAuthorKeys = new Set(); // Store normalized keys
      const authorMap = new Map(); // Map normalized key to best author data

      // Fetch authors in parallel batches - limit to 6 authors
      const batchSize = 3;
      for (let i = 0; i < popularQueries.length && authorMap.size < 6; i += batchSize) {
        const batch = popularQueries.slice(i, i + batchSize);

        const batchPromises = batch.map(async (query) => {
          try {
            const response = await fetch(`https://openlibrary.org/search/authors.json?q=${encodeURIComponent(query)}&limit=2`);
            const data = await response.json();

            if (data.docs && data.docs.length > 0) {
              return data.docs;
            }
            return [];
          } catch (error) {
            console.error(`Error fetching author ${query}:`, error);
            return [];
          }
        });

        const batchResults = await Promise.all(batchPromises);

        // Collect and deduplicate authors using normalized keys
        for (const authors of batchResults) {
          for (const authorDoc of authors) {
            if (authorMap.size >= 6) break; // Stop if we have enough

            const normalizedKey = this.normalizeAuthorKey(authorDoc.key);
            if (!normalizedKey) continue;

            // Check if we already have this author (by normalized key)
            const existing = authorMap.get(normalizedKey);
            if (!existing) {
              // New author - add it
              authorDoc.normalizedKey = normalizedKey;
              authorMap.set(normalizedKey, authorDoc);
              seenAuthorKeys.add(normalizedKey);
            } else {
              // Duplicate author found - decide which version to keep based on data quality
              // We prefer authors with more complete information (photo, dates, higher work count)
              const existingHasPhoto = existing.photos && existing.photos.length > 0;
              const newHasPhoto = authorDoc.photos && authorDoc.photos.length > 0;
              const existingWorkCount = existing.work_count || 0;
              const newWorkCount = authorDoc.work_count || 0;
              const existingHasDates = existing.birth_date || existing.death_date;
              const newHasDates = authorDoc.birth_date || authorDoc.death_date;

              // Determine if we should replace the existing author with this one
              // Priority: Photo > Work Count > Dates
              const shouldReplace =
                (newHasPhoto && !existingHasPhoto) || // New has photo, existing doesn't
                (newWorkCount > existingWorkCount && newHasPhoto === existingHasPhoto) || // Higher work count with same photo status
                (newHasDates && !existingHasDates && Math.abs(newWorkCount - existingWorkCount) < 100); // Has dates if work counts are similar

              if (shouldReplace) {
                authorDoc.normalizedKey = normalizedKey;
                authorMap.set(normalizedKey, authorDoc);
              }
            }
          }
          if (authorMap.size >= 6) break; // Break outer loop too
        }

        // If we have enough authors, break
        if (authorMap.size >= 6) break;
      }

      // Convert map to array for processing
      const finalAuthors = Array.from(authorMap.values());

      // Fetch detailed data only for authors that need it (if photo_id is missing)
      const authorsNeedingDetails = finalAuthors.filter(author =>
        !author.photos || author.photos.length === 0
      );

      // Fetch details in parallel only for authors without photos
      const detailPromises = authorsNeedingDetails.map(async (authorDoc) => {
        try {
          const authorResponse = await fetch(`https://openlibrary.org${authorDoc.normalizedKey || authorDoc.key}.json`);
          const authorData = await authorResponse.json();
          return {
            key: authorDoc.normalizedKey || authorDoc.key,
            authorData: authorData,
            authorDoc: authorDoc
          };
        } catch (e) {
          return {
            key: authorDoc.normalizedKey || authorDoc.key,
            authorData: null,
            authorDoc: authorDoc
          };
        }
      });

      const detailResults = await Promise.all(detailPromises);
      const detailMap = new Map(detailResults.map(r => [r.key, r]));

      // Build final author list using search data first, then supplement with details only if needed
      for (const authorDoc of finalAuthors) {
        const authorKey = authorDoc.normalizedKey || authorDoc.key;
        const detail = detailMap.get(authorKey);

        // Use search result data as primary source, only use detail data if photo is missing
        allAuthors.push({
          key: authorKey,
          name: authorDoc.name || (detail?.authorData?.name) || 'Unknown Author',
          photo_id: (authorDoc.photos && authorDoc.photos.length > 0) ? authorDoc.photos[0] :
            (detail?.authorData?.photos && detail.authorData.photos.length > 0) ? detail.authorData.photos[0] : null,
          birth_date: authorDoc.birth_date || detail?.authorData?.birth_date || null,
          death_date: authorDoc.death_date || detail?.authorData?.death_date || null,
          top_work: authorDoc.top_work || detail?.authorData?.top_work || null,
          work_count: authorDoc.work_count || detail?.authorData?.work_count || 0
        });
      }

      if (allAuthors.length > 0) {
        // Store authors for carousel
        this.authorCarouselData = allAuthors;
        this.currentAuthorIndex = 0;
        this.authorsPerView = this.getAuthorsPerView();

        // Initialize carousel
        this.renderAuthorCarousel();
        this.initAuthorCarousel();
      } else {
        console.warn('No authors found for recommendations');
        carousel.innerHTML = `
          <div class="no-results">
            <p>No author recommendations available at the moment. Please try again later.</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Error loading author recommendations:', error);
      carousel.innerHTML = `
        <div class="no-results">
          <p>Unable to load author recommendations.</p>
        </div>
      `;
    }
  }

  // Get number of authors to show per view based on screen size
  getAuthorsPerView() {
    if (window.innerWidth >= 992) return 3; // Desktop: 3 authors
    if (window.innerWidth >= 768) return 2; // Tablet: 2 authors
    return 1; // Mobile: 1 author
  }

  // Render author carousel
  renderAuthorCarousel() {
    const carousel = document.getElementById('author-recommendations-carousel');
    const dotsContainer = document.getElementById('author-carousel-dots');
    if (!carousel || !this.authorCarouselData) return;

    // Calculate total slides
    const totalSlides = Math.ceil(this.authorCarouselData.length / this.authorsPerView);

    // Render author cards
    carousel.innerHTML = this.authorCarouselData.map(author =>
      this.createAuthorCard(author)
    ).join('');

    // Update carousel position
    this.updateAuthorCarouselPosition();

    // Render dots
    dotsContainer.innerHTML = '';
    for (let i = 0; i < totalSlides; i++) {
      const dot = document.createElement('button');
      dot.className = `carousel-dot ${i === 0 ? 'active' : ''}`;
      dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
      dot.addEventListener('click', () => {
        this.currentAuthorIndex = i;
        this.updateAuthorCarouselPosition();
      });
      dotsContainer.appendChild(dot);
    }
  }

  // Initialize carousel functionality
  initAuthorCarousel() {
    const prevBtn = document.getElementById('author-carousel-prev');
    const nextBtn = document.getElementById('author-carousel-next');

    if (prevBtn && !prevBtn.dataset.listenerAdded) {
      prevBtn.dataset.listenerAdded = 'true';
      prevBtn.addEventListener('click', () => {
        const totalSlides = Math.ceil(this.authorCarouselData.length / this.authorsPerView);
        this.currentAuthorIndex = (this.currentAuthorIndex - 1 + totalSlides) % totalSlides;
        this.updateAuthorCarouselPosition();
      });
    }

    if (nextBtn && !nextBtn.dataset.listenerAdded) {
      nextBtn.dataset.listenerAdded = 'true';
      nextBtn.addEventListener('click', () => {
        const totalSlides = Math.ceil(this.authorCarouselData.length / this.authorsPerView);
        this.currentAuthorIndex = (this.currentAuthorIndex + 1) % totalSlides;
        this.updateAuthorCarouselPosition();
      });
    }

    // Handle window resize (only add once)
    if (!this.resizeHandlerAdded) {
      this.resizeHandlerAdded = true;
      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          const newAuthorsPerView = this.getAuthorsPerView();
          if (newAuthorsPerView !== this.authorsPerView && this.authorCarouselData) {
            this.authorsPerView = newAuthorsPerView;
            this.currentAuthorIndex = 0;
            this.renderAuthorCarousel();
          }
        }, 250);
      });
    }
  }

  // Update carousel position
  updateAuthorCarouselPosition() {
    const carousel = document.getElementById('author-recommendations-carousel');
    const dots = document.querySelectorAll('#author-carousel-dots .carousel-dot');

    if (!carousel) return;

    const totalSlides = Math.ceil(this.authorCarouselData.length / this.authorsPerView);

    // Ensure current index is within bounds
    if (this.currentAuthorIndex >= totalSlides) {
      this.currentAuthorIndex = totalSlides - 1;
    }
    if (this.currentAuthorIndex < 0) {
      this.currentAuthorIndex = 0;
    }

    const slideWidth = 100 / this.authorsPerView;
    const translateX = -(this.currentAuthorIndex * slideWidth);
    carousel.style.transform = `translateX(${translateX}%)`;

    // Update active dot
    dots.forEach((dot, index) => {
      dot.classList.toggle('active', index === this.currentAuthorIndex);
    });
  }

  // Create author card with image
  createAuthorCard(author) {
    const authorName = author.name || 'Unknown Author';
    const authorKey = author.key || '';
    // Open Library author photos format:
    // Using photo_id: https://covers.openlibrary.org/a/id/{photo_id}-M.jpg
    // Using OLID: https://covers.openlibrary.org/a/olid/{OLID}-M.jpg
    let photoUrl = null;
    if (author.photo_id) {
      photoUrl = `https://covers.openlibrary.org/a/id/${author.photo_id}-M.jpg`;
    } else if (authorKey) {
      // Extract OLID from key (e.g., /authors/OL123456A -> OL123456A)
      const olidMatch = authorKey.match(/OL\d+[A-Z]/);
      if (olidMatch) {
        const olid = olidMatch[0];
        photoUrl = `https://covers.openlibrary.org/a/olid/${olid}-M.jpg`;
      }
    }

    const years = author.birth_date ?
      `${author.birth_date}${author.death_date ? ` - ${author.death_date}` : ''}` :
      'Unknown';
    const workCount = author.work_count || 0;

    // Escape author name for onclick
    const escapedAuthorName = authorName.replace(/'/g, "\\'").replace(/"/g, '&quot;');

    // Create URL for author page
    const authorPageUrl = `author.html?key=${encodeURIComponent(authorKey)}&name=${encodeURIComponent(authorName)}`;

    return `
      <div class="author-card clickable" data-author-key="${authorKey}">
        <a href="${authorPageUrl}" class="author-card-link">
          <div class="author-photo">
            ${photoUrl ?
        `<img src="${photoUrl}" alt="${authorName}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';">` :
        ``
      }
            <div class="no-photo" style="${photoUrl ? 'display:none;' : ''}"><i class="fas fa-user"></i></div>
            <div class="author-overlay">
              <i class="fas fa-user"></i>
              <span>View Author</span>
            </div>
          </div>
          <div class="author-info">
            <h4 class="author-name">${authorName}</h4>
            <p class="author-years">${years}</p>
            <div class="author-details">
              <span class="author-works">
                <i class="fas fa-book"></i>
                ${workCount} ${workCount === 1 ? 'Work' : 'Works'}
              </span>
            </div>
          </div>
        </a>
      </div>
    `;
  }

  // Search for books by a specific author
  searchAuthorBooks(authorName) {
    const authorSearch = document.getElementById('author-search');
    if (authorSearch) {
      authorSearch.value = authorName;
      this.searchBooks();

      // Scroll to search results
      const searchResults = document.getElementById('search-results');
      if (searchResults) {
        searchResults.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }
}

// Initialize search page when DOM is ready
// Wait for both DOM and bookTracker to be available
let searchPageInstance = null;

function initializeSearchPage() {
  console.log('Initializing search page...');
  console.log('bookTracker available:', typeof bookTracker !== 'undefined');
  console.log('DOM ready:', document.readyState);

  if (typeof bookTracker === 'undefined') {
    // If bookTracker is not ready, wait a bit and try again
    console.log('Waiting for bookTracker...');
    setTimeout(initializeSearchPage, 50);
    return;
  }

  const searchBtn = document.getElementById('search-btn');
  const authorSearch = document.getElementById('author-search');
  console.log('Search button found:', !!searchBtn);
  console.log('Author search input found:', !!authorSearch);

  if (!searchBtn || !authorSearch) {
    console.log('Waiting for DOM elements...');
    setTimeout(initializeSearchPage, 50);
    return;
  }

  searchPageInstance = new SearchPage(bookTracker);
  // Make searchPageInstance globally accessible
  window.searchPageInstance = searchPageInstance;
  bookTracker.bindModalEvents();
  console.log('Search page initialized successfully');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeSearchPage);
} else {
  // DOM is already ready, but check if bookTracker is available
  initializeSearchPage();
}

