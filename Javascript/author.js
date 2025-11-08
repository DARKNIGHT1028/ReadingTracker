/**
 * AuthorPage - Displays detailed information about a specific author
 * 
 * This class handles:
 * - Loading and displaying author biography
 * - Displaying author's books
 * - Follow/unfollow functionality
 * - Author data normalization and deduplication
 */
class AuthorPage {
  /**
   * Initialize the AuthorPage
   * @param {Object} bookTracker - The main BookTracker instance
   */
  constructor(bookTracker) {
    this.bookTracker = bookTracker;
    this.authorKey = null;
    this.authorData = null;
    this.followedAuthors = this.loadFollowedAuthors();
    this.init();
  }

  /**
   * Initialize the author page
   * Gets author information from URL parameters and loads author data
   */
  init() {
    // Get author key and name from URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    this.authorKey = urlParams.get('key');
    this.authorName = urlParams.get('name');

    console.log('Author page initialized with:', {
      key: this.authorKey,
      name: this.authorName
    });

    if (this.authorKey) {
      // Decode the author key in case it was URL-encoded multiple times
      try {
        this.authorKey = decodeURIComponent(this.authorKey);
      } catch (e) {
        console.log('Author key is already decoded or invalid');
      }
      this.loadAuthorData();
    } else {
      this.showError('No author specified');
    }

    this.bindEvents();
  }

  bindEvents() {
    // Follow/Unfollow button
    const followBtn = document.getElementById('follow-author-btn');
    if (followBtn) {
      followBtn.addEventListener('click', () => this.toggleFollow());
    }

    // Bind modal events
    if (this.bookTracker) {
      this.bookTracker.bindModalEvents();
    }
  }

