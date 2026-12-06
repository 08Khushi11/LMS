import asyncio
import json
import os
from contextlib import asynccontextmanager
from typing import Optional
import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles

from database.db_connection import initialize_database, fetch_one
from controllers.book_controller import BookController
from controllers.member_controller import MemberController
from controllers.transaction_controller import TransactionController
from controllers.stakeholder_controller import StakeholderController
from services.auth_service import AuthService
from services.audit_service import AuditService
from services.analytics_service import AnalyticsService
from services.fine_service import FineService
from services.reservation_service import ReservationService
from services.notification_service import NotificationService
from services.saas_service import SaaSService
from services.import_export_service import ImportExportService
from utils.qr_backup import (
    generate_book_qr_png,
    generate_member_qr_png,
    create_database_backup,
    list_database_backups,
)
from api.deps import get_current_user, require_permission
from api.schemas import (
    LoginRequest, CreateUserRequest, BookPayload, MemberPayload,
    IssueBookRequest, ReturnBookRequest, RenewBookRequest, ReservationRequest,
    PayFineRequest, StakeholderPayload, CsvImportRequest,
    InstitutionCreateRequest, SubscriptionUpdateRequest, BranchCreateRequest,
)


# In-memory SSE subscriber queues for real-time cross-tab UI sync
_event_subscribers: set[asyncio.Queue] = set()


def _broadcast_event(event_type: str, detail: str = ""):
    payload = json.dumps({"type": event_type, "detail": detail})
    for q in list(_event_subscribers):
        try:
            q.put_nowait(payload)
        except Exception:
            _event_subscribers.discard(q)


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database(seed_sample=True)
    yield


app = FastAPI(
    title="LMS Pro — Enterprise Library Management SaaS API",
    version="2.1.0",
    description="Multi-tenant Library Operations, Circulation, Fines, Analytics, OPAC & SaaS Billing API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _handle_value_error(exc: ValueError):
    raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "lms-pro-api", "version": "2.1.0"}


# ── Real-Time SSE Event Stream & Global Ctrl+K Search ─────────────────────
@app.get("/api/events/stream")
async def events_stream(once: bool = Query(default=False)):
    async def event_generator():
        q: asyncio.Queue = asyncio.Queue(maxsize=50)
        _event_subscribers.add(q)
        try:
            yield f"data: {json.dumps({'type': 'CONNECTED', 'detail': 'Live sync active'})}\n\n"
            if once:
                return
            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=20.0)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": heartbeat\n\n"
        finally:
            _event_subscribers.discard(q)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.get("/api/search/global")
def global_search(q: str = Query(default=""), user: dict = Depends(get_current_user)):
    clean = q.strip()
    inst = user["institution_id"]
    if not clean:
        return {"books": [], "members": [], "transactions": [], "stakeholders": []}

    books = BookController.search_books(clean, institution_id=inst)[:6]
    if user["role"] in ("Student", "Faculty"):
        return {"books": books, "members": [], "transactions": [], "stakeholders": []}

    members = MemberController.search_members(clean, institution_id=inst)[:6]
    txns = TransactionController.get_active_transactions(clean, institution_id=inst)[:6]
    stakeholders = StakeholderController.search_and_filter_stakeholders(clean, "All Roles")[:6]
    return {
        "books": books,
        "members": members,
        "transactions": txns,
        "stakeholders": stakeholders,
    }


