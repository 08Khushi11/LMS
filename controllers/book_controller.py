from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService


class BookController:
    @staticmethod
    def get_all_books(institution_id=1, limit=None, offset=0, branch_id=None):
        sql = "SELECT * FROM books WHERE institution_id = ? AND is_archived = 0"
        params = [int(institution_id)]
        if branch_id is not None:
            sql += " AND branch_id = ?"
            params.append(int(branch_id))
        sql += " ORDER BY created_at DESC, book_id DESC"
        if limit is not None:
            sql += " LIMIT ? OFFSET ?"
            params.extend([int(limit), int(offset)])
        books = fetch_all(sql, tuple(params))
        for b in books:
            b['issued_copies'] = max(0, b['total_copies'] - b['available_copies'])
        return books

    @staticmethod
    def get_book_by_id(book_id):
        try:
            bid = int(book_id)
        except (ValueError, TypeError):
            return None
        book = fetch_one("SELECT * FROM books WHERE book_id = ? AND is_archived = 0", (bid,))
        if book:
            book['issued_copies'] = max(0, book['total_copies'] - book['available_copies'])
        return book

    @staticmethod
    def get_book_by_title(title):
        clean = str(title).strip()
        if not clean:
            return None
        book = fetch_one(
            "SELECT * FROM books WHERE LOWER(title) = LOWER(?) AND is_archived = 0 LIMIT 1",
            (clean,),
        )
        if not book:
            book = fetch_one(
                "SELECT * FROM books WHERE title LIKE ? AND is_archived = 0 LIMIT 1",
                (f"%{clean}%",),
            )
        if book:
            book['issued_copies'] = max(0, book['total_copies'] - book['available_copies'])
        return book

    @staticmethod
    def search_books_autocomplete(query_text, limit=15, institution_id=1):
        clean = str(query_text).strip()
        if not clean:
            books = fetch_all(
                "SELECT * FROM books WHERE institution_id = ? AND is_archived = 0 ORDER BY title ASC LIMIT ?",
                (int(institution_id), limit),
            )
        else:
            like = f"%{clean}%"
            try:
                bid = int(clean)
            except ValueError:
                bid = -1
            query = """
                SELECT * FROM books
                WHERE institution_id = ? AND is_archived = 0
                  AND (title LIKE ? OR author LIKE ? OR isbn LIKE ? OR category LIKE ? OR rack_location LIKE ? OR book_id = ?)
                ORDER BY
                    CASE WHEN LOWER(title) LIKE LOWER(?) THEN 1 ELSE 2 END,
                    title ASC
                LIMIT ?
            """
            books = fetch_all(query, (int(institution_id), like, like, like, like, like, bid, f"{clean}%", limit))

        for b in books:
            b['issued_copies'] = max(0, b['total_copies'] - b['available_copies'])
        return books

    @staticmethod
    def add_book(
        isbn, title, author, category="", publisher="", total_copies=1,
        rack_location="", edition="", publication_year=None, institution_id=1, branch_id=1, actor_username="system"
    ):
        isbn = str(isbn).strip() if isbn else ""
        title = str(title).strip() if title else ""
        author = str(author).strip() if author else ""
        category = str(category).strip() if category else ""
        publisher = str(publisher).strip() if publisher else ""
        rack_location = str(rack_location).strip() if rack_location else ""
        edition = str(edition).strip() if edition else ""

        if not isbn:
            raise ValueError("ISBN is required.")
        if not title:
            raise ValueError("Book title is required.")
        if not author:
            raise ValueError("Author is required.")

        try:
            total_copies = int(total_copies)
        except (ValueError, TypeError):
            raise ValueError("Total copies must be a valid integer.")

        if total_copies < 0:
            raise ValueError("Total copies cannot be negative.")

        existing = fetch_one("SELECT book_id, is_archived FROM books WHERE isbn = ?", (isbn,))
        if existing:
            raise ValueError(f"A book with ISBN '{isbn}' already exists.")

        query = """
            INSERT INTO books (
                institution_id, branch_id, isbn, title, author, category, publisher,
                rack_location, edition, publication_year, total_copies, available_copies
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """
        new_id = execute_write(
            query,
            (
                int(institution_id), int(branch_id), isbn, title, author, category, publisher,
                rack_location, edition, publication_year, total_copies, total_copies,
            ),
        )
        AuditService.log_action(
            "ADD_BOOK", "book", new_id, f"Added '{title}' (ISBN {isbn}, copies={total_copies})",
            username=actor_username, institution_id=institution_id,
        )
        return new_id

    @staticmethod
    def update_book(
        book_id, isbn, title, author, category="", publisher="", total_copies=1,
        rack_location=None, edition=None, publication_year=None, actor_username="system"
    ):
        isbn = str(isbn).strip() if isbn else ""
        title = str(title).strip() if title else ""
        author = str(author).strip() if author else ""
        category = str(category).strip() if category else ""
        publisher = str(publisher).strip() if publisher else ""

        if not isbn:
            raise ValueError("ISBN is required.")
        if not title:
            raise ValueError("Book title is required.")
        if not author:
            raise ValueError("Author is required.")

        try:
            total_copies = int(total_copies)
        except (ValueError, TypeError):
            raise ValueError("Total copies must be a valid integer.")

        if total_copies < 0:
            raise ValueError("Total copies cannot be negative.")

        row = fetch_one("SELECT * FROM books WHERE book_id = ? AND is_archived = 0", (book_id,))
        if not row:
            raise ValueError("Book not found.")

        dup = fetch_one("SELECT book_id FROM books WHERE isbn = ? AND book_id != ?", (isbn, book_id))
        if dup:
            raise ValueError(f"Another book with ISBN '{isbn}' already exists.")

        old_total, available = row['total_copies'], row['available_copies']
        issued = old_total - available
        new_available = total_copies - issued

        if new_available < 0:
            raise ValueError(f"Cannot reduce total copies below currently issued copies ({issued}).")

        rack = row.get("rack_location", "") if rack_location is None else str(rack_location).strip()
        ed = row.get("edition", "") if edition is None else str(edition).strip()
        yr = row.get("publication_year") if publication_year is None else publication_year

        query = """
            UPDATE books SET
            isbn = ?, title = ?, author = ?, category = ?, publisher = ?,
            rack_location = ?, edition = ?, publication_year = ?,
            total_copies = ?, available_copies = ?, updated_at = CURRENT_TIMESTAMP
            WHERE book_id = ?
        """
        execute_write(query, (isbn, title, author, category, publisher, rack, ed, yr, total_copies, new_available, book_id))
        AuditService.log_action(
            "UPDATE_BOOK", "book", book_id, f"Updated '{title}' (copies={total_copies})",
            username=actor_username, institution_id=row.get("institution_id", 1),
        )

    @staticmethod
    def search_books(query_text, institution_id=1, branch_id=None):
        sql = """
            SELECT * FROM books
            WHERE institution_id = ? AND is_archived = 0
              AND (title LIKE ? OR author LIKE ? OR isbn LIKE ? OR category LIKE ? OR rack_location LIKE ?)
        """
        like_text = f"%{str(query_text).strip()}%"
        params = [int(institution_id), like_text, like_text, like_text, like_text, like_text]
        if branch_id is not None:
            sql += " AND branch_id = ?"
            params.append(int(branch_id))
        sql += " ORDER BY created_at DESC, book_id DESC"
        books = fetch_all(sql, tuple(params))
        for b in books:
            b['issued_copies'] = max(0, b['total_copies'] - b['available_copies'])
        return books

    @staticmethod
    def delete_book(book_id, actor_username="system"):
        row = fetch_one("SELECT * FROM books WHERE book_id = ? AND is_archived = 0", (book_id,))
        if not row:
            raise ValueError("Book not found.")
        if row['total_copies'] != row['available_copies']:
            raise ValueError("Cannot delete book while copies are currently issued.")

        active_txns = fetch_one(
            "SELECT COUNT(*) AS count FROM transactions WHERE book_id = ? AND status IN ('Issued', 'Overdue')",
            (book_id,),
        )
        if active_txns and active_txns['count'] > 0:
            raise ValueError("Cannot delete book while copies are currently issued.")

        history = fetch_one("SELECT COUNT(*) AS count FROM transactions WHERE book_id = ?", (book_id,))
        if history and history['count'] > 0:
            # Soft-archive preserves audit & historical circulation integrity without FK crash
            archived_isbn = f"{row['isbn']}__ARCH_{book_id}"
            execute_write(
                "UPDATE books SET is_archived = 1, isbn = ?, updated_at = CURRENT_TIMESTAMP WHERE book_id = ?",
                (archived_isbn, book_id),
            )
            AuditService.log_action(
                "ARCHIVE_BOOK", "book", book_id, f"Soft-archived '{row['title']}' (has historical transactions)",
                username=actor_username, institution_id=row.get("institution_id", 1),
            )
        else:
            execute_write("DELETE FROM books WHERE book_id = ?", (book_id,))
            AuditService.log_action(
                "DELETE_BOOK", "book", book_id, f"Deleted '{row['title']}'",
                username=actor_username, institution_id=row.get("institution_id", 1),
            )
