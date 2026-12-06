from database.db_connection import fetch_all, fetch_one
from services.fine_service import FineService


class AnalyticsService:
    """Provides executive KPIs, circulation trends, TF-IDF smart search, and inventory insights."""

    @staticmethod
    def get_comprehensive_analytics(institution_id=1, branch_id=None):
        inst_id = int(institution_id)
        b_filter = " AND branch_id = ?" if branch_id is not None else ""
        b_params = [int(branch_id)] if branch_id is not None else []
        summary = fetch_one(
            f"""
            SELECT
                (SELECT COUNT(*) FROM books WHERE institution_id = ? AND is_archived = 0{b_filter}) AS total_titles,
                (SELECT COALESCE(SUM(total_copies), 0) FROM books WHERE institution_id = ? AND is_archived = 0{b_filter}) AS total_copies,
                (SELECT COALESCE(SUM(available_copies), 0) FROM books WHERE institution_id = ? AND is_archived = 0{b_filter}) AS available_copies,
                (SELECT COUNT(*) FROM members WHERE institution_id = ? AND is_archived = 0 AND account_status = 'Active'{b_filter}) AS active_members,
                (SELECT COUNT(*) FROM members WHERE institution_id = ? AND is_archived = 0{b_filter}) AS total_members,
                (SELECT COUNT(*) FROM transactions WHERE institution_id = ? AND status IN ('Issued', 'Overdue'){b_filter}) AS currently_issued,
                (SELECT COUNT(*) FROM transactions WHERE institution_id = ? AND status = 'Overdue'{b_filter}) AS overdue_books,
                (SELECT COUNT(*) FROM reservations WHERE institution_id = ? AND status IN ('Pending', 'Ready'){b_filter}) AS active_reservations,
                (SELECT COUNT(*) FROM stakeholders WHERE institution_id = ?) AS total_stakeholders
            """,
            tuple(
                ([inst_id] + b_params) * 8 + [inst_id]
            ),
        ) or {}

        monthly_trends = fetch_all(
            f"""
            SELECT
                strftime('%Y-%m', issue_date) AS month,
                COUNT(*) AS issued_count,
                SUM(CASE WHEN status = 'Returned' THEN 1 ELSE 0 END) AS returned_count,
                SUM(CASE WHEN status = 'Overdue' THEN 1 ELSE 0 END) AS overdue_count
            FROM transactions
            WHERE institution_id = ?{b_filter}
            GROUP BY strftime('%Y-%m', issue_date)
            ORDER BY month ASC
            LIMIT 12
            """,
            tuple([inst_id] + b_params),
        )

        top_books = fetch_all(
            f"""
            SELECT b.book_id, b.title, b.author, b.category, b.total_copies, b.available_copies,
                   COUNT(t.transaction_id) AS borrow_count
            FROM books b
            LEFT JOIN transactions t ON b.book_id = t.book_id
            WHERE b.institution_id = ? AND b.is_archived = 0{b_filter.replace('branch_id', 'b.branch_id')}
            GROUP BY b.book_id
            ORDER BY borrow_count DESC, b.title ASC
            LIMIT 8
            """,
            tuple([inst_id] + b_params),
        )

        categories = fetch_all(
            f"""
            SELECT
                COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized') AS category,
                COUNT(*) AS title_count,
                COALESCE(SUM(total_copies), 0) AS total_copies,
                COALESCE(SUM(available_copies), 0) AS available_copies
            FROM books
            WHERE institution_id = ? AND is_archived = 0{b_filter}
            GROUP BY COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized')
            ORDER BY total_copies DESC
            """,
            tuple([inst_id] + b_params),
        )

        fine_summary = FineService.get_fine_summary(inst_id)
        return {
            "summary": summary,
            "monthly_trends": monthly_trends,
            "top_books": top_books,
            "categories": categories,
            "fines": fine_summary,
        }

    @staticmethod
    def smart_search_books(query_text, institution_id=1, limit=12):
        """TF-IDF character/word semantic search with SQL fallback for typos and natural language."""
        clean = str(query_text or "").strip()
        books = fetch_all(
            "SELECT * FROM books WHERE institution_id = ? AND is_archived = 0 ORDER BY title ASC",
            (int(institution_id),),
        )
        if not books:
            return []
        if not clean:
            return books[:limit]

        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
            from sklearn.metrics.pairwise import cosine_similarity

            corpus = [
                f"{b.get('title','')} {b.get('author','')} {b.get('category','')} {b.get('publisher','')} {b.get('isbn','')}"
                for b in books
            ]
            vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), lowercase=True)
            matrix = vec.fit_transform(corpus + [clean])
            sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()

            scored = []
            q_low = clean.lower()
            for idx, b in enumerate(books):
                score = float(sims[idx])
                if q_low in (b.get("title") or "").lower():
                    score += 0.5
                if q_low in (b.get("author") or "").lower() or q_low in (b.get("category") or "").lower():
                    score += 0.3
                if score >= 0.08:
                    item = dict(b)
                    item["relevance_score"] = round(score, 3)
                    scored.append(item)

            scored.sort(key=lambda x: x["relevance_score"], reverse=True)
            return scored[:limit]
        except Exception:
            q_low = clean.lower()
            return [
                b for b in books
                if q_low in f"{b.get('title','')} {b.get('author','')} {b.get('category','')} {b.get('isbn','')}".lower()
            ][:limit]

    @staticmethod
    def recommend_books(member_id=None, institution_id=1, limit=5):
        """Recommends popular or category-matched unread books for a member."""
        inst_id = int(institution_id)
        if member_id is None:
            return fetch_all(
                """
                SELECT b.*, COUNT(t.transaction_id) AS popularity
                FROM books b
                LEFT JOIN transactions t ON b.book_id = t.book_id
                WHERE b.institution_id = ? AND b.is_archived = 0 AND b.available_copies > 0
                GROUP BY b.book_id
                ORDER BY popularity DESC, b.available_copies DESC
                LIMIT ?
                """,
                (inst_id, int(limit)),
            )

        mid = int(member_id)
        preferred_cats = fetch_all(
            """
            SELECT DISTINCT b.category
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            WHERE t.member_id = ? AND b.category IS NOT NULL AND b.category != ''
            """,
            (mid,),
        )
        cat_set = {r["category"] for r in preferred_cats}

        candidates = fetch_all(
            """
            SELECT b.*, COUNT(t.transaction_id) AS popularity
            FROM books b
            LEFT JOIN transactions t ON b.book_id = t.book_id
            WHERE b.institution_id = ? AND b.is_archived = 0 AND b.available_copies > 0
              AND b.book_id NOT IN (
                  SELECT book_id FROM transactions WHERE member_id = ? AND status IN ('Issued', 'Overdue')
              )
            GROUP BY b.book_id
            ORDER BY popularity DESC, b.title ASC
            """,
            (inst_id, mid),
        )
        for c in candidates:
            c["match_reason"] = (
                f"Matches your '{c.get('category')}' reading interest"
                if c.get("category") in cat_set
                else "Popular in library catalog"
            )
        candidates.sort(key=lambda x: (1 if x.get("category") in cat_set else 0, x.get("popularity", 0)), reverse=True)
        return candidates[:limit]

    @staticmethod
    def get_inventory_insights(institution_id=1):
        """Flags out-of-stock, high-utilization (>=75%), or waitlisted titles for procurement."""
        rows = fetch_all(
            """
            SELECT b.book_id, b.title, b.author, b.category, b.total_copies, b.available_copies,
                   b.damaged_copies, b.lost_copies,
                   (SELECT COUNT(*) FROM reservations r WHERE r.book_id = b.book_id AND r.status = 'Pending') AS waitlist_count
            FROM books b
            WHERE b.institution_id = ? AND b.is_archived = 0
            """,
            (int(institution_id),),
        )
        insights = []
        for b in rows:
            total = b["total_copies"] or 1
            issued = max(0, b["total_copies"] - b["available_copies"])
            util_pct = round((issued / total) * 100, 1)
            if b["available_copies"] == 0 or b["waitlist_count"] > 0 or util_pct >= 75:
                b["utilization_pct"] = util_pct
                b["recommendation"] = (
                    "URGENT REORDER (Out of Stock)"
                    if b["available_copies"] == 0
                    else ("HIGH DEMAND (Waitlisted)" if b["waitlist_count"] > 0 else "WATCHLIST (High Utilization)")
                )
                insights.append(b)
        insights.sort(key=lambda x: (x["available_copies"], -x["waitlist_count"], -x["utilization_pct"]))
        return insights
