import io
import os
import shutil
import sqlite3
from datetime import datetime
import qrcode
import database.db_connection as db_conn


def generate_book_qr_png(book: dict) -> bytes:
    """Generates a PNG QR label encoding book ID, ISBN, title, and rack location."""
    payload = (
        f"LMS-BOOK|ID:{book.get('book_id')}|ISBN:{book.get('isbn')}|"
        f"TITLE:{book.get('title')}|RACK:{book.get('rack_location','')}"
    )
    img = qrcode.make(payload)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def generate_member_qr_png(member: dict) -> bytes:
    """Generates a PNG QR code for printable Digital Member Library ID Cards."""
    payload = (
        f"LMS-MEM|ID:{member.get('member_id')}|CODE:{member.get('member_code') or ''}|"
        f"NAME:{member.get('full_name')}|TIER:{member.get('membership_tier') or 'Student'}"
    )
    img = qrcode.make(payload)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def create_database_backup(backup_dir=None) -> str:
    """Creates a consistent online SQLite backup using sqlite3.Connection.backup()."""
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    target_dir = backup_dir or os.path.join(root, "backups")
    os.makedirs(target_dir, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest_path = os.path.join(target_dir, f"library_backup_{stamp}.db")

    src = sqlite3.connect(db_conn.DB_PATH)
    dst = sqlite3.connect(dest_path)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    return dest_path


def list_database_backups(backup_dir=None):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    target_dir = backup_dir or os.path.join(root, "backups")
    if not os.path.exists(target_dir):
        return []
    files = []
    for fname in sorted(os.listdir(target_dir), reverse=True):
        if fname.endswith(".db"):
            full = os.path.join(target_dir, fname)
            files.append({
                "filename": fname,
                "path": full,
                "size_bytes": os.path.getsize(full),
                "modified_at": datetime.fromtimestamp(os.path.getmtime(full)).strftime("%Y-%m-%d %H:%M:%S"),
            })
    return files
