// Common Book Tracker functionality shared across pages
class BookTracker {
    constructor() {
        this.library = this.loadLibrary();
        this.currentBook = null;
    }

    // Enhanced book cover fetching from multiple sources
    async fetchBookCover(book, title, author) {
        // Try multiple sources for book covers
        const sources = [];

        // 1. Open Library cover (if cover_id exists)
        if (book.cover_id) {
            sources.push(`https://covers.openlibrary.org/b/id/${book.cover_id}-L.jpg`);
        }

        // 2. Open Library ISBN cover (if ISBN exists)
        if (book.isbn && book.isbn.length > 0) {
            const isbn = Array.isArray(book.isbn) ? book.isbn[0] : book.isbn;
            sources.push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`);
        }

        // 3. Google Books API (using title and author)
        if (title && author) {
            const query = encodeURIComponent(`${title} ${author}`);
            sources.push(`https://books.google.com/books/content?id=${query}&printsec=frontcover&img=1&zoom=1&source=gbs_api`);
        }

        // Try each source until one works
        for (const url of sources) {
            try {
                const response = await fetch(url, { method: 'HEAD' });
                if (response.ok) {
                    return url;
                }
            } catch (error) {
                // Continue to next source
                continue;
            }
        }

        return null;
    }

    // Get cover URL from book data (synchronous, for immediate display)
    getCoverUrl(book) {
        // Try cover_id first (most reliable)
        if (book.cover_id) {
            return `https://covers.openlibrary.org/b/id/${book.cover_id}-M.jpg`;
        }

        // Try ISBN
        if (book.isbn && book.isbn.length > 0) {
            const isbn = Array.isArray(book.isbn) ? book.isbn[0] : book.isbn;
            return `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
        }

        // Try cover_i (alternative field name)
        if (book.cover_i) {
            return `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`;
        }

        return null;
    }

    async fetchBookDescription(bookKey) {
        try {
            console.log('Fetching description for book:', bookKey);
            // Fetch detailed book information
            const response = await fetch(`https://openlibrary.org${bookKey}.json`);
            const bookData = await response.json();
            console.log('Book data received:', bookData);

            // Try to get description from different sources
            let description = '';

            // Try description field first
            if (bookData.description) {
                if (typeof bookData.description === 'string') {
                    description = bookData.description;
                } else if (bookData.description.value) {
                    description = bookData.description.value;
                }
            }

            // Try excerpt if no description
            if (!description && bookData.excerpts && bookData.excerpts.length > 0) {
                description = bookData.excerpts[0].text;
            }

            // Try first sentence if available
            if (!description && bookData.first_sentence) {
                if (typeof bookData.first_sentence === 'string') {
                    description = bookData.first_sentence;
                } else if (bookData.first_sentence.value) {
                    description = bookData.first_sentence.value;
                }
            }

            // Clean up the description
            if (description) {
                // Remove HTML tags and clean up text
                description = description.replace(/<[^>]*>/g, '');
                description = description.replace(/\s+/g, ' ').trim();

                // Limit length to reasonable size
                if (description.length > 500) {
                    description = description.substring(0, 500) + '...';
                }
            }

            return description;
        } catch (error) {
            console.error('Error fetching book description:', error);
            return null;
        }
    }

    // Wrapper function for HTML onclick events
    openBookModalAsync(bookKey, title, author, year, edition, hasEbook, coverUrl) {
        console.log('Opening book modal for:', title);
        this.openBookModal(bookKey, title, author, year, edition, hasEbook, coverUrl);
    }

