How the playbook rules were tested (run December 23, 2026; numbers quoted in functions/_modern.js and the playbook pages).

1. `fetch.py` (needs access to data.sec.gov) prints the yearly figures of every SEC filer, gone or not, as base64 lines starting with `LAB`. Join, decode and gunzip them into `lab.json`.
2. `python rules.py`, `python report_rules.py`, `python report_debt.py` in the folder that holds `lab.json`.

Each rule is applied after fiscal years 2015 to 2022 with the history then on file, and companies are followed for three years.

3. `python cyclical.py` tests the turnaround rules (December 24, 2026; numbers quoted in functions/_turnaround.js and functions/_industry.js). It also needs `sic.json`, the industry code of each company.

4. `python capcycle.py` tests the capital cycle check (December 24, 2026; numbers quoted in functions/_capcycle.js and functions/_cycle.js).