  /**
   * Normalize author key to handle different API formats
   * 
   * Ensures consistent key format across the application to prevent duplicates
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

  async loadAuthorData() {
    const loading = document.getElementById('author-loading');
    const content = document.getElementById('author-content');
    const error = document.getElementById('author-error');

    try {
      // Validate author key format
      if (!this.authorKey) {
        throw new Error('Author key is missing');
      }

      // Ensure author key starts with /
      if (!this.authorKey.startsWith('/')) {
        this.authorKey = '/' + this.authorKey;
      }

      // Ensure it's a valid author key format
      if (!this.authorKey.startsWith('/authors/') && !this.authorKey.startsWith('/a/')) {
        // Try to fix the format
        if (this.authorKey.includes('OL')) {
          const olidMatch = this.authorKey.match(/OL\d+[A-Z]/);
          if (olidMatch) {
            this.authorKey = `/authors/${olidMatch[0]}`;
          }
        }
      }

      console.log('Fetching author data for key:', this.authorKey);

      // Fetch author data
      const response = await fetch(`https://openlibrary.org${this.authorKey}.json`);
      
      if (!response.ok) {
        // Try alternative endpoint format
        if (this.authorKey.startsWith('/authors/')) {
          const altKey = this.authorKey.replace('/authors/', '/a/');
          console.log('Trying alternative key format:', altKey);
          const altResponse = await fetch(`https://openlibrary.org${altKey}.json`);
          if (altResponse.ok) {
            this.authorKey = altKey;
            this.authorData = await altResponse.json();
            this.displayAuthorData();
            await this.loadAuthorBooks();
            if (loading) loading.classList.add('hidden');
            if (content) content.classList.remove('hidden');
            if (error) error.classList.add('hidden');
            return;
          }
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      this.authorData = await response.json();
      
      if (!this.authorData) {
        throw new Error('No author data received');
      }

      console.log('Author data loaded successfully:', this.authorData);
      
      this.displayAuthorData();
      
      // Load author books
      await this.loadAuthorBooks();

      // Hide loading, show content
      if (loading) loading.classList.add('hidden');
      if (content) content.classList.remove('hidden');
      if (error) error.classList.add('hidden');
    } catch (error) {
      console.error('Error loading author data:', error);
      console.error('Author key:', this.authorKey);
      this.showError(`Failed to load author information: ${error.message}`);
    }
  }

  displayAuthorData() {
    if (!this.authorData) return;

    // Author name
    const authorName = this.authorData.name || this.authorName || 'Unknown Author';
    const nameElement = document.getElementById('author-name');
    const nameBooksElement = document.getElementById('author-name-books');
    if (nameElement) nameElement.textContent = authorName;
    if (nameBooksElement) nameBooksElement.textContent = authorName;

    // Author photo
    let photoUrl = null;
    if (this.authorData.photos && this.authorData.photos.length > 0) {
      photoUrl = `https://covers.openlibrary.org/a/id/${this.authorData.photos[0]}-L.jpg`;
    } else if (this.authorKey) {
      const olidMatch = this.authorKey.match(/OL\d+[A-Z]/);
      if (olidMatch) {
        const olid = olidMatch[0];
        photoUrl = `https://covers.openlibrary.org/a/olid/${olid}-L.jpg`;
      }
    }

    const photoImg = document.getElementById('author-photo-img');
    const photoPlaceholder = document.getElementById('author-photo-placeholder');
    if (photoUrl && photoImg) {
      photoImg.src = photoUrl;
      photoImg.style.display = 'block';
      if (photoPlaceholder) photoPlaceholder.style.display = 'none';
    } else {
      if (photoImg) photoImg.style.display = 'none';
      if (photoPlaceholder) photoPlaceholder.style.display = 'flex';
    }

    // Author years
    const years = this.authorData.birth_date ? 
      `${this.authorData.birth_date}${this.authorData.death_date ? ` - ${this.authorData.death_date}` : ''}` : 
      'Unknown';
    const yearsElement = document.getElementById('author-years');
    if (yearsElement) yearsElement.textContent = years;

    // Work count - will be updated after loading books
    const workCount = this.authorData.work_count || 0;
    const worksCountElement = document.getElementById('author-works-count');
    if (worksCountElement) {
      worksCountElement.textContent = `${workCount} ${workCount === 1 ? 'Work' : 'Works'}`;
    }

    // Biography
    this.displayBiography();

    // Follow button state
    this.updateFollowButton();
  }

  updateWorkCount(count) {
    const worksCountElement = document.getElementById('author-works-count');
    if (worksCountElement) {
      worksCountElement.textContent = `${count} ${count === 1 ? 'Work' : 'Works'}`;
    }
  }

  displayBiography() {
    const biographyElement = document.getElementById('author-biography');
    if (!biographyElement) return;

    let biography = '';
    
    // Try to get biography from different sources
    if (this.authorData.bio) {
      if (typeof this.authorData.bio === 'string') {
        biography = this.authorData.bio;
      } else if (this.authorData.bio.value) {
        biography = this.authorData.bio.value;
      }
    }

    // Try alternate_name or other fields
    if (!biography && this.authorData.alternate_names && this.authorData.alternate_names.length > 0) {
      biography = `Also known as: ${this.authorData.alternate_names.join(', ')}.`;
    }

    // Humanize and clean up biography text
    if (biography) {
      // Remove HTML tags
      biography = biography.replace(/<[^>]*>/g, '');
      
      // Remove markdown-style source links like ([Source][1].) or [Source][1]
      biography = biography.replace(/\(\[Source\]\[[^\]]+\]\)\.?/gi, '');
      biography = biography.replace(/\[Source\]\[[^\]]+\]/gi, '');
      
      // Remove markdown reference definitions like [1]:https://...
      biography = biography.replace(/\[\d+\]:\s*https?:\/\/[^\s]+/gi, '');
      
      // Remove markdown links but keep the text: [text](url) -> text
      biography = biography.replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');
      
      // Remove standalone URLs
      biography = biography.replace(/https?:\/\/[^\s\)]+/gi, '');
      
      // Remove "Looking for..." phrases that often contain links
      biography = biography.replace(/Looking for [^?]+\?/gi, '');
      
      // Remove Wikipedia-style citations like [1], [2], etc.
      biography = biography.replace(/\[\d+\]/g, '');
      
      // Remove extra whitespace but preserve sentence structure
      biography = biography.replace(/\s+/g, ' ').trim();
      
      // Fix spacing around punctuation for better readability
      // Remove spaces before punctuation
      biography = biography.replace(/\s+([.,!?;:])/g, '$1');
      // Ensure space after punctuation before letters (but not after periods in abbreviations)
      biography = biography.replace(/([.!?;:])([A-Za-z])/g, '$1 $2');
      // Fix double punctuation
      biography = biography.replace(/([.,!?;:])\s*([.,!?;:])/g, '$1');
      
      // Remove trailing punctuation issues from removed links
      biography = biography.replace(/\s+\.\s*\./g, '.');
      biography = biography.replace(/\s+\.\s*$/g, '.');
      
      // Ensure proper capitalization at the start
      if (biography.length > 0) {
        biography = biography.charAt(0).toUpperCase() + biography.slice(1);
      }
      
      // Split into paragraphs for better readability
      // Split by double spaces, periods followed by capital letters, or sentence endings
      let paragraphs = [];
      const sentences = biography.match(/[^.!?]+[.!?]+/g);
      
      if (sentences && sentences.length > 0) {
        // Group sentences into paragraphs (3-4 sentences per paragraph)
        let currentParagraph = [];
        sentences.forEach((sentence, index) => {
          const trimmedSentence = sentence.trim();
          if (trimmedSentence.length > 0) {
            currentParagraph.push(trimmedSentence);
            
            // Start new paragraph every 3-4 sentences, or after long sentences
            if (currentParagraph.length >= 3 || 
                (currentParagraph.length >= 2 && trimmedSentence.length > 150)) {
              paragraphs.push(currentParagraph.join(' '));
              currentParagraph = [];
            }
          }
        });
        
        // Add remaining sentences
        if (currentParagraph.length > 0) {
          paragraphs.push(currentParagraph.join(' '));
        }
        
        // If we have multiple paragraphs, join them with proper spacing
        if (paragraphs.length > 1) {
          biography = paragraphs.map(p => p.trim()).filter(p => p.length > 0).join('</p><p>');
          biography = `<p>${biography}</p>`;
        } else {
          biography = `<p>${paragraphs[0] || biography}</p>`;
        }
      } else {
        // If no clear sentences, just wrap in paragraph
        biography = `<p>${biography}</p>`;
      }
    }

    if (biography) {
      biographyElement.innerHTML = biography;
    } else {
      biographyElement.innerHTML = '<p class="no-biography">No biography available for this author.</p>';
    }
  }

  async loadAuthorBooks() {
    const booksGrid = document.getElementById('author-books-grid');
    if (!booksGrid || !this.authorKey) return;

    booksGrid.innerHTML = `
      <div class="loading" style="grid-column: 1 / -1;">
        <i class="fas fa-spinner fa-spin"></i> Loading books...
      </div>
    `;

    try {
      // Fetch author's works
      // Open Library uses /authors/OL123456A/works.json or /a/OL123456A/works.json format
      let worksUrl = `https://openlibrary.org${this.authorKey}/works.json?limit=50`;
      console.log('Fetching author works from:', worksUrl);
      
      let response = await fetch(worksUrl);
      
      // Try alternative format if first attempt fails
      if (!response.ok && this.authorKey.startsWith('/authors/')) {
        const altKey = this.authorKey.replace('/authors/', '/a/');
        worksUrl = `https://openlibrary.org${altKey}/works.json?limit=50`;
        console.log('Trying alternative works URL:', worksUrl);
        response = await fetch(worksUrl);
      }
      
      if (!response.ok) {
        throw new Error(`Failed to fetch author works: HTTP ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Author works data received:', data);

      // Get total work count from API response if available, otherwise use entries length
      let totalWorks = data.size || (data.entries ? data.entries.length : 0);
      
      if (data.entries && data.entries.length > 0) {
        // Deduplicate books by work key
        const seenBookKeys = new Set();
        const books = data.entries.filter(book => {
          if (!book.key) return false;
          if (seenBookKeys.has(book.key)) return false;
          seenBookKeys.add(book.key);
          return true;
        });
        
        // Update total works count to reflect deduplicated count if needed
        if (books.length < data.entries.length) {
          totalWorks = books.length;
        }
        const booksCount = document.getElementById('books-count');
        if (booksCount) {
          // Show actual count if we have more than what's displayed
          if (totalWorks > books.length) {
            booksCount.textContent = `Showing ${books.length} of ${totalWorks} books`;
          } else {
            booksCount.textContent = `${books.length} books`;
          }
        }

        // Update work count with total number of works
        this.updateWorkCount(totalWorks);

        // Get author name for book cards
        const authorName = this.authorData.name || this.authorName || 'Unknown Author';

        // Display books
        booksGrid.innerHTML = books.map(book => {
          const title = book.title || 'Unknown Title';
          const firstPublished = book.first_publish_date || 'Unknown';
          const edition = book.edition_count || 1;
          const hasEbook = book.ebook_count_i > 0;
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
        }).join('');
      } else {
        // Update work count to 0 if no books found
        this.updateWorkCount(0);
        booksGrid.innerHTML = `
          <div class="no-results" style="grid-column: 1 / -1;">
            <p>No books found for this author.</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Error loading author books:', error);
      booksGrid.innerHTML = `
        <div class="no-results" style="grid-column: 1 / -1;">
          <p>Unable to load books for this author.</p>
        </div>
      `;
    }
  }

  /**
   * Toggle follow/unfollow status for the current author
   * 
   * This function:
   * 1. Normalizes the author key to prevent duplicates
   * 2. Checks if author is already being followed
   * 3. Adds or removes author from followed list
   * 4. Deduplicates the followed authors list
   * 5. Updates the UI and notifies other pages
   */
  toggleFollow() {
    if (!this.authorKey) return;

    // Normalize the author key to ensure consistency
    const normalizedKey = this.normalizeAuthorKey(this.authorKey);
    if (!normalizedKey) return;

    // Normalize all followed authors for comparison
    // This ensures we can detect duplicates even with different key formats
    const normalizedFollowed = this.followedAuthors
      .map(key => this.normalizeAuthorKey(key))
      .filter(Boolean);
    const isFollowing = normalizedFollowed.includes(normalizedKey);
    
    if (isFollowing) {
      // Unfollow: Remove all variations of this author's key
      this.followedAuthors = this.followedAuthors.filter(key => {
        const normalized = this.normalizeAuthorKey(key);
        return normalized !== normalizedKey;
      });
      
      if (this.bookTracker && this.bookTracker.showNotification) {
        this.bookTracker.showNotification('Author unfollowed', 'info');
      }
    } else {
      // Follow: Add normalized key to prevent duplicates
      this.followedAuthors.push(normalizedKey);
      
      if (this.bookTracker && this.bookTracker.showNotification) {
        this.bookTracker.showNotification('Author followed!', 'success');
      }
    }

    // Deduplicate followed authors list after any changes
    // This ensures no duplicate authors exist even if they were added with different key formats
    const seenKeys = new Set();
    this.followedAuthors = this.followedAuthors.filter(key => {
      const normalized = this.normalizeAuthorKey(key);
      if (!normalized || seenKeys.has(normalized)) return false;
      seenKeys.add(normalized);
      return true;
    });

    // Save to localStorage and update UI
    this.saveFollowedAuthors();
    this.updateFollowButton();
    
    // Notify library page to refresh its followed authors section
    if (typeof updateLibraryView === 'function') {
      updateLibraryView();
    }
  }

