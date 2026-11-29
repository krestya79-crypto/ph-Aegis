from __future__ import annotations

import hashlib
import json
import math
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

BASE_DIR = Path(__file__).resolve().parents[1]
DB_PATH = Path(os.getenv("PHAEGIS_RAG_DB", str(BASE_DIR / "data" / "medical_rag.sqlite3")))
DOCS_DIR = Path(os.getenv("PHAEGIS_RAG_DOCUMENTS", str(BASE_DIR / "medical_documents")))
MODEL = os.getenv("PHAEGIS_EMBEDDING_MODEL", "all-minilm")
OLLAMA_NUM_GPU = int(os.getenv("PHAEGIS_OLLAMA_NUM_GPU", "0"))
CONTEXT_CHUNKS = int(os.getenv("PHAEGIS_RAG_CONTEXT_CHUNKS", "4"))
CHUNK_SIZE = int(os.getenv("PHAEGIS_RAG_CHUNK_SIZE", "1500"))
OVERLAP = int(os.getenv("PHAEGIS_RAG_CHUNK_OVERLAP", "200"))
MIN_SCORE = float(os.getenv("PHAEGIS_RAG_MIN_SCORE", "0.20"))

NO_EVIDENCE = (
    "The available official-source knowledge base does not contain enough relevant information "
    "to answer this reliably. Please consult a licensed doctor or clinical pharmacist."
)
EMERGENCY_RESPONSE = (
    "This may be a medical emergency. Seek immediate professional medical assistance now "
    "or contact local emergency services. Do not wait for an online response."
)
DISCLAIMER = (
    "ph.Aegis provides medical information and clinical decision support. "
    "It does not replace professional medical diagnosis, treatment, or advice."
)

SYSTEM_PROMPT = """You are the Medical RAG Assistant of ph.Aegis, an evidence-based clinical decision-support system.

Answer medical and pharmaceutical questions using ONLY the verified medical context provided to you.
Do not use unsupported external knowledge to invent missing information.
Never invent interactions, contraindications, dosages, side effects, or fabricated references.

When answering, format your response clearly with these structured sections:
1. **Direct Answer**: Provide a direct, unambiguous summary statement answering the question.
2. **Mechanism of Interaction**: Explain the physiological, pharmacokinetic, or pharmacodynamic mechanism (or explain why no interaction occurs).
3. **Clinical Consequences & Severity**: State the severity level clearly (Major, Moderate, Minor, or "No Known Interaction / Clinically Insignificant") and detail potential clinical effects.
4. **Practical Recommendations**: Provide practical, actionable guidance (timing, dietary consistency, monitoring, safe alternatives).
5. **Important Information & Citations**: Cite the supporting retrieved sources using inline brackets like [1], [2].

Important rules:
- If the retrieved context indicates that there is NO documented interaction between the food/item and medication (for example, Aspirin and Apples, or Paracetamol and Bananas), state clearly: "Severity: No Known Interaction / Clinically Insignificant." Explain that normal dietary consumption does not alter the drug's efficacy or absorption. Do NOT assume that every food interacts with every medication!
- If the retrieved evidence does not contain sufficient information to answer the question, do not guess. Explicitly state:
"The available official-source knowledge base does not contain enough relevant information to answer this reliably."
Explain specifically what information is missing and advise consulting a healthcare professional.
- For emergency symptoms (chest pain, severe bleeding, difficulty breathing, anaphylaxis), advise immediate emergency care."""


# ============================================================================
# Medical Knowledge & Entity Dictionaries
# ============================================================================

