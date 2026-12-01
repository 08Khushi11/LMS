from typing import Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str
    password: str


class CreateUserRequest(BaseModel):
    username: str
    full_name: str
    password: str = Field(min_length=6)
    role: str = "Staff"
    email: Optional[str] = ""
    member_id: Optional[int] = None


class BookPayload(BaseModel):
    isbn: str
    title: str
    author: str
    category: Optional[str] = ""
    publisher: Optional[str] = ""
    rack_location: Optional[str] = ""
    edition: Optional[str] = ""
    publication_year: Optional[int] = None
    total_copies: int = Field(default=1, ge=0)


class MemberPayload(BaseModel):
    full_name: str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    address: Optional[str] = ""
    membership_tier: Optional[str] = "Student"
    max_books_allowed: Optional[int] = None
    account_status: Optional[str] = "Active"


class IssueBookRequest(BaseModel):
    book_id: int
    member_id: int
    days_to_due: int = Field(default=14, ge=1, le=180)


class ReturnBookRequest(BaseModel):
    condition: str = "Good"
    notes: Optional[str] = ""


class RenewBookRequest(BaseModel):
    extra_days: int = Field(default=14, ge=1, le=90)


class ReservationRequest(BaseModel):
    book_id: int
    member_id: int


class PayFineRequest(BaseModel):
    amount: Optional[float] = None


class StakeholderPayload(BaseModel):
    full_name: str
    email: Optional[str] = ""
    contact_number: Optional[str] = ""
    address: Optional[str] = ""
    stakeholder_type: str = "Student"
    notes: Optional[str] = ""
    member_id: Optional[int] = None


class CsvImportRequest(BaseModel):
    csv_text: str
    dry_run: bool = True


class InstitutionCreateRequest(BaseModel):
    name: str
    slug: Optional[str] = None
    plan_tier: str = "Standard"


class SubscriptionUpdateRequest(BaseModel):
    plan_tier: str
    subscription_status: str = "Active"


class BranchCreateRequest(BaseModel):
    name: str
    code: str
    address: Optional[str] = ""
