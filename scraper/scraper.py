import os
import re
import time
import math
import html
import json
import logging
from urllib.parse import urljoin, urlparse
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import requests
import feedparser
import cloudscraper
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
from supabase import create_client, Client

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
BELIZE_TZ = ZoneInfo("America/Belize")
ALERT_EMAIL = "bryanyoelhernandez7@gmail.com"
ai_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
supabase: Client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
RESEND_API_KEY = os.environ["RESEND_API_KEY"]
cf_scraper = cloudscraper.create_scraper(browser={"browser": "chrome", "platform": "windows", "mobile": False})

WEBSITE_URLS = [
    ("Gov of Belize Public Service", "https://www.publicservice.gov.bz"),
    ("Digi (BTL)", "https://www.livedigi.com"),
    ("Belize Electricity Limited (BEL)", "https://www.bel.com.bz"),
    ("Belize Bank", "https://belizebank.com" + "/careers/"),
    ("Heritage Bank Belize", "https://heritageibt.com" + "/careers/"),
    ("BWSL Belize", "http://www.bws.bz"),
    ("Transparent BPO Belize", "https://transparentbpo.com" + "/careers/belize/"),
    ("Get on Board LATAM Dev", "https://" + "www." + "getonbrd.com" + "/jobs/programming"),
    ("Get on Board LATAM SysAdmin", "https://" + "www." + "getonbrd.com" + "/jobs/sysadmin-devops-qa"),

]


RSS_FEEDS = [
    ("WeWorkRemotely Prog", "https://weworkremotely.com" + "/categories/remote-programming-jobs.rss"),
    ("WeWorkRemotely DevOps", "https://weworkremotely.com" + "/categories/remote-devops-sysadmin-jobs.rss"),
    ("WorkingNomads Dev", "https://workingnomads.com" + "/jobs?category=development&format=rss"),
    ("RemoteOK Dev", "https://remoteok.com" + "/remote-dev-jobs.rss"),
    ("Digi Belize FB", "https://fetchrss.com" + "/feed/1xYhLjC3p1Sc1xYhR1G1c0Op.rss"),
]

JOB_LINK_RE = re.compile(r"(job|career|vacanc|position|opening|apply|it|tech|dev|support|network|admin|engineer|analyst)", re.I)
SKIP_EXT_RE = re.compile(r"\.(pdf|jpg|jpeg|png|gif|zip|docx?|xlsx?)$", re.I)


def is_valid_http_url(url: str) -> bool:
    return bool(url and re.match(r"^https?://[^\s/$.?#].[^\s]*$", url.strip(), re.IGNORECASE))


def get_belize_today() -> datetime:
    return datetime.now(BELIZE_TZ)


def cleanup_expired_jobs(today_str: str) -> None:
    try:
        supabase.table("jobs").delete().lt("deadline", today_str).execute()
    except Exception as e:
        logging.error(f"Cleanup error: {e}")


def get_existing_urls() -> set:
    try:
        res = supabase.table("jobs").select("apply_url").execute()
        return {row["apply_url"] for row in (res.data or [])}
    except Exception:
        return set()


DEADLINE_SNIPPET_RE = re.compile(
    r"(apply\s*before|closing\s*date|application\s*deadline|deadline|closes\s*on|due\s*date)[^\n.]{0,60}",
    re.I,
)


def clean_soup_text(soup: BeautifulSoup, base_url: str) -> str:
    for tag in soup(["script", "style", "nav", "footer", "aside"]):
        tag.decompose()
    text = soup.get_text(separator=" ", strip=True)
    text = re.sub(r"\s+", " ", text)
    # Surface any explicit deadline phrase right at the top so it never gets truncated
    matches = DEADLINE_SNIPPET_RE.findall(text)
    full_matches = [m.group(0) for m in DEADLINE_SNIPPET_RE.finditer(text)]
    if full_matches:
        header_hint = "EXTRACTED DEADLINE TEXT: " + " | ".join(full_matches[:3]) + "\n"
        return header_hint + text
    return text



def fetch_with_fallback(url: str, headers: dict, timeout: int = 15):
    try:
        res = requests.get(url, headers=headers, timeout=timeout)
        if res.status_code not in (403, 429, 503):
            res.raise_for_status()
            return res
    except Exception:
        pass
    res = cf_scraper.get(url, headers=headers, timeout=timeout)
    res.raise_for_status()
    return res


IT_URL_PRIORITY_RE = re.compile(
    r"(software|developer|engineer|support|sysadmin|network|cyber|data|cloud|devops|qa|tech|programmer|analyst|\bit\b)",
    re.I,
)
BLOCKED_TITLE_RE = re.compile(
    r"(creative developer|substation|control center|lineman|cashier|sales|marketing|graphic design|accountant|nurse)",
    re.I,
)


