import re, math, joblib, os
import pandas as pd
from collections import Counter

MODEL_PATH = os.path.join(os.path.dirname(__file__), "models", "rf_model.pkl")

try:
    rf_model        = joblib.load(MODEL_PATH)
    MODEL_AVAILABLE = True
    print(" RF model loaded successfully")
except Exception as e:
    rf_model        = None
    MODEL_AVAILABLE = False
    print(f" RF model not found ({e}), using rule-based detection only")


def calculate_entropy(s):
    if not s: return 0
    counts = Counter(s)
    probs  = [c / len(s) for c in counts.values()]
    return -sum(p * math.log2(p) for p in probs)

def extract_features(url):
    domain = url.split("/")[2] if "/" in url else url
    return pd.DataFrame([[
        len(url),
        url.count("."),
        url.count("-"),
        url.count("/"),
        sum(c.isdigit() for c in url),
        int(bool(re.match(r"https?://\d+\.\d+\.\d+\.\d+", url))),
        int("@" in url),
        int("//" in url[7:]),
        max(len(domain.split(".")) - 2, 0),
        calculate_entropy(url),
    ]], columns=[
        "url_length", "dot_count", "hyphen_count", "slash_count",
        "digit_count", "has_ip", "has_at", "has_double_slash",
        "subdomain_count", "entropy"
    ])

ATTACK_RULES = {
    "SQL Injection": [
        r"(union[\s+]select|select[\s\S]+from|insert[\s+]into"
        r"|drop[\s+]table|update[\s\S]+set|delete[\s+]from"
        r"|or[\s+]1[\s]*=[\s]*1|'[\s]*--|;\s*--|\bexec\b|\bxp_cmdshell\b"
        r"|benchmark\s*\(|sleep\s*\(|waitfor\s+delay)",
    ],
    "XSS (Cross-Site Scripting)": [
        r"(<script[\s>]|</script>|javascript\s*:|on\w+\s*="
        r"|alert\s*\(|document\.cookie|<img[^>]+src\s*="
        r"|eval\s*\(|innerHTML\s*=|vbscript\s*:|data\s*:text/html)",
    ],
    "Command Injection": [
        r"(;\s*(ls|cat|rm|wget|curl|bash|sh|python|perl|nc\b|netcat"
        r"|chmod|chown|id\b|whoami|uname|pwd|env|printenv)\b"
        r"|\|\s*(ls|cat|bash|sh|python|wget|curl)\b"
        r"|`[^`]{1,100}`|\$\([^)]{1,100}\))",
    ],
    "Path Traversal": [
        r"(\.\./|\.\.\\|%2e%2e%2f|%252e%252e|%2e%2e/|\.\.%2f"
        r"|/etc/passwd|/etc/shadow|/etc/hosts|/proc/self"
        r"|boot\.ini|win\.ini|system32|/windows/system)",
    ],
    "Open Redirect": [
        r"(redirect\s*=|return\s*=|url\s*=|next\s*=|to\s*="
        r"|goto\s*=|redir\s*=|dest\s*=|destination\s*=)"
        r"[^&\s]*(https?://|//)[^'\"\s]+",
    ],
    "SSRF": [
        r"(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|0x7f000001"
        r"|169\.254\.169\.254|metadata\.google\.internal"
        r"|internal|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.).*"
        r"(http|ftp|file|gopher|dict|ldap)",
    ],
    "Phishing": [
        r"(paypal|amazon|microsoft|google|apple|netflix|facebook"
        r"|instagram|twitter|bank|chase|wellsfargo|citibank)"
        r"[^a-z0-9]*(login|signin|verify|update|secure|account"
        r"|password|confirm|suspend|unusual)",
    ],
    "LFI / RFI": [
        r"(include|require|include_once|require_once)\s*\("
        r"|php://filter|php://input|expect://|data://text"
        r"|file://|zip://|phar://",
    ],
}

def rule_based_detect(url):
    url_lower = url.lower()
    triggered = []
    for attack, patterns in ATTACK_RULES.items():
        for pattern in patterns:
            if re.search(pattern, url_lower, re.IGNORECASE):
                triggered.append(attack)
                break
    return triggered


SUSPICIOUS_TLDS = {".xyz",".tk",".ml",".ga",".cf",".gq",".top",
                   ".work",".click",".loan",".win",".download",".racing"}

def heuristic_score(url):
    score   = 0
    reasons = []
    url_l   = url.lower()

    if len(url) > 75:
        score += 1; reasons.append("Unusually long URL (>75 chars)")
    if len(url) > 120:
        score += 1; reasons.append("Very long URL (>120 chars)")
    if url.count(".") > 4:
        score += 1; reasons.append("Excessive subdomains (>4 dots)")
    if "@" in url:
        score += 2; reasons.append("@ symbol present in URL")
    if re.search(r"\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}", url):
        score += 2; reasons.append("IP address used instead of domain")
    if url.count("-") > 3:
        score += 1; reasons.append("Excessive hyphens (>3)")
    if url.count("/") > 7:
        score += 1; reasons.append("Deep path nesting (>7 slashes)")
    if re.search(r"%[0-9a-fA-F]{2}", url):
        score += 1; reasons.append("URL encoding / obfuscation detected")
    if re.search(r"https?://[^/]*https?://", url_l):
        score += 2; reasons.append("Nested URL detected")
    if calculate_entropy(url) > 4.5:
        score += 1; reasons.append("High URL entropy (random-looking string)")
    if any(url_l.endswith(t) or f"{t}/" in url_l for t in SUSPICIOUS_TLDS):
        score += 2; reasons.append("Suspicious TLD detected")
    if re.search(r"\b(free|win|prize|lucky|gift|bonus|offer|click|download)\b", url_l):
        score += 1; reasons.append("Suspicious keywords in URL")

    return score, reasons

def analyze_url(url):
    attack_types     = rule_based_detect(url)
    h_score, reasons = heuristic_score(url)

    model_label      = None
    model_confidence = None

    if MODEL_AVAILABLE:
        try:
            features         = extract_features(url)
            pred             = rf_model.predict(features)[0]
            proba            = rf_model.predict_proba(features)[0]
            model_label      = int(pred)
            model_confidence = round(float(max(proba)) * 100, 1)
        except Exception as e:
            print(f"Model prediction error: {e}")

    is_malicious = (
        model_label == 1
        or len(attack_types) > 0
        or h_score >= 3
    )

    if model_confidence is not None and model_confidence > 10.0:
        confidence = model_confidence
    elif is_malicious:
        confidence = min(round(h_score / 9 * 100, 1), 99)
    else:
        confidence = max(round(100 - h_score * 12, 1), 55)

    return {
        "url"            : url,
        "is_malicious"   : bool(is_malicious),
        "label"          : "malicious" if is_malicious else "safe",
        "confidence"     : confidence,
        "attack_types"   : attack_types if attack_types else (["Suspicious URL"] if is_malicious else []),
        "heuristic_score": h_score,
        "reasons"        : reasons,
        "model_used"     : MODEL_AVAILABLE,
    }