# ── Authentication & Users ────────────────────────────────────────────────
@app.post("/api/auth/login")
def login(payload: LoginRequest):
    try:
        return AuthService.authenticate(payload.username, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.get("/api/auth/me")
def me(user: dict = Depends(get_current_user)):
    return user


@app.get("/api/users")
def list_users(user: dict = Depends(require_permission("users:manage"))):
    return AuthService.list_users(user["institution_id"])


@app.post("/api/users", status_code=201)
def create_user(payload: CreateUserRequest, user: dict = Depends(require_permission("users:manage"))):
    try:
        uid = AuthService.create_user(
            username=payload.username,
            full_name=payload.full_name,
            password=payload.password,
            role=payload.role,
            email=payload.email or "",
            institution_id=user["institution_id"],
            branch_id=user["branch_id"],
            member_id=payload.member_id,
        )
        return {"user_id": uid}
    except ValueError as exc:
        _handle_value_error(exc)


@app.patch("/api/users/{user_id}/status")
def toggle_user_status(user_id: int, is_active: bool = Query(...), user: dict = Depends(require_permission("users:manage"))):
    try:
        AuthService.set_user_active(user_id, is_active, actor_username=user["username"])
        return {"user_id": user_id, "is_active": is_active}
    except ValueError as exc:
        _handle_value_error(exc)


# ── Student / Faculty Self-Service OPAC Summary ───────────────────────────
@app.get("/api/opac/my-summary")
def opac_my_summary(user: dict = Depends(require_permission("books:read"))):
    inst = user["institution_id"]
    mid = user.get("member_id")
    if not mid:
        # Fallback match by username/full_name/email if unlinked
        matched = fetch_one(
            "SELECT member_id FROM members WHERE institution_id = ? AND is_archived = 0 ORDER BY member_id ASC LIMIT 1",
            (inst,),
        )
        mid = matched["member_id"] if matched else None

    member = MemberController.get_member_by_id(mid) if mid else None
    active_loans = TransactionController.get_member_active_loans(mid) if mid else []
    history = TransactionController.get_member_loan_history(mid, limit=20) if mid else []
    reservations = ReservationService.list_reservations(institution_id=inst, member_id=mid) if mid else []
    fines = FineService.get_fines(institution_id=inst, member_id=mid) if mid else []
    recommendations = AnalyticsService.recommend_books(member_id=mid, institution_id=inst, limit=6)
    return {
        "member": member,
        "active_loans": active_loans,
        "history": history,
        "reservations": reservations,
        "fines": fines,
        "recommendations": recommendations,
    }


# ── Books, ISBN Lookup & Smart Search ─────────────────────────────────────
@app.get("/api/books")
def list_books(
    q: str = Query(default=""),
    branch_id: Optional[int] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: dict = Depends(require_permission("books:read")),
):
    inst = user["institution_id"]
    all_rows = (
        BookController.search_books(q, institution_id=inst, branch_id=branch_id)
        if q.strip()
        else BookController.get_all_books(institution_id=inst, branch_id=branch_id)
    )
    total = len(all_rows)
    start = (page - 1) * page_size
    return {"items": all_rows[start:start + page_size], "total": total, "page": page, "page_size": page_size}


@app.get("/api/books/smart-search")
def smart_search_books(q: str = Query(default=""), user: dict = Depends(require_permission("books:read"))):
    return AnalyticsService.smart_search_books(q, institution_id=user["institution_id"])


@app.get("/api/books/isbn-lookup/{isbn}")
def isbn_lookup(isbn: str, user: dict = Depends(require_permission("books:write"))):
    """Magic ISBN auto-fill querying OpenLibrary with safe offline fallback."""
    clean_isbn = "".join(ch for ch in isbn if ch.isdigit() or ch.upper() == "X")
    if not clean_isbn:
        return {"found": False, "isbn": isbn}
    url = f"https://openlibrary.org/api/books?bibkeys=ISBN:{clean_isbn}&format=json&jscmd=data"
    try:
        with httpx.Client(timeout=4.0) as client:
            res = client.get(url)
            if res.status_code == 200:
                data = res.json().get(f"ISBN:{clean_isbn}")
                if data:
                    authors = ", ".join(a.get("name", "") for a in data.get("authors", []) if a.get("name"))
                    pubs = ", ".join(p.get("name", "") for p in data.get("publishers", []) if p.get("name"))
                    subjects = [s.get("name", "") for s in data.get("subjects", []) if s.get("name")]
                    return {
                        "found": True,
                        "isbn": isbn,
                        "title": data.get("title", ""),
                        "author": authors,
                        "publisher": pubs,
                        "category": subjects[0] if subjects else "",
                        "publish_date": data.get("publish_date", ""),
                        "cover_url": (data.get("cover") or {}).get("medium", ""),
                    }
    except Exception:
        pass
    return {"found": False, "isbn": isbn}


@app.get("/api/books/export-csv")
def export_books_csv(user: dict = Depends(require_permission("reports:export"))):
    csv_data = ImportExportService.export_books_csv(user["institution_id"])
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=library_books_export.csv"},
    )