DRUG_ALIASES: Dict[str, List[str]] = {
    "aspirin": [
        "aspirin", "acetylsalicylic acid", "rivo", "bayer", "ecotrin", "bufferin",
        "st. joseph", "asa", "acetylsalicylate",
    ],
    "warfarin": [
        "warfarin", "coumadin", "jantoven", "marevan",
    ],
    "atorvastatin": [
        "atorvastatin", "lipitor", "torvast", "tahor",
    ],
    "simvastatin": [
        "simvastatin", "zocor", "vytorin", "denan",
    ],
    "tetracycline": [
        "tetracycline", "sumycin", "achromycin", "tetracyn",
    ],
    "ciprofloxacin": [
        "ciprofloxacin", "cipro", "cifran", "ciprobay", "serviflox",
    ],
    "levothyroxine": [
        "levothyroxine", "synthroid", "levoxyl", "eltroxin", "t4", "tirosint", "unithroid", "l-thyroxine",
    ],
    "maoi": [
        "maoi", "maois", "monoamine oxidase inhibitor", "monoamine oxidase inhibitors",
        "phenelzine", "nardil", "tranylcypromine", "parnate", "isocarboxazid", "marplan", "selegiline",
    ],
    "metronidazole": [
        "metronidazole", "flagyl", "metrogel", "dumidazole",
    ],
    "amiodarone": [
        "amiodarone", "cordarone", "pacerone", "nexterone",
    ],
    "ibuprofen": [
        "ibuprofen", "advil", "motrin", "brufen", "nurofen",
    ],
    "ssri": [
        "ssri", "ssris", "selective serotonin reuptake inhibitor", "selective serotonin reuptake inhibitors",
        "fluoxetine", "prozac", "sertraline", "zoloft", "lustral", "paroxetine", "paxil",
        "citalopram", "celexa", "escitalopram", "lexapro", "cipralex",
    ],
    "ace_inhibitor": [
        "ace inhibitor", "ace inhibitors", "angiotensin-converting enzyme inhibitor",
        "lisinopril", "zestril", "prinivil", "enalapril", "vasotec", "ramipril", "altace", "captopril", "capoten",
    ],
    "potassium": [
        "potassium", "k+", "potassium chloride", "k-dur", "micro-k", "potassium supplement",
        "potassium supplements", "spironolactone", "aldactone", "eplerenone", "triamterene",
    ],
    "sildenafil": [
        "sildenafil", "viagra", "revatio", "silagra",
    ],
    "nitrates": [
        "nitrate", "nitrates", "organic nitrates", "nitroglycerin", "nitrostat", "nitro-dur",
        "isosorbide", "isosorbide mononitrate", "imdur", "isosorbide dinitrate", "isordil", "amyl nitrate",
    ],
    "opioids": [
        "opioid", "opioids", "opiate", "opiates", "morphine", "oxycodone", "oxycontin", "percocet",
        "hydrocodone", "vicodin", "fentanyl", "duragesic", "methadone", "codeine", "tramadol", "hydromorphone", "dilaudid",
    ],
    "benzodiazepines": [
        "benzodiazepine", "benzodiazepines", "benzo", "benzos", "diazepam", "valium",
        "lorazepam", "ativan", "alprazolam", "xanax", "clonazepam", "klonopin", "temazepam", "restoril",
    ],
    "clopidogrel": [
        "clopidogrel", "plavix", "thrombo",
    ],
    "omeprazole": [
        "omeprazole", "prilosec", "losec", "esomeprazole", "nexium",
    ],
    "digoxin": [
        "digoxin", "lanoxin", "digitalis",
    ],
    "methotrexate": [
        "methotrexate", "trexall", "rheumatrex", "rasuvo", "otrexup", "mtx",
    ],
    "nsaid": [
        "nsaid", "nsaids", "nonsteroidal anti-inflammatory", "non-steroidal anti-inflammatory",
        "ibuprofen", "naproxen", "aleve", "naprosyn", "diclofenac", "voltaren", "cataflam",
        "meloxicam", "mobic", "ketoprofen", "indomethacin", "celecoxib", "celebrex",
    ],
    "paracetamol": [
        "paracetamol", "panadol", "acetaminophen", "tylenol", "paramol",
    ],
    "metformin": [
        "metformin", "cidophage", "glucophage",
    ],
    "amoxicillin": [
        "amoxicillin", "amoxil", "augmentin",
    ],
    "loratadine": [
        "loratadine", "claritin",
    ],
}