    async openBookModal(bookKey, title, author, year, edition, hasEbook, coverUrl) {
        // Try to fetch additional book data including ISBN and genres
        let isbn = null;
        let genres = [];
        try {
            const response = await fetch(`https://openlibrary.org${bookKey}.json`);
            const bookData = await response.json();
            if (bookData.isbn) {
                isbn = Array.isArray(bookData.isbn) ? bookData.isbn[0] : bookData.isbn;
            }
            // Extract genres/subjects
            if (bookData.subjects) {
                genres = Array.isArray(bookData.subjects) ? bookData.subjects.slice(0, 3) : [bookData.subjects];
            } else if (bookData.subject) {
                genres = Array.isArray(bookData.subject) ? bookData.subject.slice(0, 3) : [bookData.subject];
            }
            // Also try to get better cover if not provided
            if (!coverUrl && bookData.covers && bookData.covers.length > 0) {
                coverUrl = `https://covers.openlibrary.org/b/id/${bookData.covers[0]}-M.jpg`;
            }
        } catch (error) {
            console.log('Could not fetch additional book data');
        }

        this.currentBook = {
            key: bookKey,
            title: title,
            author: author,
            year: year,
            edition: edition,
            hasEbook: hasEbook,
            coverUrl: coverUrl,
            isbn: isbn,
            genres: genres
        };

        const modal = document.getElementById('book-modal');
        const modalTitle = document.getElementById('modal-title');
        const modalInfo = document.getElementById('modal-book-info');
        const addBtn = document.getElementById('add-to-library');
        const markReadBtn = document.getElementById('mark-read');
        const markUnreadBtn = document.getElementById('mark-unread');
        const summaryTextarea = document.getElementById('book-summary');

        modalTitle.textContent = title;

        // Show loading state for description
        modalInfo.innerHTML = `
      <div class="modal-book-cover">
        ${coverUrl ?
                `<img src="${coverUrl}" alt="${title}">` :
                `<div class="no-cover"><i class="fas fa-book"></i></div>`
            }
      </div>
      <div class="modal-book-details">
        <h4>${title}</h4>
        <p><strong>Author:</strong> ${author}</p>
        <p><strong>Published:</strong> ${year}</p>
        <p><strong>Edition:</strong> ${edition}</p>
        <p><strong>E-book:</strong> 
          <span class="${hasEbook ? 'available' : 'unavailable'}">
            <i class="fas fa-${hasEbook ? 'check' : 'times'}"></i>
            ${hasEbook ? 'Available' : 'Not Available'}
          </span>
        </p>
        <div class="book-description">
          <h5><i class="fas fa-book-open"></i> Storyline</h5>
          <div class="description-loading">
            <i class="fas fa-spinner fa-spin"></i> Loading description...
          </div>
        </div>
      </div>
    `;

        // Fetch book description
        try {
            const description = await this.fetchBookDescription(bookKey);
            const descriptionElement = modalInfo.querySelector('.book-description');
            descriptionElement.innerHTML = `
        <h5><i class="fas fa-book-open"></i> Storyline</h5>
        <div class="description-content">
          ${description || '<p class="no-description">No description available for this book.</p>'}
        </div>
      `;
        } catch (error) {
            console.error('Error fetching description:', error);
            const descriptionElement = modalInfo.querySelector('.book-description');
            descriptionElement.innerHTML = `
        <h5><i class="fas fa-book-open"></i> Storyline</h5>
        <div class="description-content">
          <p class="no-description">Unable to load description at this time.</p>
        </div>
      `;
        }

        // Check if book is already in library
        const existingBook = this.library.find(book => book.key === bookKey);
        const toggleFavouriteBtn = document.getElementById('toggle-favourite');
        
        // Hide favourite button initially if book is not in library
        if (toggleFavouriteBtn && !existingBook) {
            toggleFavouriteBtn.style.display = 'none';
        }
        
        if (existingBook) {
            // Book is already in library - show read/unread status
            addBtn.style.display = 'none';
            markReadBtn.style.display = existingBook.read ? 'none' : 'inline-block';
            markUnreadBtn.style.display = existingBook.read ? 'inline-block' : 'none';
            summaryTextarea.value = existingBook.summary || '';
            
            // Update favourite button
            if (toggleFavouriteBtn) {
                toggleFavouriteBtn.style.display = 'inline-block';
                const isFavourite = existingBook.favourite || false;
                toggleFavouriteBtn.innerHTML = isFavourite 
                    ? '<i class="fas fa-heart"></i> Remove from Favourites'
                    : '<i class="far fa-heart"></i> Add to Favourites';
                toggleFavouriteBtn.className = isFavourite 
                    ? 'action-btn favourite active' 
                    : 'action-btn favourite';
            }

            // If book is not read, automatically mark as read when opened
            if (!existingBook.read) {
                existingBook.read = true;
                existingBook.readDate = new Date().toISOString();
                this.saveLibrary();

                // Notify library page if it exists
                if (typeof updateLibraryView === 'function') {
                    updateLibraryView();
                }

                this.showNotification('Book marked as read!', 'success');
            }
        } else {
            // Book is not in library - add it and mark as read
            const book = {
                ...this.currentBook,
                read: true,
                summary: '',
                addedDate: new Date().toISOString(),
                readDate: new Date().toISOString(),
                genres: this.currentBook.genres || [],
                favourite: false
            };

            this.library.push(book);
            this.saveLibrary();

            // Notify library page if it exists
            if (typeof updateLibraryView === 'function') {
                updateLibraryView();
            }

            this.showNotification('Book added to library and marked as read!', 'success');

            // Update modal buttons
            addBtn.style.display = 'none';
            markReadBtn.style.display = 'none';
            markUnreadBtn.style.display = 'inline-block';
            summaryTextarea.value = '';
            
            // Show favourite button
            if (toggleFavouriteBtn) {
                toggleFavouriteBtn.style.display = 'inline-block';
                toggleFavouriteBtn.innerHTML = '<i class="far fa-heart"></i> Add to Favourites';
                toggleFavouriteBtn.className = 'action-btn favourite';
            }
        }

        modal.classList.remove('hidden');
    }