def crawl_website_with_subpages(name: str, start_url: str, headers: dict, existing_urls: set, max_subpages: int = 20) -> list:
    results = []
    try:
        res = fetch_with_fallback(start_url, headers, timeout=25)
    except Exception as e:
        logging.error(f"Scrape error ({name}): {e}")
        return results

    soup = BeautifulSoup(res.text, "html.parser")
    base_domain = urlparse(start_url).netloc
    priority_links = []
    other_links = []
    seen = {start_url.rstrip("/")}

    for a in soup.find_all("a", href=True):
        raw_href = a["href"].strip()
        if raw_href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        abs_url = urljoin(start_url, raw_href).split("#")[0]
        norm = abs_url.rstrip("/")
        if not is_valid_http_url(abs_url) or norm in seen or abs_url in existing_urls:
            continue
        if urlparse(abs_url).netloc != base_domain or SKIP_EXT_RE.search(abs_url):
            continue
        if re.search(r"/(job|jobs|vacanc|career|opening|position)/[^/]+", abs_url, re.I):
            seen.add(norm)
            link_label = f"{abs_url} {a.get_text(strip=True)}"
            if IT_URL_PRIORITY_RE.search(link_label):
                priority_links.append(abs_url)
            else:
                other_links.append(abs_url)

    sub_links = (priority_links + other_links)[:max_subpages]
    if sub_links:
        for sub_url in sub_links:
            try:
                time.sleep(0.8)
                s_res = fetch_with_fallback(sub_url, headers, timeout=18)
                if s_res.ok and "text/html" in s_res.headers.get("Content-Type", ""):
                    s_soup = BeautifulSoup(s_res.text, "html.parser")
                    results.append((name, sub_url, clean_soup_text(s_soup, sub_url)))
            except Exception as e:
                logging.debug(f"Subpage skip ({sub_url}): {e}")
    else:
        results.append((name, start_url, clean_soup_text(soup, start_url)))

    logging.info(f"Crawled {name}: {len(results)} page(s) queued.")
    return results


    
MODELS_PRIORITY = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"]
ACTIVE_MODEL_INDEX = 0


BELIZE_LOCAL_RE = re.compile(
    r"(belize|belmopan|cayo|san ignacio|benque|orange walk|corozal|stann creek|dangriga|toledo|punta gorda|san pedro|ambergris|placencia)",
    re.I,
)


def extract_jobs_with_gemini(raw_text: str, source_url: str, source_name: str) -> list:
    global ACTIVE_MODEL_INDEX
    now_bz = get_belize_today()
    today_str = now_bz.strftime("%Y-%m-%d")
    prompt = (
        f"Today in Belize (UTC-6) is {today_str}. Extract ONLY genuine technical IT vacancies explicitly listed in the text.\n"
        f"STRICT RULES:\n"
        f"1. VERBATIM TITLE ONLY — NO HALLUCINATION: Extract ONLY jobs actually posted in the text using their exact title. NEVER invent, rename, or guess a job title.\n"
        f"2. TRUE TECHNICAL IT ROLE ONLY: Software Engineering, Web/Mobile Dev, IT Support/Helpdesk, Network/Systems Admin, Cloud, Database/Data Engineering, QA, DevOps, AI/ML, or Cybersecurity (all levels: intern, entry, junior, mid, senior). STRICTLY REJECT Marketing, Graphic Design, Creative Developer (marketing/brand), Electrical/Power Grid/Substation Operators, Customer Service, Call Center, Sales, HR, or Accounting roles.\n"
        f"3. EXPERIENCE_LEVEL: 'Entry-Level' if 0-2 years experience, Intern, Junior, Associate, or entry-level IT support. 'Experienced' if 3+ years experience, Mid-level, Senior, Lead, Staff, or Principal.\n"
        f"4. STRICT LOCATION ELIGIBILITY: Either (A) Physically located in BELIZE (is_remote=false, location='Belize' or Belize city/district), OR (B) 100% REMOTE (is_remote=true) explicitly open to Belize, Central America, LATAM, Caribbean, or Worldwide/Anywhere. STRICTLY REJECT local/onsite jobs in other countries and US-only/EU-only/HIPAA/BCBS remote jobs.\n"
        f"5. EXACT APPLY_URL: Use '{source_url}' as apply_url.\n"
        f"6. ACCURATE DEADLINE (YYYY-MM-DD): Look carefully for 'Apply before', 'Apply Before', 'Closing Date', or 'Deadline' (e.g., 'Dec 13th, 2026' -> '2026-12-13', 'Dec 27, 2026' -> '2026-12-27'). Only if NO deadline is stated anywhere in the text, take the posted/published date and add 21 days (or default to {(now_bz + timedelta(days=14)).strftime('%Y-%m-%d')}). Reject expired roles before {today_str}.\n"
        f"Source: {source_name} ({source_url}) | Content: {raw_text[:14000]}"
    )
    schema = {
        "type": "OBJECT",
        "properties": {
            "jobs": {
                "type": "ARRAY",
                "items": {
                    "type": "OBJECT",
                    "properties": {
                        "job_title": {"type": "STRING"},
                        "company": {"type": "STRING"},
                        "location": {"type": "STRING"},
                        "is_remote": {"type": "BOOLEAN"},
                        "experience_level": {"type": "STRING", "enum": ["Entry-Level", "Experienced"]},
                        "deadline": {"type": "STRING"},
                        "apply_url": {"type": "STRING"},
                        "summary": {"type": "STRING"},
                    },
                    "required": ["job_title", "company", "location", "is_remote", "experience_level", "deadline", "apply_url", "summary"],
                },
            }
        },
        "required": ["jobs"],
    }

    while ACTIVE_MODEL_INDEX < len(MODELS_PRIORITY):
        model_name = MODELS_PRIORITY[ACTIVE_MODEL_INDEX]
        for attempt in range(2):
            try:
                res = ai_client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        temperature=0.1,
                        response_mime_type="application/json",
                        response_schema=schema,
                    ),
                )
                return json.loads(res.text).get("jobs", [])
            except Exception as e:
                err_str = str(e)
                if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                    logging.warning(f"{model_name} hit rate limit; switching to next model for remainder of run...")
                    ACTIVE_MODEL_INDEX += 1
                    break
                logging.warning(f"{model_name} retry ({attempt + 1}/2) on {source_name}: {e}")
                time.sleep((attempt + 1) * 6)
        else:
            ACTIVE_MODEL_INDEX += 1
    return []
    