  updateFollowButton() {
    const followBtn = document.getElementById('follow-author-btn');
    if (!followBtn || !this.authorKey) return;

    // Normalize keys for comparison
    const normalizedKey = this.normalizeAuthorKey(this.authorKey);
    const normalizedFollowed = this.followedAuthors.map(key => this.normalizeAuthorKey(key)).filter(Boolean);
    const isFollowing = normalizedKey && normalizedFollowed.includes(normalizedKey);
    
    if (isFollowing) {
      followBtn.innerHTML = '<i class="fas fa-user-check"></i><span>Following</span>';
      followBtn.classList.add('following');
    } else {
      followBtn.innerHTML = '<i class="fas fa-user-plus"></i><span>Follow</span>';
      followBtn.classList.remove('following');
    }
  }

  loadFollowedAuthors() {
    const saved = localStorage.getItem('bookTrackerFollowedAuthors');
    const authors = saved ? JSON.parse(saved) : [];
    
    // Normalize and deduplicate on load
    const seenKeys = new Set();
    return authors.filter(key => {
      const normalized = this.normalizeAuthorKey(key);
      if (!normalized || seenKeys.has(normalized)) return false;
      seenKeys.add(normalized);
      return true;
    }).map(key => this.normalizeAuthorKey(key)).filter(Boolean);
  }

