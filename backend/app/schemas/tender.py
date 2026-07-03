from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import TenderStatus


class TenderBase(BaseModel):
    """Shared, client-editable fields."""

    external_id: str = Field(min_length=1, max_length=50)
    department_id: int
    title: str = Field(min_length=1, max_length=300)
    description: str | None = None
    estimated_value: Decimal = Field(gt=0)
    closing_at: datetime | None = None
    # MEAT award-criterion weights (default 60/20/20). Must sum to 100.
    w_price: int = Field(default=60, ge=0, le=100)
    w_time: int = Field(default=20, ge=0, le=100)
    w_quality: int = Field(default=20, ge=0, le=100)

    @model_validator(mode="after")
    def weights_must_sum_to_100(self):
        if self.w_price + self.w_time + self.w_quality != 100:
            raise ValueError("w_price + w_time + w_quality must sum to 100")
        return self


class TenderCreate(TenderBase):
    pass


class TenderUpdate(BaseModel):
    """Every field optional => partial update. If any weight is sent, all three
    must be sent together and still sum to 100."""

    title: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None
    estimated_value: Decimal | None = Field(default=None, gt=0)
    closing_at: datetime | None = None
    w_price: int | None = Field(default=None, ge=0, le=100)
    w_time: int | None = Field(default=None, ge=0, le=100)
    w_quality: int | None = Field(default=None, ge=0, le=100)

    @model_validator(mode="after")
    def weights_all_or_none_and_sum(self):
        weights = (self.w_price, self.w_time, self.w_quality)
        provided = [w for w in weights if w is not None]
        if provided and len(provided) != 3:
            raise ValueError("provide w_price, w_time and w_quality together")
        if len(provided) == 3 and sum(provided) != 100:
            raise ValueError("w_price + w_time + w_quality must sum to 100")
        return self


class TenderRead(TenderBase):
    model_config = ConfigDict(from_attributes=True)

    # Server-managed fields (set by the system / awarding engine).
    id: int
    status: TenderStatus
    winning_bid_id: int | None
    awarded_at: datetime | None
    award_trace: dict | None = None  # the full explained decision (after closing)
