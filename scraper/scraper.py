import os
import re
import time
import html
import json
import logging
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import requests
import feedparser
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
from supabase import create_client, Client

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)

BELIZE_TZ = ZoneInfo("America/Belize")
ALERT_EMAIL = "bryanyoelhernandez7@gmail.com"

GEMINI_API_KEY = os.environ["GEMINI_API_KEY"]
SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]
BREVO_API_KEY = os.environ["BREVO_API_KEY"]

ai_client = genai.Client(api_key=GEMINI_API_KEY)
supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

BELIZE_URLS = [
    ("Gov of Belize Public Service", "https://publicservice.gov.bz"),
    ("Digi (BTL)", "https://livedigi.com"),
    ("Belize Electricity Limited (BEL)", "https://bel.com.bz"),
    ("Atlantic Bank Belize", "https://atlabank.com"),
    ("Belize Bank", "https://belizebank.com"),
]

RSS_FEEDS = [
    ("Remotive Dev", "https://remotive.com"),
    ("Remotive SysAdmin", "https://remotive.com"),
    ("WeWorkRemotely Prog", "https://weworkremotely.com"),
    ("WeWorkRemotely DevOps", "https://weworkremotely.com"),
]


def is_valid_http_url(url: str) -> bool:
    return bool(url and re.match(r"^https?://[^\s/$.?#].[^\s]*$", url.strip(), re.IGNORECASE))


def get_belize_today() -> datetime:
    return datetime.now(BELIZE_TZ)


def cleanup_expired_jobs(today_str: str) -> None:
    try:
        supabase.table("jobs").delete().lt("deadline", today_str).execute()
        logging.info(f"Database cleanup complete: removed jobs with deadline < {today_str} (Belize Time).")
    except Exception as e:
        logging.error(f"Database cleanup failed: {e}")


def get_existing_urls() -> set:
    try:
        res = supabase.table("jobs").select("apply_url").execute()
        return {row["apply_url"] for row in (res.data or [])}
    except Exception as e:
        logging.warning(f"Could not fetch existing URLs: {e}")
        return set()


def analyze_job_with_gemini(raw_text: str, source_url: str, source_name: str) -> dict | None:
    now_bz = get_belize_today()
    today_str = now_bz.strftime("%Y-%m-%d")
    default_deadline = (now_bz + timedelta(days=14)).strftime("%Y-%m-%d")

    prompt = f"""
    Today's date in Belize (UTC-6) is {today_str}.
    Evaluate the job listing below for a graduating Bachelor's in Information Technology student in Belize.

    STRICT ACCEPTANCE CRITERIA (ALL 3 MUST BE TRUE):
    1. IT ROLE: Must be an IT, Software Development, Web, Technical Support, Helpdesk, Network, SysAdmin, Cloud, Database, QA, or Cybersecurity role (entry-level, junior, or mid-level; reject senior director/VP roles requiring 8+ years).
    2. LOCATION: Must EITHER be physically located in BELIZE (any district: Cayo, Belize, Orange Walk, Corozal, Stann Creek, Toledo) OR explicitly 100% REMOTE eligible for Belize / LATAM / Caribbean / Worldwide (strictly reject "Remote - US Only" or "Remote - EU Only").
    3. ACTIVE DEADLINE: Must NOT be expired as of {today_str}. If no deadline is stated, set deadline to "{default_deadline}".

    If ANY rule fails, set "is_valid": false.
    Source Name: {source_name}
    Source URL: {source_url}
    Listing Text:
    {raw_text[:3800]}
    """

    for attempt in range(3):
        try:
            response = ai_client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    response_mime_type="application/json",
                    response_schema={
                        "type": "OBJECT",
                        "properties": {
                            "is_valid": {"type": "BOOLEAN"},
                            "job_title": {"type": "STRING"},
                            "company": {"type": "STRING"},
                            "location": {"type": "STRING"},
                            "is_remote": {"type": "BOOLEAN"},
                            "deadline": {"type": "STRING", "description": "YYYY-MM-DD"},
                            "apply_url": {"type": "STRING"},
                            "summary": {"type": "STRING", "description": "Max 2 concise sentences."}
                        },
                        "required": ["is_valid"]
                    }
                )
            )
            data = json.loads(response.text)
            return data if data.get("is_valid") else None
        except Exception as e:
            wait_sec = (attempt + 1) * 10
            logging.warning(f"Gemini API error (attempt {attempt + 1}/3): {e}. Retrying in {wait_sec}s...")
            time.sleep(wait_sec)
    return None