def send_email_alert(new_jobs: list) -> None:
    if not new_jobs:
        logging.info("No new qualifying IT jobs found this run. No email sent.")
        return
    rows = []
    for j in new_jobs:
        title = html.escape(j["job_title"])
        comp = html.escape(j["company"])
        loc = html.escape(j["location"])
        dl = html.escape(j["deadline"])
        summ = html.escape(j["summary"])
        url = html.escape(j["apply_url"], quote=True)
        rows.append(
            f'<div style="margin-bottom:14px;padding:10px;border:1px solid #ddd;border-radius:6px;">'
            f'<b>{title}</b> - {comp}<br/>'
            f'<small>{loc} | Closes: <b>{dl}</b></small>'
            f'<p>{summ}</p>'
            f'<a href="{url}">View & Apply &rarr;</a></div>'
        )
    try:
        requests.post(
            "https://" + "api." + "resend.com" + "/emails",
            headers={"Authorization": f"Bearer {RESEND_API_KEY}", "Content-Type": "application/json"},
            json={
                "from": "Belize IT Job Agent <onboarding@resend.dev>",
                "to": [ALERT_EMAIL],
                "subject": f"{len(new_jobs)} New IT Vacancy Alert (Belize / Remote)",
                "html": "<h3>New IT Vacancies</h3>" + "".join(rows),
            },
            timeout=15,
        ).raise_for_status()
        logging.info(f"Sent email alert with {len(new_jobs)} job(s).")
    except Exception as e:
        logging.error(f"Resend email error: {e}")

def crawl_belize_jobhub_all_pages(headers: dict, existing_urls: set) -> list:
    base_search_url = "https://belizejobhub.com" + "/search-jobs"
    results = []
    it_job_links = []
    seen_links = set()
    page = 1
    total_pages = 1

    while page <= total_pages and page <= 15:
        page_url = f"{base_search_url}?page={page}"
        try:
            res = fetch_with_fallback(page_url, headers, timeout=20)
        except Exception as e:
            logging.error(f"Belize JobHub pagination error (page {page}): {e}")
            break

        soup = BeautifulSoup(res.text, "html.parser")
        page_text = soup.get_text(" ", strip=True)

        # Parse "Showing Jobs : 73 - 96 Total 150" to compute total pages dynamically
        m = re.search(r"Showing\s+Jobs\s*:\s*(\d+)\s*-\s*(\d+)\s+Total\s+(\d+)", page_text, re.I)
        if m:
            start_idx, end_idx, total_jobs = int(m.group(1)), int(m.group(2)), int(m.group(3))
            per_page = max(1, end_idx - start_idx + 1)
            total_pages = math.ceil(total_jobs / per_page)

        for a in soup.find_all("a", href=True):
            abs_url = urljoin(page_url, a["href"].strip()).split("#")[0]
            if not re.search(r"belizejobhub\.com/job/[^/]+", abs_url, re.I):
                continue
            if abs_url in seen_links or abs_url in existing_urls:
                continue
            seen_links.add(abs_url)
            link_label = f"{abs_url} {a.get_text(strip=True)}"
            if IT_URL_PRIORITY_RE.search(link_label):
                it_job_links.append(abs_url)

        page += 1
        time.sleep(0.6)

    logging.info(f"Belize JobHub: scanned {page - 1}/{total_pages} pages, found {len(it_job_links)} IT job URL(s).")

    for job_url in it_job_links:
        try:
            time.sleep(0.8)
            j_res = fetch_with_fallback(job_url, headers, timeout=15)
            if j_res.ok and "text/html" in j_res.headers.get("Content-Type", ""):
                j_soup = BeautifulSoup(j_res.text, "html.parser")
                results.append(("Belize JobHub", job_url, clean_soup_text(j_soup, job_url)))
        except Exception as e:
            logging.debug(f"Belize JobHub job skip ({job_url}): {e}")

    return results


