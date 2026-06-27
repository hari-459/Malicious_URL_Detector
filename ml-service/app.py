from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import os, tempfile
from url_detector     import analyze_url
from pcap_analyzer    import analyze_pcap
from report_generator import generate_report

app = Flask(__name__)
CORS(app)

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "OK"})

@app.route("/predict", methods=["POST"])
def predict():
    data = request.json or {}
    url  = data.get("url", "").strip()
    if not url:
        return jsonify({"error": "No URL provided"}), 400
    return jsonify(analyze_url(url))

@app.route("/analyze-pcap", methods=["POST"])
def analyze():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
    f   = request.files["file"]
    tmp = tempfile.NamedTemporaryFile(suffix=".pcap", delete=False)
    tmp.write(f.read())
    tmp.close()                   
    try:
        result = analyze_pcap(tmp.name)
    finally:
        try:
            os.unlink(tmp.name)  
        except Exception:
            pass                 
    return jsonify(result)

@app.route("/generate-report", methods=["POST"])
def report():
    data        = request.json or {}
    url_result  = data.get("urlResult")
    pcap_result = data.get("pcapResult")
    user_email  = data.get("userEmail", "")
    if not url_result and not pcap_result:
        return jsonify({"error": "No data provided"}), 400
    pdf_buffer = generate_report(url_result, pcap_result, user_email)
    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name="urlshield_report.pdf",
    )

if __name__ == "__main__":
    app.run(host="0.0.0.0",port=8000, debug=True)
