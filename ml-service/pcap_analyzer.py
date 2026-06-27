from scapy.all import rdpcap, TCP, UDP, IP, Raw, DNS, DNSQR, ICMP
import re
from collections import Counter


# ── Payload signatures ──────────────────────────────────────────────
ATTACK_SIGNATURES = {
    "SQL Injection": [
        rb"union[\s+]select", rb"select[\s\S]{0,50}from",
        rb"insert[\s+]into", rb"drop[\s+]table",
        rb"or[\s]*1[\s]*=[\s]*1", rb"'[\s]*--", rb"xp_cmdshell",
        rb"sleep\s*\(", rb"benchmark\s*\(",
    ],
    "XSS (Cross-Site Scripting)": [
        rb"<script[\s>]", rb"javascript:", rb"onerror\s*=",
        rb"alert\s*\(", rb"document\.cookie", rb"onload\s*=",
        rb"eval\s*\(", rb"innerHTML\s*=",
    ],
    "Command Injection": [
        rb";\s*(ls|cat|rm|wget|curl|bash|sh|python|nc)\b",
        rb"\|\s*(ls|cat|bash|sh)", rb"`[^`]{1,80}`",
        rb"\$\([^)]{1,80}\)", rb"/etc/passwd", rb"/bin/sh",
    ],
    "Path Traversal": [
        rb"\.\./", rb"\.\.\\\\", rb"%2e%2e%2f",
        rb"/etc/passwd", rb"/etc/shadow", rb"boot\.ini",
    ],
    "Malware C2 Traffic": [
        rb"cmd\.exe", rb"powershell", rb"/bin/sh",
        rb"wget\s+http", rb"curl\s+-[a-z ]*http",
        rb"base64_decode", rb"meterpreter", rb"msf",
    ],
    "DDoS / Flood": [],   # heuristic-only
}

# Known C2 / backdoor ports
C2_PORTS = {4444, 1337, 31337, 9001, 8888, 6667, 6666, 5555, 2323, 12345}

# DNS amplification / tunneling keywords
DNS_SUSPICIOUS = [b"base64", b".onion", b"dyndns", b"no-ip", b"ngrok"]


def analyze_pcap(filepath: str) -> dict:
    try:
        packets = rdpcap(filepath)
    except Exception as e:
        return {"error": f"Could not read PCAP file: {str(e)}"}

    findings     = []
    src_counter  = Counter()
    dst_ports    = Counter()
    protocol_ctr = Counter()
    payloads     = []   # (src, dst, raw_bytes)
    total_pkts   = len(packets)

    for pkt in packets:
        if IP not in pkt:
            continue
        src_ip = pkt[IP].src
        dst_ip = pkt[IP].dst
        src_counter[src_ip] += 1

        if TCP in pkt:
            protocol_ctr["TCP"] += 1
            dport = pkt[TCP].dport
            sport = pkt[TCP].sport
            dst_ports[dport] += 1

            # C2 ports
            if dport in C2_PORTS or sport in C2_PORTS:
                findings.append(_finding("Malware C2 Traffic",
                    f"Traffic on suspicious port {dport}", src_ip, dst_ip, 87))

        elif UDP in pkt:
            protocol_ctr["UDP"] += 1
            dst_ports[pkt[UDP].dport] += 1

        elif ICMP in pkt:
            protocol_ctr["ICMP"] += 1

        # Collect payloads
        if Raw in pkt:
            payloads.append((src_ip, dst_ip, pkt[Raw].load))

        # DNS inspection
        if pkt.haslayer(DNSQR):
            qname = pkt[DNSQR].qname
            if isinstance(qname, bytes):
                for kw in DNS_SUSPICIOUS:
                    if kw in qname.lower():
                        findings.append(_finding("Malware C2 Traffic",
                            f"Suspicious DNS query: {qname[:60]}", src_ip, dst_ip, 75))

    # ── Payload pattern matching ────────────────────────────────────
    for src, dst, payload in payloads:
        for attack, patterns in ATTACK_SIGNATURES.items():
            if not patterns:
                continue
            for pat in patterns:
                if re.search(pat, payload, re.IGNORECASE):
                    findings.append(_finding(attack,
                        f"Pattern matched: {pat.decode(errors='replace')[:50]}",
                        src, dst, 90))
                    break

    # ── DDoS / flood heuristics ─────────────────────────────────────
    if total_pkts > 0:
        top_src = src_counter.most_common(1)[0] if src_counter else (None, 0)
        if top_src[1] > max(total_pkts * 0.35, 40):
            findings.append(_finding("DDoS / Flood",
                f"Volume flood from {top_src[0]}: {top_src[1]}/{total_pkts} packets",
                top_src[0], "multiple", 82))

    unique_dports = len(dst_ports)
    if unique_dports > 40:
        findings.append(_finding("DDoS / Flood",
            f"Port scan: {unique_dports} unique destination ports probed",
            "multiple", "multiple", 88))

    # ── SYN flood detection ─────────────────────────────────────────
    syn_count = sum(
        1 for pkt in packets
        if TCP in pkt and pkt[TCP].flags == 0x02  # SYN only
    )
    if syn_count > max(total_pkts * 0.6, 50):
        findings.append(_finding("DDoS / Flood",
            f"SYN flood: {syn_count} pure SYN packets ({round(syn_count/total_pkts*100)}%)",
            "multiple", "multiple", 90))

    # ── De-duplicate ────────────────────────────────────────────────
    seen, unique = set(), []
    for f in findings:
        key = (f["attack"], f["src"], f["detail"][:30])
        if key not in seen:
            seen.add(key); unique.append(f)

    attack_summary = sorted({f["attack"] for f in unique})

    return {
        "total_packets"  : total_pkts,
        "attack_summary" : attack_summary,
        "findings"       : unique,
        "top_sources"    : src_counter.most_common(5),
        "top_dst_ports"  : dst_ports.most_common(10),
        "protocol_counts": dict(protocol_ctr),
        "is_malicious"   : len(unique) > 0,
    }


def _finding(attack, detail, src, dst, confidence):
    return {
        "attack"    : attack,
        "detail"    : detail,
        "src"       : src,
        "dst"       : dst,
        "confidence": confidence,
    }