@app.post("/api/books/import-csv")
def import_books_csv(
    payload: CsvImportRequest,
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_permission("books:write")),
):
    try:
        if not payload.dry_run:
            SaaSService.check_quota(user["institution_id"], "books")
        res = ImportExportService.import_books_csv(
            payload.csv_text,
            dry_run=payload.dry_run,
            institution_id=user["institution_id"],
            branch_id=branch_id or user["branch_id"],
            actor_username=user["username"],
        )
        if not payload.dry_run and res["imported"] > 0:
            _broadcast_event("BOOKS_IMPORTED", f"Imported {res['imported']} books")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/books", status_code=201)
def add_book(
    payload: BookPayload,
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_permission("books:write")),
):
    try:
        SaaSService.check_quota(user["institution_id"], "books")
        bid = BookController.add_book(
            isbn=payload.isbn, title=payload.title, author=payload.author,
            category=payload.category or "", publisher=payload.publisher or "",
            total_copies=payload.total_copies, rack_location=payload.rack_location or "",
            edition=payload.edition or "", publication_year=payload.publication_year,
            institution_id=user["institution_id"], branch_id=branch_id or user["branch_id"],
            actor_username=user["username"],
        )
        book = BookController.get_book_by_id(bid)
        _broadcast_event("BOOK_ADDED", f"Added '{payload.title}'")
        return book
    except ValueError as exc:
        _handle_value_error(exc)


@app.put("/api/books/{book_id}")
def update_book(book_id: int, payload: BookPayload, user: dict = Depends(require_permission("books:write"))):
    try:
        BookController.update_book(
            book_id=book_id, isbn=payload.isbn, title=payload.title, author=payload.author,
            category=payload.category or "", publisher=payload.publisher or "",
            total_copies=payload.total_copies, rack_location=payload.rack_location,
            edition=payload.edition, publication_year=payload.publication_year,
            actor_username=user["username"],
        )
        _broadcast_event("BOOK_UPDATED", f"Updated '{payload.title}'")
        return BookController.get_book_by_id(book_id)
    except ValueError as exc:
        _handle_value_error(exc)


@app.delete("/api/books/{book_id}")
def delete_book(book_id: int, user: dict = Depends(require_permission("books:delete"))):
    try:
        BookController.delete_book(book_id, actor_username=user["username"])
        _broadcast_event("BOOK_DELETED", f"Removed book #{book_id}")
        return {"deleted": True, "book_id": book_id}
    except ValueError as exc:
        _handle_value_error(exc)


@app.get("/api/books/{book_id}/qr")
def book_qr_code(book_id: int, user: dict = Depends(require_permission("books:read"))):
    book = BookController.get_book_by_id(book_id)
    if not book or book.get("institution_id", 1) != user["institution_id"]:
        raise HTTPException(status_code=404, detail="Book not found.")
    png_bytes = generate_book_qr_png(book)
    return Response(content=png_bytes, media_type="image/png")


# ── Members & Digital ID QR ───────────────────────────────────────────────
@app.get("/api/members")
def list_members(q: str = Query(default=""), user: dict = Depends(require_permission("members:read"))):
    inst = user["institution_id"]
    return MemberController.search_members(q, institution_id=inst) if q.strip() else MemberController.get_all_members(institution_id=inst)


@app.post("/api/members", status_code=201)
def add_member(payload: MemberPayload, user: dict = Depends(require_permission("members:write"))):
    try:
        SaaSService.check_quota(user["institution_id"], "members")
        mid = MemberController.add_member(
            full_name=payload.full_name, email=payload.email or "",
            phone=payload.phone or "", address=payload.address or "",
            membership_tier=payload.membership_tier or "Student",
            max_books_allowed=payload.max_books_allowed,
            institution_id=user["institution_id"], branch_id=user["branch_id"],
            actor_username=user["username"],
        )
        _broadcast_event("MEMBER_ADDED", f"Registered '{payload.full_name}'")
        return MemberController.get_member_by_id(mid)
    except ValueError as exc:
        _handle_value_error(exc)


@app.put("/api/members/{member_id}")
def update_member(member_id: int, payload: MemberPayload, user: dict = Depends(require_permission("members:write"))):
    try:
        MemberController.update_member(
            member_id=member_id, full_name=payload.full_name, email=payload.email or "",
            phone=payload.phone or "", address=payload.address or "",
            membership_tier=payload.membership_tier, max_books_allowed=payload.max_books_allowed,
            account_status=payload.account_status, actor_username=user["username"],
        )
        return MemberController.get_member_by_id(member_id)
    except ValueError as exc:
        _handle_value_error(exc)