def run() -> None:
    now_bz = get_belize_today()
    today_str = now_bz.strftime("%Y-%m-%d")
    cleanup_expired_jobs(today_str)
    existing_urls = get_existing_urls()
    candidates = []
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BelizeITJobTracker/1.0"}

    for name, url in RSS_FEEDS:
        try:
            feed = feedparser.parse(url, agent=headers["User-Agent"])
            logging.info(f"RSS {name}: fetched {len(feed.entries)} entries.")
            for e in feed.entries[:10]:
                link = getattr(e, "link", "").strip()
                pub = getattr(e, "published", "") or getattr(e, "updated", "")
                if not is_valid_http_url(link) or link in existing_urls:
                    continue
                page_text = ""
                try:
                    p_res = fetch_with_fallback(link, headers, timeout=12)
                    if p_res.ok:
                        page_text = clean_soup_text(BeautifulSoup(p_res.text, "html.parser"), link)[:5500]
                except Exception:
                    pass
                combined = f"Published: {pub}\nTitle: {getattr(e, 'title', '')}\nSummary: {getattr(e, 'summary', '')}\nFull Page: {page_text}"
                candidates.append((name, link, combined))
        except Exception as e:
            logging.error(f"RSS error ({name}): {e}")

    for name, url in WEBSITE_URLS:
        limit = 20 if "JobHub" in name else 8
        candidates.extend(crawl_website_with_subpages(name, url, headers, existing_urls, max_subpages=limit))

    candidates.extend(crawl_belize_jobhub_all_pages(headers, existing_urls))

    seen_title_company = set()
    newly_inserted = []
    for name, link, raw_text in candidates:
        jobs = extract_jobs_with_gemini(raw_text, link, name)
        time.sleep(5.5)
        for job in jobs:
            if BLOCKED_TITLE_RE.search(job["job_title"]):
                logging.info(f"Blocked non-IT title: {job['job_title']}")
                continue
            final_url = job.get("apply_url", "").strip()
            if not is_valid_http_url(final_url):
                final_url = link
            if final_url == link and link in {u for _, u in WEBSITE_URLS}:
                slug = re.sub(r"[^a-z0-9]+", "-", job["job_title"].lower()).strip("-")
                final_url = link.rstrip("/") + "#" + slug
            tc_key = (job["job_title"].strip().lower(), job["company"].strip().lower())
            if final_url in existing_urls or tc_key in seen_title_company:
                continue
            is_rem = bool(job["is_remote"])
            loc_str = job["location"].strip()
            if not is_rem and not (BELIZE_LOCAL_RE.search(loc_str) or BELIZE_LOCAL_RE.search(name)):
                continue
            dl = job.get("deadline", "")
            try:
                if datetime.strptime(dl, "%Y-%m-%d").date() < now_bz.date():
                    continue
            except ValueError:
                dl = (now_bz + timedelta(days=14)).strftime("%Y-%m-%d")
            exp_level = job.get("experience_level", "Entry-Level")
            if exp_level not in ("Entry-Level", "Experienced"):
                exp_level = "Entry-Level"
            rec = {
                "job_title": job["job_title"][:150],
                "company": job["company"][:120],
                "location": job["location"][:100],
                "is_remote": is_rem,
                "experience_level": exp_level,
                "deadline": dl,
                "apply_url": final_url,
                "summary": job.get("summary", "")[:500],
                "source_name": name,
            }
            try:
                res = supabase.table("jobs").upsert(rec, on_conflict="apply_url", ignore_duplicates=True).execute()
                if res.data:
                    newly_inserted.append(rec)
                    existing_urls.add(final_url)
                    seen_title_company.add(tc_key)
                    logging.info(f"Saved [{exp_level}]: {rec['job_title']} @ {rec['company']}")
            except Exception as e:
                logging.error(f"DB error: {e}")

    send_email_alert(newly_inserted)


if __name__ == "__main__":
    run()

