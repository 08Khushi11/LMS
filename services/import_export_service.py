import csv
import io
import os
from datetime import datetime
from database.db_connection import fetch_all, fetch_one, execute_write
from services.analytics_service import AnalyticsService
from services.audit_service import AuditService


def _safe_csv_cell(val):
    """Prevents CSV/Excel formula injection on exported text cells."""
    s = "" if val is None else str(val)
    if s.startswith(("=", "+", "-", "@")):
        return "'" + s
    return s


class ImportExportService:
    """Bulk CSV/Excel book import with dry-run validation and safe CSV/PDF/Excel exports."""

    @staticmethod
    def export_books_csv(institution_id=1) -> str:
        books = fetch_all(
            "SELECT book_id, isbn, title, author, category, publisher, rack_location, edition, total_copies, available_copies FROM books WHERE institution_id = ? AND is_archived = 0 ORDER BY book_id ASC",
            (int(institution_id),),
        )
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["book_id", "isbn", "title", "author", "category", "publisher", "rack_location", "edition", "total_copies", "available_copies"])
        for b in books:
            writer.writerow([
                b["book_id"], _safe_csv_cell(b["isbn"]), _safe_csv_cell(b["title"]),
                _safe_csv_cell(b["author"]), _safe_csv_cell(b["category"]), _safe_csv_cell(b["publisher"]),
                _safe_csv_cell(b.get("rack_location")), _safe_csv_cell(b.get("edition")),
                b["total_copies"], b["available_copies"],
            ])
        return buf.getvalue()

    @staticmethod
    def import_books_csv(csv_text: str, dry_run=False, institution_id=1, branch_id=1, actor_username="admin"):
        reader = csv.DictReader(io.StringIO(csv_text.strip()))
        required = {"isbn", "title", "author"}
        if not reader.fieldnames or not required.issubset({f.strip().lower() for f in reader.fieldnames}):
            raise ValueError("CSV must contain header columns: isbn, title, author (optional: category, publisher, total_copies, rack_location).")

        imported = 0
        skipped = 0
        errors = []
        preview = []

        for idx, raw_row in enumerate(reader, start=2):
            row = {k.strip().lower(): (v or "").strip() for k, v in raw_row.items() if k}
            isbn = row.get("isbn", "")
            title = row.get("title", "")
            author = row.get("author", "")
            category = row.get("category", "")
            publisher = row.get("publisher", "")
            rack = row.get("rack_location", "")
            try:
                copies = int(row.get("total_copies") or 1)
                if copies < 0:
                    raise ValueError("total_copies must be >= 0")
            except ValueError:
                errors.append(f"Row {idx}: invalid total_copies '{row.get('total_copies')}'")
                skipped += 1
                continue

            if not isbn or not title or not author:
                errors.append(f"Row {idx}: isbn, title, and author are required")
                skipped += 1
                continue

            if fetch_one("SELECT book_id FROM books WHERE isbn = ?", (isbn,)):
                errors.append(f"Row {idx}: ISBN '{isbn}' already exists")
                skipped += 1
                continue

            preview.append({"isbn": isbn, "title": title, "author": author, "total_copies": copies})
            if not dry_run:
                execute_write(
                    """
                    INSERT INTO books (institution_id, branch_id, isbn, title, author, category, publisher, rack_location, total_copies, available_copies)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (institution_id, branch_id, isbn, title, author, category, publisher, rack, copies, copies),
                )
            imported += 1

        if not dry_run and imported > 0:
            AuditService.log_action(
                "BULK_IMPORT_BOOKS", "book", None,
                f"Imported {imported} books (skipped {skipped})",
                username=actor_username, institution_id=institution_id,
            )
        return {"dry_run": dry_run, "imported": imported, "skipped": skipped, "errors": errors, "preview": preview[:10]}

    @staticmethod
    def generate_analytics_pdf(output_path=None, institution_id=1) -> bytes:
        from fpdf import FPDF

        data = AnalyticsService.get_comprehensive_analytics(institution_id)
        summary = data["summary"]
        fines = data["fines"]

        pdf = FPDF()
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, "Library Management System - Executive Analytics Report", ln=True)
        pdf.set_font("Helvetica", "", 10)
        pdf.cell(0, 7, f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | Institution ID: {institution_id}", ln=True)
        pdf.ln(4)

        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, "Operational KPIs", ln=True)
        pdf.set_font("Helvetica", "", 10)
        kpi_lines = [
            f"Total Book Titles: {summary.get('total_titles', 0)} | Total Copies: {summary.get('total_copies', 0)} | Available: {summary.get('available_copies', 0)}",
            f"Members: {summary.get('total_members', 0)} (Active: {summary.get('active_members', 0)}) | Stakeholders: {summary.get('total_stakeholders', 0)}",
            f"Currently Issued: {summary.get('currently_issued', 0)} | Overdue: {summary.get('overdue_books', 0)} | Active Reservations: {summary.get('active_reservations', 0)}",
            f"Fines Assessed: INR {fines.get('total_assessed', 0):.2f} | Collected: INR {fines.get('total_collected', 0):.2f} | Outstanding: INR {fines.get('total_outstanding', 0):.2f}",
        ]
        for line in kpi_lines:
            pdf.cell(0, 6, line, ln=True)

        pdf.ln(4)
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, "Top Circulated Books", ln=True)
        pdf.set_font("Helvetica", "", 9.5)
        for b in data["top_books"][:8]:
            title = str(b["title"])[:48].encode("latin-1", "replace").decode("latin-1")
            pdf.cell(0, 6, f"- {title} ({b['borrow_count']} loans, {b['available_copies']}/{b['total_copies']} avail)", ln=True)

        raw = pdf.output(dest="S")
        pdf_bytes = raw.encode("latin-1") if isinstance(raw, str) else bytes(raw)
        if output_path:
            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            with open(output_path, "wb") as f:
                f.write(pdf_bytes)
        return pdf_bytes
