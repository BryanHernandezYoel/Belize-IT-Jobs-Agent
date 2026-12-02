import os
import re
import time
import html
import json
import logging
from urllib.parse import urljoin, urlparse
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import requests
import feedparser
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
from supabase import create_client, Client

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
BELIZE_TZ = ZoneInfo("America/Belize")
ALERT_EMAIL = "bryanyoelhernandez7@gmail.com"
ai_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
supabase: Client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
BREVO_API_KEY = os.environ["BREVO_API_KEY"]

WEBSITE_URLS = [
    ("Gov of Belize Public Service", "https://publicservice.gov.bz" + "/vacancies"),
    ("Digi (BTL)", "https://livedigi.com" + "/careers"),
    ("Belize Electricity Limited (BEL)", "https://bel.com.bz" + "/Careers.aspx"),
    ("Belize Bank", "https://belizebank.com" + "/careers/"),
    ("Heritage Bank Belize", "https://heritageibt.com" + "/careers/"),
    ("BWSL Belize", "https://bws.bz" + "/vacancies/"),
    ("Belize JobHub Main", "https://belizejobhub.com" + "/jobs"),
    ("Smart Belize JobHub", "https://belizejobhub.com" + "/company/smart-belize-186"),
    ("Transparent BPO Belize", "https://transparentbpo.com" + "/careers/belize/"),
    ("Get on Board LATAM Dev", "https://getonbrd.com" + "/jobs/programming"),
    ("Get on Board LATAM SysAdmin", "https://getonbrd.com" + "/jobs/sysadmin-devops-qa"),
]


RSS_FEEDS = [
    ("WeWorkRemotely Prog", "https://weworkremotely.com" + "/categories/remote-programming-jobs.rss"),
    ("WeWorkRemotely DevOps", "https://weworkremotely.com" + "/categories/remote-devops-sysadmin-jobs.rss"),
    ("WorkingNomads Dev", "https://workingnomads.com" + "/jobs?category=development&format=rss"),
    ("RemoteOK Dev", "https://remoteok.com" + "/remote-dev-jobs.rss"),
    ("Digi Belize FB", "https://fetchrss.com" + "/feed/1xYhLjC3p1Sc1xYhR1G1c0Op.rss"),
]


JSON_APIS = [
    ("Jobicy Remote Dev", "https://jobicy.com"),
    ("Jobicy Remote SysAdmin", "https://jobicy.com"),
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


def clean_soup_text(soup: BeautifulSoup, base_url: str) -> str:
    for tag in soup(["script", "style", "nav", "footer", "header"]):
        tag.decompose()
    for a in soup.find_all("a", href=True):
        abs_href = urljoin(base_url, a["href"].strip())
        if is_valid_http_url(abs_href):
            a.replace_with(f"{a.get_text(strip=True)} ({abs_href})")
    return soup.get_text(separator=" ", strip=True)


def crawl_website_with_subpages(name: str, start_url: str, headers: dict, existing_urls: set, max_subpages: int = 6) -> list:
    results = []
    try:
        res = requests.get(start_url, headers=headers, timeout=15)
        res.raise_for_status()
    except Exception as e:
        logging.error(f"Scrape error ({name}): {e}")
        return results

    soup = BeautifulSoup(res.text, "html.parser")
    base_domain = urlparse(start_url).netloc
    sub_links = []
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
        link_text = a.get_text(strip=True)
        if JOB_LINK_RE.search(abs_url) or JOB_LINK_RE.search(link_text):
            seen.add(norm)
            sub_links.append(abs_url)

    results.append((name, start_url, clean_soup_text(soup, start_url)))
    for sub_url in sub_links[:max_subpages]:
        try:
            time.sleep(1.0)
            s_res = requests.get(sub_url, headers=headers, timeout=12)
            if s_res.ok and "text/html" in s_res.headers.get("Content-Type", ""):
                s_soup = BeautifulSoup(s_res.text, "html.parser")
                results.append((name, sub_url, clean_soup_text(s_soup, sub_url)))
        except Exception as e:
            logging.debug(f"Subpage skip ({sub_url}): {e}")

    logging.info(f"Crawled {name}: main page + {min(len(sub_links), max_subpages)} subpage(s).")
    return results


def extract_jobs_with_gemini(raw_text: str, source_url: str, source_name: str) -> list:
    now_bz = get_belize_today()
    today_str = now_bz.strftime("%Y-%m-%d")
    default_dl = (now_bz + timedelta(days=14)).strftime("%Y-%m-%d")
    prompt = (
        f"Today in Belize (UTC-6) is {today_str}. Extract ALL qualifying IT vacancies for a graduating BSc IT student in Belize.\n"
        f"1. IT ROLE: Software, Web, IT Support, Helpdesk, Network, SysAdmin, Cloud, Database, QA, or Cybersecurity (entry/junior/mid; reject senior director/VP roles).\n"
        f"2. LOCATION: Physically in BELIZE OR 100% REMOTE eligible for Belize, LATAM, Caribbean, or Worldwide (reject US-only or EU-only remote).\n"
        f"3. DEADLINE: Not expired as of {today_str} (default to '{default_dl}' if none).\n"
        f"Source: {source_name} ({source_url}) | Content: {raw_text[:8500]}"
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
                        "deadline": {"type": "STRING"},
                        "apply_url": {"type": "STRING"},
                        "summary": {"type": "STRING"},
                    },
                    "required": ["job_title", "company", "location", "is_remote", "deadline", "apply_url", "summary"],
                },
            }
        },
        "required": ["jobs"],
    }
    for attempt in range(3):
        try:
            res = ai_client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    response_mime_type="application/json",
                    response_schema=schema,
                ),
            )
            return json.loads(res.text).get("jobs", [])
        except Exception as e:
            logging.warning(f"Gemini retry ({attempt + 1}/3) on {source_name}: {e}")
            time.sleep((attempt + 1) * 10)
    return []


