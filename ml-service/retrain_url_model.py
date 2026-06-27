import pandas as pd
import numpy as np
import joblib, re, math, os
from collections import Counter
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

def calculate_entropy(s):
    if not s: return 0
    counts = Counter(s)
    probs = [c / len(s) for c in counts.values()]
    return -sum(p * math.log2(p) for p in probs)

def extract_features(url):
    url = str(url)
    domain = url.split("/")[2] if url.count("/") >= 2 else url
    return [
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
    ]

FILE_PATH = "dataset.csv" 
df = pd.read_csv(FILE_PATH)
df.columns = df.columns.str.strip()
df = df.drop_duplicates()

df["Label"] = pd.to_numeric(df["Label"], errors="coerce")
df = df.dropna(subset=["Label"]).reset_index(drop=True)
df["Label"] = df["Label"].astype(int)

url_col = None
for col in ["Domain Name", "URL", "url", "domain", "Domain"]:
    if col in df.columns:
        url_col = col
        break

if url_col is None:
    print("Could not find URL column. Available columns:")
    print(df.columns.tolist())
    exit()

print(f" Using URL column: '{url_col}'")
print(f"   Total rows: {len(df)}")

print("Extracting features...")
X = pd.DataFrame(
    [extract_features(url) for url in df[url_col]],
    columns=[
        "url_length", "dot_count", "hyphen_count", "slash_count",
        "digit_count", "has_ip", "has_at", "has_double_slash",
        "subdomain_count", "entropy"
    ]
)
y = df["Label"]

print(f"   Feature shape: {X.shape}")
print(f"   Label distribution:\n{y.value_counts()}")

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print("\nTraining Random Forest...")
rf = RandomForestClassifier(
    n_estimators=100, max_depth=10,
    max_features="sqrt", random_state=42
)
rf.fit(X_train, y_train)

train_acc = accuracy_score(y_train, rf.predict(X_train))
test_acc  = accuracy_score(y_test,  rf.predict(X_test))
print(f"Train Accuracy: {train_acc*100:.2f}%")
print(f"Test  Accuracy: {test_acc*100:.2f}%")

os.makedirs("models", exist_ok=True)
joblib.dump(rf, "models/rf_model.pkl")
print("\nModel saved to models/rf_model.pkl")