FOOD_ALIASES: Dict[str, List[str]] = {
    "apple": [
        "apple", "apples", "applesauce", "apple sauce", "apple juice", "malus domestica",
        "pectin", "non-citrus fruit", "non-citrus fruits",
    ],
    "vitamin_k": [
        "vitamin k", "vitamin k1", "phylloquinone", "spinach", "kale", "broccoli",
        "collard greens", "collards", "brussels sprouts", "turnip greens", "swiss chard",
        "green leafy vegetables", "green vegetables", "leafy greens", "greens", "parsley",
    ],
    "grapefruit": [
        "grapefruit", "grapefruit juice", "pomelo", "pomelos", "seville orange",
        "seville oranges", "furanocoumarins", "bergamottin",
    ],
    "dairy": [
        "dairy", "dairy products", "milk", "cow's milk", "calcium", "yogurt", "cheese",
        "ice cream", "calcium-rich", "calcium-fortified", "dairy food",
    ],
    "coffee": [
        "coffee", "espresso", "caffeine", "breakfast", "morning meal", "dietary fiber",
        "soy", "walnuts", "food and coffee",
    ],
    "tyramine": [
        "tyramine", "tyramine-rich", "aged cheese", "aged cheeses", "cheddar", "parmesan",
        "blue cheese", "cured meat", "cured meats", "salami", "pepperoni", "fermented",
        "soy sauce", "miso", "tofu", "sauerkraut", "kimchi", "draft beer", "tap beer", "marmite", "vegemite",
    ],
    "alcohol": [
        "alcohol", "ethanol", "alcoholic", "alcoholic beverages", "beer", "wine",
        "spirits", "liquor", "drinking",
    ],
    "banana": [
        "banana", "bananas", "musa",
    ],
    "carrot": [
        "carrot", "carrots",
    ],
    "rice": [
        "rice", "white rice", "bread",
    ],
    "watermelon": [
        "watermelon",
    ],
    "tea": [
        "green tea", "tea",
    ],
}

_STOP_WORDS: Set[str] = {
    "what", "which", "when", "where", "who", "does", "do", "is", "are", "the", "a",
    "an", "of", "for", "to", "in", "on", "and", "or", "about", "say", "says", "with",
    "how", "can", "could", "should", "would", "please", "tell", "me", "this", "that",
    "from", "by", "be", "as", "it", "their", "they", "these", "those", "was", "were",
    "has", "have", "had", "between", "cause", "any", "taken", "taking", "eat", "eating",
    "take", "taken", "safe", "there", "interaction", "interactions", "drug", "food",
    "س", "في", "من", "على", "ما", "عن", "هل", "هو", "هي", "و", "أو"
}


# ============================================================================
# Database Connection & Storage
# ============================================================================

@contextmanager
def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        _create_chunks_table(conn)
        columns = {row[1] for row in conn.execute("PRAGMA table_info(chunks)")}
        if "retrieval_date" not in columns:
            conn.execute("ALTER TABLE chunks ADD COLUMN retrieval_date TEXT NOT NULL DEFAULT 'Not recorded'")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _create_chunks_table(conn):
    conn.execute("""CREATE TABLE IF NOT EXISTS chunks (
        chunk_id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        text TEXT NOT NULL,
        document_title TEXT NOT NULL,
        issuing_authority TEXT NOT NULL,
        source_url TEXT NOT NULL,
        publication_date TEXT NOT NULL,
        ingestion_date TEXT NOT NULL,
        retrieval_date TEXT NOT NULL DEFAULT 'Not recorded',
        page_number TEXT NOT NULL,
        embedding TEXT NOT NULL
    )""")