def send_email_alert(new_jobs: list) -> None:
    if not new_jobs:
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
            "https://brevo.com",
            headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
            json={
                "sender": {"name": "Belize IT Job Agent", "email": ALERT_EMAIL},
                "to": [{"email": ALERT_EMAIL}],
                "subject": f"{len(new_jobs)} New IT Vacancy Alert (Belize / Remote)",
                "htmlContent": "<h3>New IT Vacancies</h3>" + "".join(rows),
            },
            timeout=15,
        ).raise_for_status()
        logging.info(f"Sent email alert with {len(new_jobs)} job(s).")
    except Exception as e:
        logging.error(f"Brevo email error: {e}")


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
            for e in feed.entries[:10]:
                link = getattr(e, "link", "").strip()
                if is_valid_http_url(link) and link not in existing_urls:
                    candidates.append((name, link, f"Title: {getattr(e, 'title', '')}\nDetails: {getattr(e, 'summary', '')}"))
        except Exception as e:
            logging.error(f"RSS error ({name}): {e}")

    for name, url in JSON_APIS:
        try:
            for item in requests.get(url, headers=headers, timeout=15).json().get("jobs", [])[:10]:
                link = item.get("url", "").strip()
                if is_valid_http_url(link) and link not in existing_urls:
                    candidates.append(
                        (
                            name,
                            link,
                            f"Title: {item.get('jobTitle', '')}\nCompany: {item.get('companyName', '')}\nGeo: {item.get('jobGeo', '')}\nExcerpt: {item.get('jobExcerpt', '')}",
                        )
                    )
        except Exception as e:
            logging.error(f"API error ({name}): {e}")

    for name, url in WEBSITE_URLS:
        candidates.extend(crawl_website_with_subpages(name, url, headers, existing_urls, max_subpages=6))

    newly_inserted = []
    for name, link, raw_text in candidates:
        jobs = extract_jobs_with_gemini(raw_text, link, name)
        time.sleep(4.5)
        for job in jobs:
            final_url = job.get("apply_url", "").strip()
            if not is_valid_http_url(final_url):
                final_url = link
            if final_url == link:
                slug = re.sub(r"[^a-z0-9]+", "-", job["job_title"].lower()).strip("-")
                final_url = link.rstrip("/") + "#" + slug
            if final_url in existing_urls:
                continue
            dl = job.get("deadline", "")
            try:
                if datetime.strptime(dl, "%Y-%m-%d").date() < now_bz.date():
                    continue
            except ValueError:
                dl = (now_bz + timedelta(days=14)).strftime("%Y-%m-%d")
            rec = {
                "job_title": job["job_title"][:150],
                "company": job["company"][:120],
                "location": job["location"][:100],
                "is_remote": bool(job["is_remote"]),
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
                    logging.info(f"Saved: {rec['job_title']} @ {rec['company']}")
            except Exception as e:
                logging.error(f"DB error: {e}")

    send_email_alert(newly_inserted)


if __name__ == "__main__":
    run()
