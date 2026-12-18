"""Parse L'Oréal FF receipts (text from `pdftotext -layout`) into a CSV of product lines.

Usage: python3 -I scripts/receipts/parse_receipts.py <txt_dir> > lines.csv

Only invoice number, order number, invoice date and product lines are read.
No customer data (name, address, Kunden-Nr.) is extracted.
Exits non-zero if any invoice's line totals differ from its Gesamtbetrag by more than 0.02 EUR.
"""
import csv
import glob
import os
import re
import sys

NUM = r"-?[\d.]+,\d{2}"
POS_RE = re.compile(
    rf"^(\d+)\s+(\d{{8,14}})\s+(.*?)\s{{2,}}(\d+)\s+({NUM}) €\s+({NUM}) €\s+({NUM}) €\s+({NUM}) €"
    rf"\s+([\d,]+) %\s+({NUM}) €\s+({NUM}) €"
)
# A new position (product or shipping) starts a line; it ends the previous name's continuation lines.
NEXT_POS_RE = re.compile(r"^\d+\s+(\d{8,14}|STANDARD)")
FIELDS = ["invoice", "order", "date", "ean", "name", "qty", "unit_net", "disc_net",
          "unit_net_after", "total_net", "vat_pct", "total_gross"]


def to_float(text):
    return float(text.replace(".", "").replace(",", "."))


def parse_file(path):
    lines = open(path, encoding="utf-8").read().splitlines()
    text = "\n".join(lines)
    invoice = re.search(r"Rechnungs-Nr\.:\s*(\d+)", text).group(1)
    day, month, year = re.search(r"Rechnungs-/Lieferdatum:\s*([\d.]+)", text).group(1).split(".")
    order = re.search(r"Bestell-Nr\.:\s*(\S+)", text).group(1)
    total = to_float(re.search(rf"Gesamtbetrag\s+({NUM}) €", text).group(1))

    rows, i = [], 0
    while i < len(lines):
        m = POS_RE.match(lines[i].strip())
        if not m:
            i += 1
            continue
        name = [m.group(3).strip()]
        j = i + 1
        while j < len(lines) and lines[j].strip() and not NEXT_POS_RE.match(lines[j].strip()):
            name.append(lines[j].strip())
            j += 1
        rows.append({
            "invoice": invoice, "order": order, "date": f"{year}-{month}-{day}",
            "ean": m.group(2), "name": " ".join(name), "qty": int(m.group(4)),
            "unit_net": to_float(m.group(5)), "disc_net": to_float(m.group(6)),
            "unit_net_after": to_float(m.group(7)), "total_net": to_float(m.group(8)),
            "vat_pct": to_float(m.group(9)), "total_gross": to_float(m.group(11)),
        })
        i = j
    line_sum = sum(r["total_gross"] for r in rows)
    ok = abs(line_sum - total) <= 0.02
    if not ok:
        print(f"TOTAL MISMATCH {os.path.basename(path)}: lines {line_sum:.2f} vs Gesamtbetrag {total:.2f}",
              file=sys.stderr)
    return rows, ok


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: parse_receipts.py <txt_dir>")
    all_rows, all_ok = [], True
    for path in sorted(glob.glob(os.path.join(sys.argv[1], "*.txt"))):
        rows, ok = parse_file(path)
        all_rows += rows
        all_ok &= ok
    writer = csv.DictWriter(sys.stdout, fieldnames=FIELDS)
    writer.writeheader()
    writer.writerows(all_rows)
    print(f"{len(all_rows)} lines, {len({r['invoice'] for r in all_rows})} invoices", file=sys.stderr)
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