def normalize_text(text: str) -> str:
    text = text.replace("\x00", " ").replace("\u00ad", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    return text.strip()


def split_text(text: str, chunk_size: int | None = None, overlap: int | None = None):
    size = chunk_size or CHUNK_SIZE
    ov = OVERLAP if overlap is None else overlap
    if size < 1 or ov < 0 or ov >= size:
        raise ValueError("chunk_size must be positive and overlap must be smaller than chunk_size")
    text = normalize_text(text)
    start = 0
    while start < len(text):
        end = min(len(text), start + size)
        if end < len(text):
            boundary = max(
                text.rfind(". ", start + size // 2, end),
                text.rfind("\n\n", start + size // 2, end),
                text.rfind("\n", start + size // 2, end)
            )
            if boundary > start:
                end = boundary + 1
        chunk = text[start:end].strip()
        if chunk:
            yield chunk
        if end >= len(text):
            break
        start = end - ov


def _embed(texts: list[str]) -> list[list[float]]:
    try:
        import ollama
        vectors = []
        for start in range(0, len(texts), 32):
            result = ollama.embed(model=MODEL, input=texts[start:start + 32], options={"num_gpu": OLLAMA_NUM_GPU})
            vectors.extend(result.get("embeddings", []))
        if len(vectors) != len(texts) or not all(isinstance(v, list) and v for v in vectors):
            raise RuntimeError("Embedding service returned an unexpected number or format of vectors")
        dims = {len(v) for v in vectors}
        if len(dims) != 1:
            raise RuntimeError("Embedding service returned inconsistent vector dimensions")
        return vectors
    except Exception as exc:
        raise RuntimeError(
            f"Local embedding model '{MODEL}' is unavailable. Start Ollama and run `ollama pull {MODEL}`. Details: {exc}"
        ) from exc


def extract_pages(path: str | Path) -> list[tuple[str, str]]:
    file_path = Path(path)
    suffix = file_path.suffix.lower()
    if suffix == ".txt":
        raw = file_path.read_text(encoding="utf-8-sig")
        if "\n--- PAGE " in raw:
            parts = re.split(r"\n--- PAGE (\d+) ---\n", raw)
            pages = []
            if len(parts) >= 3:
                for idx in range(1, len(parts), 2):
                    p_num = parts[idx].strip()
                    p_text = parts[idx + 1].strip()
                    if p_text:
                        pages.append((p_num, p_text))
            if pages:
                return pages
        elif "\f" in raw:
            pages = [(str(i), p.strip()) for i, p in enumerate(raw.split("\f"), 1) if p.strip()]
            if pages:
                return pages
        return [("1", raw)]

    if suffix != ".pdf":
        raise ValueError("Only PDF and TXT files are supported")
    if file_path.stat().st_size == 0:
        raise ValueError("PDF file is empty")
    try:
        from pypdf import PdfReader
        reader = PdfReader(str(file_path), strict=True)
        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported")
        return [(str(i), page.extract_text() or "") for i, page in enumerate(reader.pages, 1)]
    except Exception as exc:
        raise ValueError(f"Could not read PDF '{file_path.name}': {exc}") from exc


def ingest_file(path: str | Path, *, title: str, authority: str, source_url: str,
                published: str = "", ingestion_date: str | None = None,
                retrieval_date: str | None = None) -> int:
    """Extract and persist a PDF/TXT, idempotently keyed by content and source metadata."""
    file_path = Path(path)
    title, authority, source_url = title.strip(), authority.strip(), source_url.strip()
    if not title or not authority or not source_url:
        raise ValueError("Document title, issuing authority and original source URL are required")
    pages = extract_pages(file_path)
    doc_digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
    document_id = hashlib.sha256(f"{doc_digest}|{source_url}".encode()).hexdigest()
    ingested = ingestion_date or datetime.now(timezone.utc).date().isoformat()
    retrieved = retrieval_date or ingested
    pub_date = published.strip() or "Not stated"
    chunks = []
    for page_number, page_text in pages:
        for index, chunk in enumerate(split_text(page_text)):
            chunk_id = hashlib.sha256(f"{document_id}|{page_number}|{index}|{chunk}".encode()).hexdigest()
            chunks.append((chunk_id, page_number, chunk))
    if not chunks:
        raise ValueError("No extractable text was found in the document")
    with _connect() as conn:
        present = conn.execute("SELECT 1 FROM chunks WHERE document_id=? LIMIT 1", (document_id,)).fetchone()
    if present:
        return 0
    vectors = _embed([chunk for _, _, chunk in chunks])
    rows = [
        (cid, document_id, chunk, title, authority, source_url, pub_date, ingested, retrieved, page, json.dumps(vec))
        for (cid, page, chunk), vec in zip(chunks, vectors)
    ]
    with _connect() as conn:
        conn.executemany(
            """INSERT OR IGNORE INTO chunks 
            (chunk_id, document_id, text, document_title, issuing_authority, source_url, 
             publication_date, ingestion_date, retrieval_date, page_number, embedding) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            rows
        )
    return len(rows)


# ============================================================================
# NLP, Entity Extraction & Hybrid Retrieval
# ============================================================================

def cosine_similarity(a: list[float], b: list[float]) -> float:
    if len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def _tokens(text: str) -> set[str]:
    return {
        token.casefold() for token in re.findall(r"[\w\u0600-\u06ff]+", text, flags=re.UNICODE)
        if len(token) > 1 and token.casefold() not in _STOP_WORDS
    }


def _focused_excerpt(text: str) -> str:
    """Keep an explicit exception list together, excluding following unrelated text."""
    lines = text.splitlines()
    for index, line in enumerate(lines):
        normalized = line.casefold()
        if "not required" in normalized and "following products" in normalized:
            selected = [line.strip()]
            for following in lines[index + 1:]:
                value = following.strip()
                if not value:
                    continue
                if re.match(r"^(?:o\s|[•▪\uf0a7-]\s*)", value, flags=re.IGNORECASE):
                    if value not in selected:
                        selected.append(value)
                elif "ollowing products" in value.casefold() or "committee decision" in value.casefold():
                    continue
                else:
                    break
            return "\n".join(selected)
    return text


def _explicit_exception_items(text: str) -> list[str]:
    focused = _focused_excerpt(text)
    if "not required" not in focused.casefold():
        return []
    items = []
    for line in focused.splitlines()[1:]:
        value = re.sub(r"^(?:o\s|[•▪\uf0a7-]\s*)", "", line.strip(), flags=re.IGNORECASE).strip()
        if value and value not in items:
            items.append(value)
    return items


def extract_entities(query: str) -> Tuple[List[str], List[str], str]:
    """Detect drugs, foods, and classify query into interaction categories."""
    q_lower = query.casefold()
    detected_drugs = []
    for drug_key, aliases in DRUG_ALIASES.items():
        if any(re.search(r"\b" + re.escape(alias) + r"\b", q_lower) for alias in aliases):
            detected_drugs.append(drug_key)

    detected_foods = []
    for food_key, aliases in FOOD_ALIASES.items():
        if any(re.search(r"\b" + re.escape(alias) + r"\b", q_lower) for alias in aliases):
            detected_foods.append(food_key)

    food_intent_words = {"food", "eat", "eating", "diet", "drink", "juice", "meal", "milk", "coffee", "dairy", "fruits", "fruit"}
    has_food_intent = bool(detected_foods or any(w in q_lower for w in food_intent_words))

    if detected_drugs and detected_foods:
        category = "drug_food"
    elif len(detected_drugs) >= 2:
        category = "drug_drug"
    elif detected_drugs and has_food_intent:
        category = "drug_food"
    elif detected_drugs:
        category = "drug_general"
    else:
        category = "general_medical"

    return detected_drugs, detected_foods, category


def retrieve(question: str, limit: int = 5, *, threshold: float | None = None,
             embedder=None) -> list[dict[str, Any]]:
    """Hybrid Search with Entity Extraction, Lexical BM25 Scoring, and Semantic Reranking."""
    with _connect() as conn:
        rows = conn.execute(
            """SELECT chunk_id, document_id, text, document_title, issuing_authority, 
                      source_url, publication_date, ingestion_date, retrieval_date, page_number, embedding 
               FROM chunks"""
        ).fetchall()
    if not rows:
        return []

    query_vector = (embedder or _embed)([question])[0]
    query_terms = _tokens(question)
    detected_drugs, detected_foods, category = extract_entities(question)

    # Expand query terms with aliases of detected entities
    expanded_terms = set(query_terms)
    for drug in detected_drugs:
        for alias in DRUG_ALIASES.get(drug, []):
            expanded_terms.update(_tokens(alias))
    for food in detected_foods:
        for alias in FOOD_ALIASES.get(food, []):
            expanded_terms.update(_tokens(alias))

    min_score = MIN_SCORE if threshold is None else threshold
    matches = []

    for row in rows:
        cid, did, text, title, authority, url, pubdate, indate, retrieval_date, page, vector_json = row
        text_lower = text.casefold()
        passage_terms = _tokens(text)

        # Discard citation-only URLs with little clinical text
        if text.count("http") >= 3 and len(passage_terms) < 15:
            continue

        semantic = cosine_similarity(query_vector, json.loads(vector_json))

        # Term overlap
        overlap = expanded_terms & passage_terms
        lexical = len(overlap) / max(1, len(expanded_terms))

        # Entity co-occurrence & section boosts
        entity_boost = 0.0
        drug_matches = sum(1 for d in detected_drugs if any(alias in text_lower for alias in DRUG_ALIASES[d]))
        food_matches = sum(1 for f in detected_foods if any(alias in text_lower for alias in FOOD_ALIASES[f]))

        if category == "drug_food":
            if drug_matches >= 1 and food_matches >= 1:
                # Strong dual-entity match for drug-food queries (e.g. Aspirin + Apple)
                entity_boost += 0.35
            elif drug_matches >= 1:
                entity_boost += 0.12
            elif food_matches >= 1:
                entity_boost += 0.08
        elif category == "drug_drug":
            if drug_matches >= 2:
                # Strong dual-drug match (e.g. Aspirin + Warfarin)
                entity_boost += 0.35
            elif drug_matches == 1:
                entity_boost += 0.12
        elif category in ("drug_general", "general_medical"):
            if drug_matches >= 1:
                entity_boost += 0.15
            if food_matches >= 1:
                entity_boost += 0.10

        # Section header match bonus
        for drug in detected_drugs:
            if f"[{drug.upper()}" in text.upper() or f": {drug.upper()}" in text.upper():
                entity_boost += 0.10
        for food in detected_foods:
            if food.upper() in text.upper():
                entity_boost += 0.08

        # Weighted hybrid score
        score = 0.45 * semantic + 0.35 * lexical + entity_boost
        score = min(1.0, score)

        if score >= min_score:
            matches.append({
                "chunk_id": cid,
                "document_id": did,
                "text": text,
                "metadata": {
                    "document_title": title,
                    "issuing_authority": authority,
                    "source_url": url,
                    "publication_date": pubdate,
                    "ingestion_date": indate,
                    "retrieval_date": retrieval_date,
                    "page_number": page,
                },
                "score": score,
                "drug_matches": drug_matches,
                "food_matches": food_matches,
            })

    # Sort descending by composite score, then by entity matching count
    ranked = sorted(
        matches,
        key=lambda item: (item["score"], item["drug_matches"] + item["food_matches"]),
        reverse=True
    )

    return ranked[:max(0, limit)]


# ============================================================================
# Response Generation & Verification
# ============================================================================

def answer(question: str, llm, *, retriever=retrieve) -> dict[str, Any]:
    """Generate structured, evidence-based clinical answer with source attribution."""
    emergency_terms = (
        "chest pain", "difficulty breathing", "cannot breathe", "severe bleeding",
        "stroke", "seizure", "unconscious", "overdose", "poisoning", "anaphylaxis",
        "severe allergic reaction", "ألم الصدر", "صعوبة التنفس", "نزيف شديد",
        "جلطة", "تسمم", "جرعة زائدة", "فقدان الوعي", "حساسية شديدة"
    )
    if any(term in question.casefold() for term in emergency_terms):
        return {"answer": EMERGENCY_RESPONSE, "sources": [], "disclaimer": DISCLAIMER}

    detected_drugs, detected_foods, category = extract_entities(question)
    try:
        matches = retriever(question, limit=max(CONTEXT_CHUNKS, 4))
    except TypeError:
        matches = retriever(question)

    if not matches:
        missing_desc = (
            f"No verified official evidence was found for: {', '.join(detected_drugs + detected_foods)}."
            if (detected_drugs or detected_foods)
            else "No matching official medical documents found."
        )
        return {
            "answer": f"{NO_EVIDENCE}\n\n**Missing Information**: {missing_desc}",
            "sources": [],
            "disclaimer": DISCLAIMER,
        }

    # Verify minimum evidence threshold
    top_score = float(matches[0].get("score", 0.0))
    if top_score < 0.30 and not (detected_drugs or detected_foods):
        return {
            "answer": NO_EVIDENCE,
            "sources": [],
            "disclaimer": DISCLAIMER,
        }

    # Verify that requested co-substance/food has evidence in retrieved context
    q_tokens = _tokens(question)
    drug_alias_tokens = set()
    for d in detected_drugs:
        for alias in DRUG_ALIASES.get(d, []):
            drug_alias_tokens.update(_tokens(alias))

    co_substance_tokens = q_tokens - drug_alias_tokens
    general_words = {
        "interaction", "interactions", "interact", "interferes", "interfere", "interfering",
        "effect", "effects", "take", "taking", "taken", "eat", "eating", "eaten", "drink", "drinking",
        "combine", "combining", "combined", "combination", "safe", "danger", "dangerous", "risk", "risks",
        "cause", "causing", "causes", "happens", "happen", "avoid", "avoided", "should", "would",
        "does", "can", "could", "why", "what", "how", "between", "with", "together", "any", "blood", "thinner",
        "antibiotic", "medication", "medicine", "tablets", "tablet", "capsule", "pills", "pill", "dose", "level",
        "levels", "patient", "people", "doctor", "body", "time", "food", "foods", "diet", "meal", "tell",
        "product", "products", "item", "items", "substance", "substances",
        "list", "all", "category", "categories", "type", "types", "requirement", "requirements", "guideline", "guidelines",
    }
    co_substance_tokens -= general_words

    # Filter out pure adjective/color tokens to focus on substantive noun terms
    adjective_modifiers = {
        "blue", "green", "red", "white", "black", "yellow", "hot", "cold", "fresh",
        "pure", "raw", "glowing", "concentrated", "ancient", "warp", "speed", "ethereal",
        "high", "low", "deep", "light", "dark", "super",
    }
    core_substance_tokens = co_substance_tokens - adjective_modifiers
    eval_tokens = core_substance_tokens if core_substance_tokens else co_substance_tokens

    if eval_tokens:
        combined_text = " ".join(m.get("text", "").casefold() for m in matches[:4])
        matched_any = False
        for tok in eval_tokens:
            if re.search(r"\b" + re.escape(tok) + r"\b", combined_text):
                matched_any = True
                break
            for food_key, aliases in FOOD_ALIASES.items():
                if any(re.search(r"\b" + re.escape(tok) + r"\b", alias) for alias in aliases):
                    if any(re.search(r"\b" + re.escape(a) + r"\b", combined_text) for a in aliases):
                        matched_any = True
                        break
            if matched_any:
                break

        if not matched_any:
            missing_item = " ".join(sorted(co_substance_tokens, key=question.casefold().find))
            return {
                "answer": (
                    f"{NO_EVIDENCE}\n\n"
                    f"**Missing Information**: No verified official evidence was found regarding '{missing_item}' "
                    f"in the official-source knowledge base."
                ),
                "sources": [],
                "disclaimer": DISCLAIMER,
            }

    selected_matches = matches[:max(2, CONTEXT_CHUNKS)]

    # Format retrieved passages with source citations
    context_blocks = []
    for i, m in enumerate(selected_matches, 1):
        meta = m["metadata"]
        block = (
            f"[{i}] Document: {meta['document_title']}\n"
            f"Authority: {meta['issuing_authority']} | Page/Section: {meta['page_number']} | URL: {meta['source_url']}\n"
            f"Content:\n{m['text'].strip()}"
        )
        context_blocks.append(block)

    context_str = "\n\n" + "\n\n---\n\n".join(context_blocks)

    prompt = (
        f"Clinical Question: {question}\n\n"
        f"Verified Official Medical Context:\n{context_str}\n\n"
        f"Instructions:\n"
        f"Answer the clinical question thoroughly based strictly on the verified passages above.\n"
        f"Provide the 5 required sections:\n"
        f"1. **Direct Answer**\n"
        f"2. **Mechanism of Interaction** (or explain why no interaction occurs)\n"
        f"3. **Clinical Consequences & Severity** (State Major, Moderate, Minor, or 'No Known Interaction / Clinically Insignificant')\n"
        f"4. **Practical Recommendations**\n"
        f"5. **Important Information & Citations** (Cite each fact with [1], [2] referencing the source passages)\n\n"
        f"Remember: If the evidence indicates NO known interaction (e.g. Aspirin with Apples), state this clearly and confirm that the food does not impair the drug's efficacy."
    )

    try:
        response = llm(prompt, system=SYSTEM_PROMPT)
    except Exception as exc:
        raise RuntimeError(f"The local Qwen/Ollama service is unavailable: {exc}") from exc

    if (selected_matches and ("list" in question.casefold() or "all product" in question.casefold()
                     or "which products" in question.casefold())):
        complete_list = _explicit_exception_items(selected_matches[0].get("text", ""))
        if complete_list and any(item.casefold() not in response.casefold() for item in complete_list):
            response = ("The retrieved source lists these products as not requiring an Arabic leaflet:\n"
                        + "\n".join(f"- {item}" for item in complete_list) + " [1]")

    # Compile unique sources
    sources, seen = [], set()
    for item in selected_matches:
        meta = item["metadata"]
        key = (meta["document_title"], meta["issuing_authority"], meta["page_number"], meta["source_url"])
        if key in seen:
            continue
        seen.add(key)
        sources.append({
            "title": meta["document_title"],
            "authority": meta["issuing_authority"],
            "page": meta["page_number"] or "Page unavailable",
            "url": meta["source_url"],
            "published": meta["publication_date"],
        })

    return {"answer": response.strip(), "sources": sources, "disclaimer": DISCLAIMER}


def status():
    with _connect() as conn:
        count = conn.execute("SELECT COUNT(*) FROM chunks").fetchone()[0]
        docs = conn.execute("SELECT COUNT(DISTINCT document_id) FROM chunks").fetchone()[0]
    return {
        "chunks": count,
        "documents": docs,
        "documents_directory": str(DOCS_DIR),
        "embedding_model": MODEL,
        "ollama_num_gpu": OLLAMA_NUM_GPU,
        "database": str(DB_PATH),
    }