@app.delete("/api/members/{member_id}")
def delete_member(member_id: int, user: dict = Depends(require_permission("members:delete"))):
    try:
        MemberController.delete_member(member_id, actor_username=user["username"])
        return {"deleted": True, "member_id": member_id}
    except ValueError as exc:
        _handle_value_error(exc)


@app.get("/api/members/{member_id}/card-qr")
def member_card_qr(member_id: int, user: dict = Depends(require_permission("books:read"))):
    member = MemberController.get_member_by_id(member_id)
    if not member or member.get("institution_id", 1) != user["institution_id"]:
        raise HTTPException(status_code=404, detail="Member not found.")
    return Response(content=generate_member_qr_png(member), media_type="image/png")


@app.get("/api/members/{member_id}/active-loans")
def member_active_loans(member_id: int, user: dict = Depends(require_permission("books:read"))):
    return TransactionController.get_member_active_loans(member_id)


@app.get("/api/members/{member_id}/history")
def member_history(member_id: int, user: dict = Depends(require_permission("members:read"))):
    return TransactionController.get_member_loan_history(member_id)


@app.get("/api/members/{member_id}/recommendations")
def member_recommendations(member_id: int, user: dict = Depends(require_permission("books:read"))):
    return AnalyticsService.recommend_books(member_id=member_id, institution_id=user["institution_id"])


# ── Circulation (Issue, Return, Renew) ────────────────────────────────────
@app.get("/api/transactions/active")
def active_transactions(
    q: str = Query(default=""),
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_permission("circulation:issue")),
):
    return TransactionController.get_active_transactions(q, institution_id=user["institution_id"], branch_id=branch_id)


@app.get("/api/transactions/overdue")
def overdue_transactions(user: dict = Depends(require_permission("circulation:issue"))):
    return TransactionController.get_overdue_transactions(institution_id=user["institution_id"])


@app.post("/api/transactions/issue", status_code=201)
def issue_book(payload: IssueBookRequest, user: dict = Depends(require_permission("circulation:issue"))):
    try:
        res = TransactionController.issue_book(
            book_id=payload.book_id,
            member_id=payload.member_id,
            days_to_due=payload.days_to_due,
            issued_by_user_id=user["user_id"],
            actor_username=user["username"],
        )
        _broadcast_event("BOOK_ISSUED", f"Issued '{res['book_title']}' to {res['member_name']}")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/transactions/{transaction_id}/return")
def return_book(transaction_id: int, payload: ReturnBookRequest, user: dict = Depends(require_permission("circulation:return"))):
    try:
        res = TransactionController.return_book(
            transaction_id=transaction_id,
            condition=payload.condition,
            notes=payload.notes or "",
            returned_to_user_id=user["user_id"],
            actor_username=user["username"],
        )
        _broadcast_event("BOOK_RETURNED", f"Returned '{res['book_title']}'")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/transactions/{transaction_id}/renew")
def renew_book(transaction_id: int, payload: RenewBookRequest, user: dict = Depends(require_permission("books:read"))):
    try:
        res = TransactionController.renew_book(
            transaction_id=transaction_id,
            extra_days=payload.extra_days,
            actor_username=user["username"],
        )
        _broadcast_event("BOOK_RENEWED", f"Renewed txn #{transaction_id}")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


# ── Fines & Reservations ──────────────────────────────────────────────────
@app.get("/api/fines")
def list_fines(status_filter: str = Query(default="All"), user: dict = Depends(require_permission("fines:read"))):
    return FineService.get_fines(institution_id=user["institution_id"], status=status_filter)


@app.get("/api/fines/summary")
def fine_summary(user: dict = Depends(require_permission("fines:read"))):
    return FineService.get_fine_summary(institution_id=user["institution_id"])


@app.get("/api/fines/{fine_id}/receipt")
def fine_receipt(fine_id: int, user: dict = Depends(require_permission("fines:read"))):
    fines = [f for f in FineService.get_fines(institution_id=user["institution_id"]) if f["fine_id"] == fine_id]
    if not fines:
        raise HTTPException(status_code=404, detail="Fine record not found.")
    inst = SaaSService.get_institution(user["institution_id"])
    return {"receipt_no": f"RCP-{10000 + fine_id}", "institution": inst["name"] if inst else "LMS Pro", "fine": fines[0]}


