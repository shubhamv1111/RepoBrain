"""Request bodies accepted by the API."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

Provider = Literal["default", "openai", "anthropic", "gemini"]
CustomProvider = Literal["openai", "anthropic", "gemini"]


class LLMChoice(BaseModel):
    """Which model to use for one request. A key sent here is used once and never stored."""

    provider: Provider = "default"
    model: Optional[str] = Field(None, max_length=120)
    apiKey: Optional[str] = Field(None, max_length=400, repr=False)


class RepoCreate(BaseModel):
    repoUrl: str = Field(min_length=3, max_length=300)
    githubToken: Optional[str] = Field(None, max_length=300, repr=False)
    llm: Optional[LLMChoice] = None


class ReindexRequest(BaseModel):
    githubToken: Optional[str] = Field(None, max_length=300, repr=False)
    llm: Optional[LLMChoice] = None


class SummaryRequest(BaseModel):
    llm: Optional[LLMChoice] = None


class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    sessionId: Optional[str] = None
    llm: Optional[LLMChoice] = None


class FeedbackRequest(BaseModel):
    messageId: str
    sessionId: str
    liked: bool


class SaveKeyRequest(BaseModel):
    apiKey: Optional[str] = Field(None, max_length=400, repr=False)
    model: Optional[str] = Field(None, max_length=120)


class ActiveProviderRequest(BaseModel):
    provider: Provider
    model: Optional[str] = Field(None, max_length=120)


class TestKeyRequest(BaseModel):
    provider: CustomProvider
    apiKey: Optional[str] = Field(None, max_length=400, repr=False)
