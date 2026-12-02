import type {JobListing} from '../types/job';
import {addDaysToIsoDate} from '../utils/belizeTime';

/**
 * Realistic Belizean and Remote LATAM/Global CS & IT graduate fallback listings.
 * Used exclusively when VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY are not configured.
 * Includes one expired entry (offset -1 day) to verify America/Belize auto-expiration.
 */
export function buildFallbackJobs(belizeToday: string): JobListing[] {
  return [
    {
      id: 'bz-digi-netops-01',
      job_title: 'Junior Network Operations Engineer',
      company: 'Digi (Belize Telemedia Limited)',
      location: 'Belize City, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 0),
      summary:
        'Monitor fiber-optic core routing, BGP peering, and enterprise LTE/5G infrastructure across Belizean districts. Ideal for CS/IT graduates skilled in Cisco/MikroTik routing, TCP/IP diagnostics, and Linux CLI tooling.',
      apply_url: 'https://www.livedigi.com/careers',
      experience_level: 'Entry-Level',
    },
    {
      id: 'bz-bel-systems-02',
      job_title: 'Enterprise Systems & IT Support Specialist',
      company: 'BEL (Belize Electricity Limited)',
      location: 'Belize City, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 2),
      summary:
        'Administer Windows Server Active Directory, Microsoft 365 tenants, and SCADA-adjacent corporate workstations. Requires strong troubleshooting in PowerShell, virtualization (VMware/Hyper-V), and ticket SLA management.',
      apply_url: 'https://www.bel.com.bz/careers',
      experience_level: 'Experienced',
    },
    {
      id: 'bz-gob-cito-03',
      job_title: 'Junior Full-Stack Web Developer',
      company: 'Government of Belize (CITO)',
      location: 'Belmopan, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 5),
      summary:
        'Build and maintain citizen-facing e-governance portals and internal ministry APIs using TypeScript, React, and PostgreSQL. Strong grasp of REST security, OWASP fundamentals, and relational schema design required.',
      apply_url: 'https://cito.gov.bz',
      experience_level: 'Entry-Level',
    },
    {
      id: 'bz-atlantic-sec-04',
      job_title: 'Core Banking Infrastructure & Security Analyst',
      company: 'Atlantic Bank Limited',
      location: 'Belize City, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 1),
      summary:
        'Assist with SIEM log triage, vulnerability scanning, and endpoint hardening across branch banking networks. Candidates should understand firewall policies, TLS/PKI basics, and SQL audit reporting.',
      apply_url: 'https://www.atlabank.com/careers',
      experience_level: 'Experienced',
    },
    {
      id: 'bz-bwsl-dba-05',
      job_title: 'Junior Database & GIS Systems Administrator',
      company: 'Belize Water Services Limited (BWSL)',
      location: 'Belize City, Belize (Hybrid)',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 9),
      summary:
        'Maintain PostgreSQL/PostGIS spatial databases, automated nightly backups, and municipal utility reporting dashboards. Experience with SQL query optimization, Python scripting, and Linux cron automation is preferred.',
      apply_url: 'https://www.bwsl.com.bz',
      experience_level: 'Entry-Level',
    },
    {
      id: 'bz-heritage-helpdesk-06',
      job_title: 'IT Helpdesk & Endpoint Technician',
      company: 'Heritage Bank Limited',
      location: 'Belize City, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, 13),
      summary:
        'Deliver Tier-1/Tier-2 hardware, VPN, and workstation support for regional branches and remote staff. Familiarity with Intune device provisioning, DNS/DHCP troubleshooting, and hardware imaging is essential.',
      apply_url: 'https://www.heritageibt.com',
      experience_level: 'Entry-Level',
    },
    {
      id: 'remote-latam-fe-07',
      job_title: 'Junior React & TypeScript Developer',
      company: 'BairesDev LATAM Talent Network',
      location: 'Remote (LATAM / CST Aligned)',
      is_remote: true,
      deadline: addDaysToIsoDate(belizeToday, 2),
      summary:
        'Collaborate with distributed product squads to build accessible, responsive SaaS interfaces in React 19, TypeScript, and Tailwind CSS. Requires clean Git workflows, REST/GraphQL integration, and unit testing with Vitest.',
      apply_url: 'https://www.bairesdev.com/careers',
      experience_level: 'Entry-Level',
    },
    {
      id: 'remote-global-devops-08',
      job_title: 'Cloud & Linux Systems Engineer',
      company: 'ScaleGrid Americas',
      location: 'Remote (Global / Americas)',
      is_remote: true,
      deadline: addDaysToIsoDate(belizeToday, 6),
      summary:
        'Operate containerized workloads on AWS, Docker, and Terraform while automating CI/CD pipelines via GitHub Actions. Ideal for engineers experienced with Bash, Nginx reverse proxies, and Prometheus monitoring.',
      apply_url: 'https://scalegrid.io/careers',
      experience_level: 'Experienced',
    },
    {
      id: 'remote-latam-qa-09',
      job_title: 'Associate QA Automation Engineer',
      company: 'Kavak Tech Hub',
      location: 'Remote (LATAM)',
      is_remote: true,
      deadline: addDaysToIsoDate(belizeToday, 11),
      summary:
        'Design end-to-end Playwright test suites and API regression checks for high-traffic web and mobile checkout flows. Requires proficiency in JavaScript/TypeScript, Postman collections, and bug-triage workflows.',
      apply_url: 'https://www.kavak.com/careers',
      experience_level: 'Entry-Level',
    },
    {
      id: 'remote-global-data-10',
      job_title: 'Python & SQL Data Engineer',
      company: 'Vellum Analytics',
      location: 'Remote (Global)',
      is_remote: true,
      deadline: addDaysToIsoDate(belizeToday, 14),
      summary:
        'Develop reliable ETL pipelines in Python and dbt to transform SaaS event streams into clean PostgreSQL analytics marts. Strong SQL window-function skills and production data quality testing required.',
      apply_url: 'https://www.vellum.ai/careers',
      experience_level: 'Experienced',
    },
    {
      id: 'bz-expired-sample-11',
      job_title: 'Legacy Systems Migration Intern (Expired)',
      company: 'Belize Port Authority',
      location: 'Belize City, Belize',
      is_remote: false,
      deadline: addDaysToIsoDate(belizeToday, -1),
      summary:
        'Assisted with archival database cleanup and workstation rollouts. Included to verify automatic expiration prior to today in America/Belize.',
      apply_url: 'https://portauthority.bz',
      experience_level: 'Entry-Level',
    },
  ];
}