    closeModal() {
        const modal = document.getElementById('book-modal');
        if (modal) {
            modal.classList.add('hidden');
        }
        this.currentBook = null;
    }

    addToLibrary() {
        if (!this.currentBook) return;

        const book = {
            ...this.currentBook,
            read: false,
            summary: '',
            addedDate: new Date().toISOString(),
            genres: this.currentBook.genres || [],
            favourite: false
        };

        this.library.push(book);
        this.saveLibrary();

        // Notify library page if it exists
        if (typeof updateLibraryView === 'function') {
            updateLibraryView();
        }

        this.closeModal();

        // Show success message
        this.showNotification('Book added to library!', 'success');
    }
    
    toggleFavourite() {
        if (!this.currentBook) return;

        const book = this.library.find(book => book.key === this.currentBook.key);
        if (book) {
            book.favourite = !(book.favourite || false);
            this.saveLibrary();

            // Update button appearance
            const toggleFavouriteBtn = document.getElementById('toggle-favourite');
            if (toggleFavouriteBtn) {
                toggleFavouriteBtn.innerHTML = book.favourite 
                    ? '<i class="fas fa-heart"></i> Remove from Favourites'
                    : '<i class="far fa-heart"></i> Add to Favourites';
                toggleFavouriteBtn.className = book.favourite 
                    ? 'action-btn favourite active' 
                    : 'action-btn favourite';
            }

            // Notify library page if it exists
            if (typeof updateLibraryView === 'function') {
                updateLibraryView();
            }

            this.showNotification(
                book.favourite ? 'Book added to favourites!' : 'Book removed from favourites!', 
                'success'
            );
        }
    }

    toggleReadStatus(read) {
        if (!this.currentBook) return;

        const book = this.library.find(book => book.key === this.currentBook.key);
        if (book) {
            book.read = read;
            this.saveLibrary();

            // Notify library page if it exists
            if (typeof updateLibraryView === 'function') {
                updateLibraryView();
            }

            this.closeModal();

            this.showNotification(`Book marked as ${read ? 'read' : 'unread'}!`, 'success');
        }
    }

    saveSummary() {
        if (!this.currentBook) return;

        const summaryTextarea = document.getElementById('book-summary');
        if (!summaryTextarea) return;

        const summary = summaryTextarea.value;
        const book = this.library.find(book => book.key === this.currentBook.key);

        if (book) {
            book.summary = summary;
            this.saveLibrary();

            // Notify library page if it exists
            if (typeof updateLibraryView === 'function') {
                updateLibraryView();
            }

            this.showNotification('Summary saved!', 'success');
        }
    }

    bindModalEvents() {
        // Modal functionality (available on both pages)
        const closeModalBtn = document.getElementById('close-modal');
        const addToLibraryBtn = document.getElementById('add-to-library');
        const markReadBtn = document.getElementById('mark-read');
        const markUnreadBtn = document.getElementById('mark-unread');
        const saveSummaryBtn = document.getElementById('save-summary');
        const toggleFavouriteBtn = document.getElementById('toggle-favourite');
        const bookModal = document.getElementById('book-modal');

        if (closeModalBtn) {
            closeModalBtn.addEventListener('click', () => this.closeModal());
        }
        if (addToLibraryBtn) {
            addToLibraryBtn.addEventListener('click', () => this.addToLibrary());
        }
        if (markReadBtn) {
            markReadBtn.addEventListener('click', () => this.toggleReadStatus(true));
        }
        if (markUnreadBtn) {
            markUnreadBtn.addEventListener('click', () => this.toggleReadStatus(false));
        }
        if (saveSummaryBtn) {
            saveSummaryBtn.addEventListener('click', () => this.saveSummary());
        }
        if (toggleFavouriteBtn) {
            toggleFavouriteBtn.addEventListener('click', () => this.toggleFavourite());
        }
        if (bookModal) {
            bookModal.addEventListener('click', (e) => {
                if (e.target.id === 'book-modal') this.closeModal();
            });
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
      <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'times' : 'info'}"></i>
      <span>${message}</span>
    `;

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    loadLibrary() {
        const saved = localStorage.getItem('bookTrackerLibrary');
        return saved ? JSON.parse(saved) : [];
    }

    saveLibrary() {
        localStorage.setItem('bookTrackerLibrary', JSON.stringify(this.library));
    }
}

// Create global instance
const bookTracker = new BookTracker();