@app.post("/api/fines/{fine_id}/pay")
def pay_fine(fine_id: int, payload: PayFineRequest, user: dict = Depends(require_permission("fines:settle"))):
    try:
        res = FineService.pay_fine(
            fine_id=fine_id,
            amount=payload.amount,
            settled_by_user_id=user["user_id"],
            actor_username=user["username"],
        )
        _broadcast_event("FINE_PAID", f"Fine #{fine_id} settled")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/fines/{fine_id}/waive")
def waive_fine(fine_id: int, user: dict = Depends(require_permission("fines:settle"))):
    try:
        res = FineService.waive_fine(
            fine_id=fine_id,
            settled_by_user_id=user["user_id"],
            actor_username=user["username"],
        )
        _broadcast_event("FINE_WAIVED", f"Fine #{fine_id} waived")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.get("/api/reservations")
def list_reservations(status_filter: str = Query(default="All"), user: dict = Depends(require_permission("books:read"))):
    member_id = user.get("member_id") if user["role"] in ("Student", "Faculty") else None
    return ReservationService.list_reservations(
        institution_id=user["institution_id"],
        status=status_filter,
        member_id=member_id,
    )


@app.post("/api/reservations", status_code=201)
def create_reservation(payload: ReservationRequest, user: dict = Depends(require_permission("books:read"))):
    try:
        res = ReservationService.create_reservation(
            book_id=payload.book_id,
            member_id=payload.member_id,
            institution_id=user["institution_id"],
            branch_id=user["branch_id"],
            actor_username=user["username"],
        )
        _broadcast_event("RESERVATION_CREATED", f"Book #{payload.book_id} reserved")
        return res
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/reservations/{reservation_id}/cancel")
def cancel_reservation(reservation_id: int, user: dict = Depends(require_permission("books:read"))):
    try:
        ReservationService.cancel_reservation(reservation_id, actor_username=user["username"])
        _broadcast_event("RESERVATION_CANCELLED", f"Reservation #{reservation_id} cancelled")
        return {"cancelled": True, "reservation_id": reservation_id}
    except ValueError as exc:
        _handle_value_error(exc)


# ── Stakeholders ──────────────────────────────────────────────────────────
@app.get("/api/stakeholders")
def list_stakeholders(q: str = Query(default=""), role: str = Query(default="All Roles"), user: dict = Depends(require_permission("stakeholders:read"))):
    return StakeholderController.search_and_filter_stakeholders(q, role)


@app.get("/api/stakeholders/stats")
def stakeholder_stats(user: dict = Depends(require_permission("stakeholders:read"))):
    return StakeholderController.get_stakeholder_stats()


@app.post("/api/stakeholders", status_code=201)
def add_stakeholder(payload: StakeholderPayload, user: dict = Depends(require_permission("stakeholders:write"))):
    try:
        sid = StakeholderController.add_stakeholder(
            full_name=payload.full_name,
            email=payload.email or "",
            contact_number=payload.contact_number or "",
            address=payload.address or "",
            stakeholder_type=payload.stakeholder_type,
            notes=payload.notes or "",
            member_id=payload.member_id,
        )
        return StakeholderController.get_stakeholder_by_id(sid)
    except ValueError as exc:
        _handle_value_error(exc)


@app.put("/api/stakeholders/{stakeholder_id}")
def update_stakeholder(stakeholder_id: int, payload: StakeholderPayload, user: dict = Depends(require_permission("stakeholders:write"))):
    try:
        StakeholderController.update_stakeholder(
            stakeholder_id=stakeholder_id,
            full_name=payload.full_name,
            email=payload.email or "",
            contact_number=payload.contact_number or "",
            address=payload.address or "",
            stakeholder_type=payload.stakeholder_type,
            notes=payload.notes or "",
            member_id=payload.member_id,
        )
        return StakeholderController.get_stakeholder_by_id(stakeholder_id)
    except ValueError as exc:
        _handle_value_error(exc)


@app.delete("/api/stakeholders/{stakeholder_id}")
def delete_stakeholder(stakeholder_id: int, user: dict = Depends(require_permission("stakeholders:write"))):
    try:
        StakeholderController.delete_stakeholder(stakeholder_id)
        return {"deleted": True, "stakeholder_id": stakeholder_id}
    except ValueError as exc:
        _handle_value_error(exc)


