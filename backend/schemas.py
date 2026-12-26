from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RecordCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(max_length=2000)
    owner: str = Field(min_length=1, max_length=80)
    category: str


class RecordUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    owner: str | None = Field(default=None, min_length=1, max_length=80)
    category: str | None = None


class TransitionRequest(BaseModel):
    status: str


class RecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    owner: str
    category: str
    status: str
    created_at: datetime
    updated_at: datetime


class RecordListResponse(BaseModel):
    items: list[RecordResponse]
    total: int


class HealthResponse(BaseModel):
    status: str