  saveFollowedAuthors() {
    localStorage.setItem('bookTrackerFollowedAuthors', JSON.stringify(this.followedAuthors));
  }

  showError(message) {
    const loading = document.getElementById('author-loading');
    const content = document.getElementById('author-content');
    const error = document.getElementById('author-error');
    
    if (loading) loading.classList.add('hidden');
    if (content) content.classList.add('hidden');
    if (error) {
      error.classList.remove('hidden');
      const errorText = error.querySelector('p');
      if (errorText) {
        // Show a user-friendly message
        if (message.includes('HTTP 404') || message.includes('No author data')) {
          errorText.textContent = 'Author not found. The author may not exist in the database.';
        } else if (message.includes('key is missing')) {
          errorText.textContent = 'Invalid author link. Please navigate from the author recommendations.';
        } else {
          errorText.textContent = 'Unable to load author information. Please check your internet connection and try again.';
        }
      }
    }
  }
}

// Initialize author page when DOM is ready
let authorPageInstance = null;

function initializeAuthorPage() {
  if (typeof bookTracker === 'undefined') {
    setTimeout(initializeAuthorPage, 50);
    return;
  }

  authorPageInstance = new AuthorPage(bookTracker);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeAuthorPage);
} else {
  initializeAuthorPage();
}