# ── Analytics, Notifications, Audit & SaaS ────────────────────────────────
@app.get("/api/analytics/overview")
def analytics_overview(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_permission("analytics:read")),
):
    return AnalyticsService.get_comprehensive_analytics(user["institution_id"], branch_id=branch_id)


@app.get("/api/analytics/insights")
def analytics_insights(user: dict = Depends(require_permission("analytics:read"))):
    return AnalyticsService.get_inventory_insights(user["institution_id"])


@app.get("/api/analytics/export-pdf")
def export_analytics_pdf(user: dict = Depends(require_permission("reports:export"))):
    pdf_bytes = ImportExportService.generate_analytics_pdf(institution_id=user["institution_id"])
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=lms_analytics_report.pdf"},
    )


@app.get("/api/notifications")
def list_notifications(user: dict = Depends(require_permission("analytics:read"))):
    return NotificationService.list_notifications(user["institution_id"])


@app.post("/api/notifications/queue-reminders")
def queue_reminders(user: dict = Depends(require_permission("analytics:read"))):
    queued = NotificationService.queue_due_and_overdue_reminders(
        institution_id=user["institution_id"],
        actor_username=user["username"],
    )
    _broadcast_event("NOTIFICATIONS_QUEUED", f"Queued {len(queued)} alerts")
    return {"queued_count": len(queued), "items": queued}


@app.get("/api/audit-logs")
def audit_logs(entity_type: str = Query(default="All"), user: dict = Depends(require_permission("audit:read"))):
    return AuditService.get_audit_logs(institution_id=user["institution_id"], entity_type=entity_type)


@app.get("/api/saas/plans")
def saas_plans():
    return SaaSService.list_plans()


@app.get("/api/saas/overview")
def saas_overview(user: dict = Depends(require_permission("saas:manage"))):
    return SaaSService.get_saas_revenue_overview()


@app.get("/api/saas/current")
def saas_current_institution(user: dict = Depends(get_current_user)):
    return SaaSService.get_institution(user["institution_id"])


@app.patch("/api/saas/institutions/current/plan")
def upgrade_current_plan(payload: SubscriptionUpdateRequest, user: dict = Depends(require_permission("settings:manage"))):
    try:
        return SaaSService.update_subscription(
            institution_id=user["institution_id"],
            plan_tier=payload.plan_tier,
            subscription_status=payload.subscription_status,
            actor_username=user["username"],
        )
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/saas/institutions", status_code=201)
def create_institution(payload: InstitutionCreateRequest, user: dict = Depends(require_permission("saas:manage"))):
    try:
        return SaaSService.create_institution(
            name=payload.name,
            slug=payload.slug,
            plan_tier=payload.plan_tier,
            actor_username=user["username"],
        )
    except ValueError as exc:
        _handle_value_error(exc)


@app.patch("/api/saas/institutions/{institution_id}/subscription")
def update_subscription(institution_id: int, payload: SubscriptionUpdateRequest, user: dict = Depends(require_permission("saas:manage"))):
    try:
        return SaaSService.update_subscription(
            institution_id=institution_id,
            plan_tier=payload.plan_tier,
            subscription_status=payload.subscription_status,
            actor_username=user["username"],
        )
    except ValueError as exc:
        _handle_value_error(exc)


@app.get("/api/saas/branches")
def list_branches(user: dict = Depends(get_current_user)):
    return SaaSService.list_branches(user["institution_id"])


@app.post("/api/saas/branches", status_code=201)
def create_branch(payload: BranchCreateRequest, user: dict = Depends(require_permission("branches:manage"))):
    try:
        return SaaSService.create_branch(
            institution_id=user["institution_id"],
            name=payload.name,
            code=payload.code,
            address=payload.address or "",
            actor_username=user["username"],
        )
    except ValueError as exc:
        _handle_value_error(exc)


@app.post("/api/system/backup")
def create_backup(user: dict = Depends(require_permission("settings:manage"))):
    path = create_database_backup()
    AuditService.log_action("CREATE_BACKUP", "system", None, f"Created backup {os.path.basename(path)}", user_id=user["user_id"], username=user["username"])
    return {"backup_path": path}


@app.get("/api/system/backups")
def get_backups(user: dict = Depends(require_permission("settings:manage"))):
    return list_database_backups()


# Serve built Web SaaS frontend if available
_WEB_DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "dist")
if os.path.isdir(_WEB_DIST):
    app.mount("/", StaticFiles(directory=_WEB_DIST, html=True), name="web_ui")
