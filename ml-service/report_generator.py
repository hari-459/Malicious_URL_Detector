from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table,
    TableStyle, HRFlowable, KeepTogether,
)
from reportlab.lib.units import cm
from collections import Counter
from datetime import datetime
import io

# ── Colors ──────────────────────────────────────────────────────────
C_RED   = colors.HexColor("#cc0000")
C_DARK  = colors.HexColor("#1a1a2e")
C_GREY  = colors.HexColor("#f4f4f4")
C_GREEN = colors.HexColor("#22aa55")
C_WHITE = colors.white
C_LIGHT = colors.HexColor("#e8e8e8")


def generate_report(url_result=None, pcap_result=None, user_email=""):
    buf    = io.BytesIO()
    doc    = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=2*cm, rightMargin=2*cm,
        topMargin=2.2*cm, bottomMargin=2*cm,
    )
    styles = getSampleStyleSheet()
    story  = []

    # ── Custom paragraph styles ──────────────────────────────────────
    T = ParagraphStyle
    title_s  = T("title",  fontSize=22, textColor=C_RED,   fontName="Helvetica-Bold", spaceAfter=2)
    sub_s    = T("sub",    fontSize=9,  textColor=colors.grey, spaceAfter=6)
    h2_s     = T("h2",     fontSize=13, textColor=C_DARK,  fontName="Helvetica-Bold", spaceBefore=16, spaceAfter=6)
    h3_s     = T("h3",     fontSize=10, textColor=C_DARK,  fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=4)
    normal   = styles["Normal"]
    small    = T("small",  fontSize=8,  textColor=colors.grey)

    def hr(): return HRFlowable(width="100%", thickness=1, color=C_LIGHT, spaceAfter=6)
    def red_hr(): return HRFlowable(width="100%", thickness=2, color=C_RED, spaceBefore=2, spaceAfter=8)

    def kv_table(rows, col_w=(4*cm, 13*cm)):
        t = Table(rows, colWidths=col_w)
        t.setStyle(TableStyle([
            ("BACKGROUND",     (0,0),(0,-1), C_GREY),
            ("FONTNAME",       (0,0),(0,-1), "Helvetica-Bold"),
            ("FONTSIZE",       (0,0),(-1,-1), 9),
            ("ROWBACKGROUNDS", (0,0),(-1,-1), [C_WHITE, C_GREY]),
            ("BOX",            (0,0),(-1,-1), 0.4, colors.lightgrey),
            ("INNERGRID",      (0,0),(-1,-1), 0.25, colors.lightgrey),
            ("VALIGN",         (0,0),(-1,-1), "TOP"),
            ("TOPPADDING",     (0,0),(-1,-1), 5),
            ("BOTTOMPADDING",  (0,0),(-1,-1), 5),
        ]))
        return t

    # ── Header ──────────────────────────────────────────────────────
    story += [
        Paragraph("🔗 URL Shield", title_s),
        Paragraph("Malicious URL Detection System — Security Report", sub_s),
        red_hr(),
        Spacer(1, 0.2*cm),
    ]

    meta_rows = [
        ["Generated",   datetime.now().strftime("%Y-%m-%d  %H:%M:%S")],
        ["User",        user_email or "Anonymous"],
        ["Report Type", ", ".join(filter(None, [
            "URL Analysis"  if url_result  else "",
            "PCAP Analysis" if pcap_result else "",
        ]))],
    ]
    story += [kv_table(meta_rows), Spacer(1, 0.6*cm)]

    # ── URL Section ─────────────────────────────────────────────────
    if url_result:
        is_mal   = url_result.get("is_malicious", False)
        v_color  = "red" if is_mal else "green"
        v_label  = "⚠ MALICIOUS" if is_mal else "✓ SAFE"

        story += [
            KeepTogether([
                Paragraph("URL Analysis", h2_s),
                hr(),
                Paragraph(
                    f'Verdict: <font color="{v_color}"><b>{v_label}</b></font>',
                    T("verd", fontSize=13, spaceBefore=4, spaceAfter=8)
                ),
            ]),
        ]

        url_rows = [
            ["URL",            url_result.get("url", "N/A")],
            ["Label",          url_result.get("label", "").upper()],
            ["Confidence",     f"{url_result.get('confidence', 0)}%"],
            ["Attack Types",   ", ".join(url_result.get("attack_types", [])) or "None detected"],
            ["Heuristic Score",str(url_result.get("heuristic_score", 0)) + " / 9"],
            ["Detection Model","RF + Rules" if url_result.get("model_used") else "Rules Only"],
        ]
        if url_result.get("reasons"):
            url_rows.append(["Heuristic Flags", "  •  ".join(url_result["reasons"])])

        story += [kv_table(url_rows), Spacer(1, 0.6*cm)]

    # ── PCAP Section ────────────────────────────────────────────────
    if pcap_result and not pcap_result.get("error"):
        is_mal  = pcap_result.get("is_malicious", False)
        v_color = "red" if is_mal else "green"
        v_label = "⚠ Threats Detected" if is_mal else "✓ Clean Traffic"
        n_find  = len(pcap_result.get("findings", []))

        story += [
            KeepTogether([
                Paragraph("PCAP Analysis", h2_s),
                hr(),
                Paragraph(
                    f'Verdict: <font color="{v_color}"><b>{v_label}</b></font>',
                    T("verd2", fontSize=13, spaceBefore=4, spaceAfter=8)
                ),
            ]),
        ]

        meta_pcap = [
            ["Total Packets",   str(pcap_result.get("total_packets", 0))],
            ["Total Findings",  str(n_find)],
            ["Attack Types",    ", ".join(pcap_result.get("attack_summary", [])) or "None"],
        ]
        if pcap_result.get("protocol_counts"):
            pc = pcap_result["protocol_counts"]
            meta_pcap.append(["Protocols", "  ".join(f"{k}:{v}" for k,v in pc.items())])

        story += [kv_table(meta_pcap), Spacer(1, 0.3*cm)]

        # Attack summary table
        atk_cnt = Counter(f["attack"] for f in pcap_result.get("findings", []))
        if atk_cnt:
            story.append(Paragraph("Attack Summary", h3_s))
            rows = [["Attack Type", "Count", "Severity"]]
            severity = {
                "SQL Injection": "High", "XSS (Cross-Site Scripting)": "High",
                "Command Injection": "Critical", "DDoS / Flood": "High",
                "Malware C2 Traffic": "Critical", "Path Traversal": "Medium",
                "Open Redirect": "Medium", "SSRF": "High",
            }
            for atk, cnt in sorted(atk_cnt.items(), key=lambda x: -x[1]):
                rows.append([atk, str(cnt), severity.get(atk, "Medium")])
            t = Table(rows, colWidths=[9*cm, 3*cm, 5*cm])
            t.setStyle(TableStyle([
                ("BACKGROUND",     (0,0),(-1,0), C_RED),
                ("TEXTCOLOR",      (0,0),(-1,0), C_WHITE),
                ("FONTNAME",       (0,0),(-1,0), "Helvetica-Bold"),
                ("FONTSIZE",       (0,0),(-1,-1), 9),
                ("ROWBACKGROUNDS", (0,1),(-1,-1), [C_WHITE, C_GREY]),
                ("BOX",            (0,0),(-1,-1), 0.4, colors.lightgrey),
                ("INNERGRID",      (0,0),(-1,-1), 0.25, colors.lightgrey),
                ("TOPPADDING",     (0,0),(-1,-1), 5),
                ("BOTTOMPADDING",  (0,0),(-1,-1), 5),
            ]))
            story += [t, Spacer(1, 0.3*cm)]

        # Detailed findings
        findings = pcap_result.get("findings", [])
        if findings:
            story.append(Paragraph("Detailed Findings", h3_s))
            rows = [["Attack", "Source IP", "Destination", "Conf.", "Detail"]]
            for f in findings[:25]:
                rows.append([
                    f.get("attack", "")[:28],
                    f.get("src", ""),
                    f.get("dst", ""),
                    f"{f.get('confidence',0)}%",
                    f.get("detail", "")[:55],
                ])
            t = Table(rows, colWidths=[3.8*cm, 3*cm, 3*cm, 1.6*cm, 5.6*cm])
            t.setStyle(TableStyle([
                ("BACKGROUND",     (0,0),(-1,0), C_DARK),
                ("TEXTCOLOR",      (0,0),(-1,0), C_WHITE),
                ("FONTNAME",       (0,0),(-1,0), "Helvetica-Bold"),
                ("FONTSIZE",       (0,0),(-1,-1), 7.5),
                ("ROWBACKGROUNDS", (0,1),(-1,-1), [C_WHITE, C_GREY]),
                ("BOX",            (0,0),(-1,-1), 0.4, colors.lightgrey),
                ("INNERGRID",      (0,0),(-1,-1), 0.25, colors.lightgrey),
                ("TOPPADDING",     (0,0),(-1,-1), 4),
                ("BOTTOMPADDING",  (0,0),(-1,-1), 4),
                ("WORDWRAP",       (4,1),(4,-1), True),
            ]))
            story += [t, Spacer(1, 0.3*cm)]

        # Top source IPs
        top_src = pcap_result.get("top_sources", [])
        if top_src:
            story.append(Paragraph("Top Source IPs", h3_s))
            rows = [["IP Address", "Packet Count"]]
            for ip, cnt in top_src:
                rows.append([ip, str(cnt)])
            t = Table(rows, colWidths=[10*cm, 7*cm])
            t.setStyle(TableStyle([
                ("BACKGROUND",     (0,0),(-1,0), C_DARK),
                ("TEXTCOLOR",      (0,0),(-1,0), C_WHITE),
                ("FONTNAME",       (0,0),(-1,0), "Helvetica-Bold"),
                ("FONTSIZE",       (0,0),(-1,-1), 9),
                ("ROWBACKGROUNDS", (0,1),(-1,-1), [C_WHITE, C_GREY]),
                ("BOX",            (0,0),(-1,-1), 0.4, colors.lightgrey),
                ("INNERGRID",      (0,0),(-1,-1), 0.25, colors.lightgrey),
                ("TOPPADDING",     (0,0),(-1,-1), 5),
                ("BOTTOMPADDING",  (0,0),(-1,-1), 5),
            ]))
            story += [t, Spacer(1, 0.3*cm)]

    # ── Footer ──────────────────────────────────────────────────────
    story += [
        Spacer(1, 1*cm),
        HRFlowable(width="100%", thickness=1, color=C_LIGHT),
        Spacer(1, 0.2*cm),
        Paragraph(
            "Generated by URL Shield — Malicious URL Detection System  |  Confidential",
            T("foot", fontSize=7, textColor=colors.grey, alignment=1),
        ),
    ]

    doc.build(story)
    buf.seek(0)
    return buf
