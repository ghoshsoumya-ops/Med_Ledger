"""Modular external medical information search using free, authoritative public health APIs.

Priority authoritative sources (zero paid API keys required):
1. MedlinePlus (U.S. National Library of Medicine / NIH): https://wsearch.nlm.nih.gov/ws/query
2. OpenFDA Drug Labeling API (U.S. FDA): https://api.fda.gov/drug/label.json
3. PubMed E-utilities (NCBI / NIH) fallback: https://eutils.ncbi.nlm.nih.gov/entrez/eutils/

Privacy rule: NEVER pass patient names, patient IDs, or private medical records to this module.
Only sanitized general medical concepts/queries should be sent.
"""
from __future__ import annotations

import logging
import re
import xml.etree.ElementTree as ET
from abc import ABC, abstractmethod
from typing import Any

import httpx

logger = logging.getLogger("medledger.nexa.search")

_TAG_RE = re.compile(r"<[^>]+>")


def _strip_html(text: str) -> str:
    return re.sub(r"\s+", " ", _TAG_RE.sub(" ", text or "")).strip()


def _sanitize_topic_query(raw_query: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9\s\-/()]", " ", raw_query or "")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:120]


class ExternalMedicalSearchProvider(ABC):
    """Modular interface so additional approved providers can be swapped in cleanly."""

    @abstractmethod
    def search(self, query: str, *, is_drug_query: bool = False, limit: int = 4) -> dict[str, Any]:
        raise NotImplementedError