def send_email_alert(new_jobs: list) -> None:
    if not new_jobs:
        logging.info("No new qualifying IT jobs found this run. No email sent.")
        return

    rows_html = []
    for job in new_jobs:
        title = html.escape(job["job_title"])
        company = html.escape(job["company"])
        location = html.escape(job["location"])
        deadline = html.escape(job["deadline"])
        summary = html.escape(job["summary"])
        url = html.escape(job["apply_url"], quote=True)

        rows_html.append(f"""
        <div style="margin-bottom:16px; padding:12px; border:1px solid #ddd; border-radius:6px;">
            <strong style="font-size:16px;">{title}</strong> - {company}<br/>
            <span style="color:#555;">Location: {location} | Closes: <b>{deadline}</b></span><br/>
            <p style="margin:6px 0;">{summary}</p>
            <a href="{url}" style="color:#2563eb; font-weight:bold;">View & Apply &rarr;</a>
        </div>
        """)

    payload = {
        "sender": {"name": "Belize IT Job Agent", "email": ALERT_EMAIL},
        "to": [{"email": ALERT_EMAIL}],
        "subject": f"{len(new_jobs)} New IT Vacancy Alert (Belize / Remote)",
        "htmlContent": f"<h2>New IT Vacancies Matching Your Profile</h2>{''.join(rows_html)}"
    }

    try:
        res = requests.post(
            "https://brevo.com",
            headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
            json=payload,
            timeout=15
        )
        res.raise_for_status()
        logging.info(f"Email alert successfully sent to {ALERT_EMAIL} with {len(new_jobs)} job(s).")
    except Exception as e:
        logging.error(f"Failed to send Brevo email alert: {e}")


def run() -> None:
    now_bz = get_belize_today()
    today_str = now_bz.strftime("%Y-%m-%d")

    cleanup_expired_jobs(today_str)
    existing_urls = get_existing_urls()

    candidates = []

    for source_name, feed_url in RSS_FEEDS:
        try:
            feed = feedparser.parse(feed_url)
            for entry in feed.entries[:12]:
                link = getattr(entry, "link", "").strip()
                if not is_valid_http_url(link) or link in existing_urls:
                    continue
                raw_text = f"Title: {getattr(entry, 'title', '')}\nDetails: {getattr(entry, 'summary', '')}"
                candidates.append((source_name, link, raw_text))
        except Exception as e:
            logging.error(f"RSS error ({source_name}): {e}")

    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BelizeITJobTracker/1.0"}
    for source_name, page_url in BELIZE_URLS:
        try:
            res = requests.get(page_url, headers=headers, timeout=15)
            res.raise_for_status()
            soup = BeautifulSoup(res.text, "html.parser")
            for tag in soup(["script", "style", "nav", "footer"]):
                tag.decompose()
            clean_text = soup.get_text(separator=" ", strip=True)
            candidates.append((source_name, page_url, clean_text))
        except Exception as e:
            logging.error(f"Scrape error ({source_name}): {e}")

    logging.info(f"Collected {len(candidates)} candidate listings to evaluate.")

    newly_inserted = []
    for source_name, link, raw_text in candidates:
        job = analyze_job_with_gemini(raw_text, link, source_name)
        time.sleep(4.5)

        if not job:
            continue

        final_url = job.get("apply_url", "").strip()
        if not is_valid_http_url(final_url):
            final_url = link

        if final_url in existing_urls:
            continue

        deadline_str = job.get("deadline", "")
        try:
            deadline_dt = datetime.strptime(deadline_str, "%Y-%m-%d").date()
            if deadline_dt < now_bz.date():
                continue
        except ValueError:
            deadline_str = (now_bz + timedelta(days=14)).strftime("%Y-%m-%d")

        record = {
            "job_title": job["job_title"][:150],
            "company": job["company"][:120],
            "location": job["location"][:100],
            "is_remote": bool(job["is_remote"]),
            "deadline": deadline_str,
            "apply_url": final_url,
            "summary": job.get("summary", "")[:500],
            "source_name": source_name
        }

        try:
            res = supabase.table("jobs").upsert(
                record, on_conflict="apply_url", ignore_duplicates=True
            ).execute()
            if res.data:
                newly_inserted.append(record)
                existing_urls.add(final_url)
                logging.info(f"Saved new job: {record['job_title']} @ {record['company']}")
        except Exception as e:
            logging.error(f"Supabase insert error for {final_url}: {e}")

    send_email_alert(newly_inserted)


if __name__ == "__main__":
    run()