class PublicHealthApisSearchProvider(ExternalMedicalSearchProvider):
    """Free official NIH MedlinePlus, OpenFDA, and NCBI PubMed search provider."""

    name = "nih_fda_public_apis"

    def search(self, query: str, *, is_drug_query: bool = False, limit: int = 4) -> dict[str, Any]:
        topic = _sanitize_topic_query(query)
        if not topic:
            return {
                "provider": self.name,
                "status": "empty_query",
                "results": [],
                "error": None,
            }

        results: list[dict[str, str]] = []
        errors: list[str] = []

        if is_drug_query:
            fda_hits, fda_err = self._search_openfda(topic, limit=min(2, limit))
            results.extend(fda_hits)
            if fda_err:
                errors.append(fda_err)

        ml_hits, ml_err = self._search_medlineplus(topic, limit=limit)
        for hit in ml_hits:
            if len(results) >= limit:
                break
            if all(r["url"] != hit["url"] for r in results):
                results.append(hit)
        if ml_err:
            errors.append(ml_err)

        if len(results) < 2:
            pm_hits, pm_err = self._search_pubmed(topic, limit=max(1, limit - len(results)))
            for hit in pm_hits:
                if len(results) >= limit:
                    break
                if all(r["url"] != hit["url"] for r in results):
                    results.append(hit)
            if pm_err:
                errors.append(pm_err)

        status = "ok" if results else ("unavailable" if errors else "no_results")
        return {
            "provider": self.name,
            "status": status,
            "query": topic,
            "results": results[:limit],
            "error": "; ".join(errors) if (not results and errors) else None,
        }

    def _search_medlineplus(self, topic: str, *, limit: int = 4) -> tuple[list[dict[str, str]], str | None]:
        hits: list[dict[str, str]] = []
        try:
            with httpx.Client(timeout=8.0, headers={"User-Agent": "MedLedger-Nexa/2.0"}) as client:
                r = client.get(
                    "https://wsearch.nlm.nih.gov/ws/query",
                    params={"db": "healthTopics", "term": topic, "retmax": str(limit)},
                )
                r.raise_for_status()
                root = ET.fromstring(r.text)
                for doc in root.findall(".//document"):
                    url = doc.attrib.get("url", "").strip()
                    title = ""
                    snippet = ""
                    for content in doc.findall("content"):
                        cname = content.attrib.get("name", "")
                        text = _strip_html("".join(content.itertext()))
                        if cname == "title" and text:
                            title = text
                        elif cname == "FullSummary" and text:
                            snippet = text[:420]
                        elif cname == "snippet" and not snippet and text:
                            snippet = text[:420]
                    if url and title:
                        hits.append(
                            {
                                "title": title,
                                "snippet": snippet or "Official MedlinePlus health topic summary.",
                                "url": url,
                                "source_name": "MedlinePlus (NIH / NLM)",
                                "category": "government_health_agency",
                            }
                        )
            return hits, None
        except Exception as exc:
            logger.warning("MedlinePlus search failed for %r: %s", topic, exc)
            return [], f"MedlinePlus unavailable ({type(exc).__name__})"

    def _search_openfda(self, topic: str, *, limit: int = 2) -> tuple[list[dict[str, str]], str | None]:
        hits: list[dict[str, str]] = []
        term = topic.split()[0] if topic else ""
        if len(term) < 3:
            return [], None
        try:
            search_expr = f'(openfda.generic_name:"{term}" OR openfda.brand_name:"{term}")'
            with httpx.Client(timeout=8.0, headers={"User-Agent": "MedLedger-Nexa/2.0"}) as client:
                r = client.get(
                    "https://api.fda.gov/drug/label.json",
                    params={"search": search_expr, "limit": str(limit)},
                )
                if r.status_code == 404:
                    return [], None
                r.raise_for_status()
                data = r.json()
                for item in data.get("results", []):
                    openfda = item.get("openfda") or {}
                    generic = (openfda.get("generic_name") or [""])[0]
                    brand = (openfda.get("brand_name") or [""])[0]
                    set_id = item.get("set_id") or ""
                    indications = " ".join(item.get("indications_and_usage") or [])
                    purpose = " ".join(item.get("purpose") or [])
                    snippet = _strip_html(indications or purpose)[:420]
                    title = f"{brand} ({generic})" if brand and generic and brand.lower() != generic.lower() else (brand or generic or topic)
                    url = (
                        f"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid={set_id}"
                        if set_id
                        else f"https://medlineplus.gov/druginfo/meds/"
                    )
                    if snippet:
                        hits.append(
                            {
                                "title": f"Drug Label: {title}",
                                "snippet": snippet,
                                "url": url,
                                "source_name": "OpenFDA / DailyMed (U.S. FDA & NLM)",
                                "category": "official_medicine_info",
                            }
                        )
            return hits, None
        except Exception as exc:
            logger.warning("OpenFDA search failed for %r: %s", topic, exc)
            return [], f"OpenFDA unavailable ({type(exc).__name__})"

    def _search_pubmed(self, topic: str, *, limit: int = 2) -> tuple[list[dict[str, str]], str | None]:
        hits: list[dict[str, str]] = []
        try:
            with httpx.Client(timeout=8.0, headers={"User-Agent": "MedLedger-Nexa/2.0"}) as client:
                es = client.get(
                    "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
                    params={"db": "pubmed", "term": topic, "retmax": str(limit), "retmode": "json", "sort": "relevance"},
                )
                es.raise_for_status()
                id_list = (es.json().get("esearchresult") or {}).get("idlist") or []
                if not id_list:
                    return [], None
                sm = client.get(
                    "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
                    params={"db": "pubmed", "id": ",".join(id_list), "retmode": "json"},
                )
                sm.raise_for_status()
                res = sm.json().get("result") or {}
                for pmid in id_list:
                    row = res.get(str(pmid))
                    if not isinstance(row, dict):
                        continue
                    title = _strip_html(str(row.get("title") or ""))
                    journal = str(row.get("fulljournalname") or row.get("source") or "PubMed")
                    pubdate = str(row.get("pubdate") or "")
                    if title:
                        hits.append(
                            {
                                "title": title,
                                "snippet": f"Published in {journal}{f' ({pubdate})' if pubdate else ''}.",
                                "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                                "source_name": "PubMed (NCBI / NIH)",
                                "category": "medical_research_reference",
                            }
                        )
            return hits, None
        except Exception as exc:
            logger.warning("PubMed search failed for %r: %s", topic, exc)
            return [], f"PubMed unavailable ({type(exc).__name__})"


_default_provider = PublicHealthApisSearchProvider()


def get_search_provider() -> ExternalMedicalSearchProvider:
    return _default_provider


def search_general_medical_info(query: str, *, is_drug_query: bool = False, limit: int = 4) -> dict[str, Any]:
    return get_search_provider().search(query, is_drug_query=is_drug_query, limit=limit)
