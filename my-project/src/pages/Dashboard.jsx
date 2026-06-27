import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

const RED   = "#cc0000";
const DARK  = "#060610";
const CARD  = "rgba(4,4,14,0.95)";
const BORDER= "#1a1a2e";

export default function Dashboard() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate  = useNavigate();
  const [page, setPage] = useState("scan");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const logout = () => { localStorage.clear(); navigate("/"); };

  const NAV = [
    { id:"scan",    icon:"🔍", label:"URL Scanner"    },
    { id:"pcap",    icon:"📦", label:"PCAP Analyzer"  },
    { id:"history", icon:"📋", label:"Scan History"   },
    { id:"about",   icon:"ℹ️",  label:"About"          },
  ];

  return (
    <div style={S.layout}>
      {/* Sidebar */}
      <aside
        style={{
          ...S.sidebar,
          transform: menuOpen ? "translateX(0)" : "translateX(-100%)"
        }}
      >
        <div style={S.sideTop}>
          <div style={S.brand}>🔗 <span style={{color:RED}}>URL</span> Shield</div>
          <div style={S.userCard}>
            <div style={S.avatar}>{(user.name||"U")[0].toUpperCase()}</div>
            <div>
              <div style={S.userName}>{user.name||"User"}</div>
              <div style={S.userEmail}>{user.email||""}</div>
            </div>
          </div>
        </div>
        <nav style={S.nav}>
          {NAV.map(n => (
            <button key={n.id} style={{...S.navBtn, ...(page===n.id?S.navActive:{})}} onClick={()=>{setPage(n.id);setMenuOpen(false);}}>
              <span style={S.navIcon}>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <button style={S.logoutBtn} onClick={logout}>🚪 Logout</button>
      </aside>

      {/* Main */}
      <main style={S.main}>
        <div style={S.topbar}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              fontSize: "20px",
              background: "none",
              border: "none",
              color: "white",
              marginRight: "10px",
              cursor: "pointer"
            }}
          >
            ☰
          </button>

          <h2 style={S.pageTitle}>
            {NAV.find(n=>n.id===page)?.icon} {NAV.find(n=>n.id===page)?.label}
          </h2>
        </div>

        {page === "scan"    && <ScanPage user={user}/>}
        {page === "pcap"    && <PcapPage user={user}/>}
        {page === "history" && <HistoryPage/>}
        {page === "about"   && <AboutPage/>}
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        * { box-sizing:border-box; }
        body { margin:0; background:${DARK}; }
        ::-webkit-scrollbar { width:6px; }
        ::-webkit-scrollbar-track { background:#0a0a18; }
        ::-webkit-scrollbar-thumb { background:#cc0000; border-radius:3px; }
        input,button,textarea { font-family: 'Share Tech Mono', monospace; }
        input:focus { outline:none; border-color:${RED} !important; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes scanPulse { 0%,100%{opacity:0.6} 50%{opacity:1} }
      `}</style>
    </div>
  );
}

/* ─────────────────────────────────────────────
   URL SCAN PAGE
───────────────────────────────────────────── */
function ScanPage({ user }) {
  const [url,      setUrl]      = useState("");
  const [result,   setResult]   = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [history,  setHistory]  = useState(() => JSON.parse(localStorage.getItem("urlHistory")||"[]"));
  const [repLoading, setRepLoading] = useState(false);

  const scan = async () => {
    if (!url.trim()) return;
    setLoading(true); setResult(null);
    try {
      const { data } = await API.post("/auth/check-url", { url });
      setResult(data);
      const h = [{ url, ...data, ts: new Date().toISOString() }, ...history].slice(0, 50);
      setHistory(h); localStorage.setItem("urlHistory", JSON.stringify(h));
    } catch { setResult({ error: true }); }
    setLoading(false);
  };

  const downloadReport = async () => {
    if (!result) return;
    setRepLoading(true);
    try {
      const res = await API.post("/auth/generate-report",
        { urlResult: result, userEmail: user.email },
        { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = "urlshield_report.pdf"; a.click();
    } catch { alert("Report failed"); }
    setRepLoading(false);
  };

  return (
    <div style={S.pageContent}>
      {/* Input */}
      <div style={S.card}>
        <label style={S.cardLabel}>ENTER URL TO SCAN</label>
        <div style={S.scanRow}>
          <input style={S.scanInput} value={url} onChange={e=>setUrl(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&scan()}
            placeholder="https://example.com/login?id=1' OR 1=1--"/>
          <button style={{...S.scanBtn, opacity: loading?0.7:1}} onClick={scan} disabled={loading}>
            {loading ? <span style={{animation:"spin 0.8s linear infinite",display:"inline-block"}}>⟳</span> : "SCAN"}
          </button>
        </div>

        {loading && (
          <div style={S.scanning}>
            <div style={S.scanBar}/>
            <span style={{color:"#888",fontSize:"0.75rem",animation:"scanPulse 1s infinite"}}>Analyzing URL…</span>
          </div>
        )}
      </div>

      {/* Result */}
      {result && !result.error && (
        <div style={{...S.card, borderColor: result.is_malicious ? RED : "#22cc66", animation:"fadeIn 0.4s ease"}}>
          <div style={S.verdictRow}>
            <div>
              <div style={{color: result.is_malicious ? RED : "#22cc66", fontSize:"1.5rem", fontWeight:"bold", letterSpacing:2}}>
                {result.is_malicious ? "⚠ MALICIOUS" : "✓ SAFE"}
              </div>
              <div style={S.urlPreview}>{result.url?.slice(0,60)}{result.url?.length>60?"…":""}</div>
            </div>
            <div style={S.confBox}>
              <div style={{color: result.is_malicious?RED:"#22cc66", fontSize:"1.8rem", fontWeight:"bold"}}>{result.confidence}%</div>
              <div style={{color:"#555",fontSize:"0.65rem",letterSpacing:1}}>CONFIDENCE</div>
            </div>
          </div>

          {/* Attack badges */}
          {result.attack_types?.length > 0 && (
            <div style={S.section}>
              <div style={S.sectionLabel}>DETECTED ATTACK TYPES</div>
              <div style={S.badgeRow}>
                {result.attack_types.map(a => <Badge key={a} red>{a}</Badge>)}
              </div>
            </div>
          )}

          {/* Flags */}
          {result.reasons?.length > 0 && (
            <div style={S.section}>
              <div style={S.sectionLabel}>HEURISTIC FLAGS</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                {result.reasons.map((r,i) => <Badge key={i}>{r}</Badge>)}
              </div>
            </div>
          )}

          {/* Meta */}
          <div style={S.metaGrid}>
            <MetaItem label="Heuristic Score" value={`${result.heuristic_score} / 8`}/>
            <MetaItem label="Detection Model"  value={result.model_used ? "RF + Rules" : "Rules Only"}/>
            <MetaItem label="Label"            value={result.label?.toUpperCase()}/>
            <MetaItem label="Scanned At"       value={new Date().toLocaleTimeString()}/>
          </div>

          <button style={S.reportBtn} onClick={downloadReport} disabled={repLoading}>
            {repLoading ? "Generating…" : "⬇ Download PDF Report"}
          </button>
        </div>
      )}

      {result?.error && (
        <div style={{...S.card, borderColor:RED}}>
          <p style={{color:RED}}>❌ Scan failed. Make sure the ML service is running on port 8000.</p>
        </div>
      )}

      {/* Recent scans */}
      {history.length > 0 && (
        <div style={S.card}>
          <div style={S.cardLabel}>RECENT SCANS</div>
          <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:8}}>
            {history.slice(0,5).map((h,i) => (
              <div key={i} style={S.historyRow} onClick={()=>setUrl(h.url)}>
                <span style={{color: h.is_malicious?RED:"#22cc66",fontSize:"0.8rem"}}>
                  {h.is_malicious?"⚠":"✓"}
                </span>
                <span style={{flex:1,color:"#888",fontSize:"0.78rem",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{h.url}</span>
                <span style={{color:"#444",fontSize:"0.68rem"}}>{new Date(h.ts).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   PCAP PAGE
───────────────────────────────────────────── */
function PcapPage({ user }) {
  const [file,       setFile]       = useState(null);
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [repLoading, setRepLoading] = useState(false);
  const fileRef = useRef();

  const analyze = async () => {
    if (!file) return;
    setLoading(true); setResult(null);
    const form = new FormData(); form.append("file", file);
    try {
      const { data } = await API.post("/auth/analyze-pcap", form, { headers:{"Content-Type":"multipart/form-data"} });
      setResult(data);
    } catch { setResult({ error: "Analysis failed. Is the ML service running?" }); }
    setLoading(false);
  };

  const downloadReport = async () => {
    if (!result) return;
    setRepLoading(true);
    try {
      const res = await API.post("/auth/generate-report",
        { pcapResult: result, userEmail: user.email },
        { responseType:"blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = "urlshield_pcap_report.pdf"; a.click();
    } catch { alert("Report failed"); }
    setRepLoading(false);
  };

  return (
    <div style={S.pageContent}>
      <div style={S.card}>
        <div style={S.cardLabel}>UPLOAD PCAP FILE</div>
        <input ref={fileRef} type="file" accept=".pcap,.pcapng" style={{display:"none"}} onChange={e=>setFile(e.target.files[0])}/>
        <div style={S.scanRow}>
          <button style={S.fileBtn} onClick={()=>fileRef.current.click()}>
            {file ? `📄 ${file.name}` : "📁 Choose .pcap / .pcapng file"}
          </button>
          <button style={{...S.scanBtn, opacity:(!file||loading)?0.7:1}} onClick={analyze} disabled={!file||loading}>
            {loading ? <span style={{animation:"spin 0.8s linear infinite",display:"inline-block"}}>⟳</span> : "ANALYZE"}
          </button>
        </div>
        {loading && (
          <div style={S.scanning}>
            <div style={S.scanBar}/>
            <span style={{color:"#888",fontSize:"0.75rem",animation:"scanPulse 1s infinite"}}>Parsing packets… this may take a moment.</span>
          </div>
        )}
      </div>

      {result && !result.error && (
        <div style={{...S.card, borderColor: result.is_malicious?RED:"#22cc66", animation:"fadeIn 0.4s ease"}}>
          <div style={S.verdictRow}>
            <div>
              <div style={{color:result.is_malicious?RED:"#22cc66",fontSize:"1.4rem",fontWeight:"bold",letterSpacing:2}}>
                {result.is_malicious ? "⚠ THREATS DETECTED" : "✓ CLEAN TRAFFIC"}
              </div>
              <div style={S.urlPreview}>{result.total_packets} packets analyzed</div>
            </div>
            <div style={S.confBox}>
              <div style={{color:result.is_malicious?RED:"#22cc66",fontSize:"1.8rem",fontWeight:"bold"}}>{result.findings?.length||0}</div>
              <div style={{color:"#555",fontSize:"0.65rem",letterSpacing:1}}>FINDINGS</div>
            </div>
          </div>

          {result.attack_summary?.length > 0 && (
            <div style={S.section}>
              <div style={S.sectionLabel}>ATTACK TYPES FOUND</div>
              <div style={S.badgeRow}>{result.attack_summary.map(a=><Badge key={a} red>{a}</Badge>)}</div>
            </div>
          )}

          {result.findings?.length > 0 && (
            <div style={S.section}>
              <div style={S.sectionLabel}>DETAILED FINDINGS</div>
              <div style={{overflowX:"auto"}}>
                <table style={S.table}>
                  <thead>
                    <tr>{["Attack","Source IP","Destination","Confidence","Detail"].map(h=>(
                      <th key={h} style={S.th}>{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {result.findings.slice(0,15).map((f,i)=>(
                      <tr key={i} style={{background: i%2?"#080818":"#06060f"}}>
                        <td style={S.td}><Badge red>{f.attack}</Badge></td>
                        <td style={S.td}>{f.src}</td>
                        <td style={S.td}>{f.dst}</td>
                        <td style={{...S.td,color:RED}}>{f.confidence}%</td>
                        <td style={{...S.td,fontSize:"0.7rem",color:"#888"}}>{f.detail?.slice(0,55)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.top_sources?.length > 0 && (
            <div style={S.section}>
              <div style={S.sectionLabel}>TOP SOURCE IPs</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                {result.top_sources.map(([ip,cnt])=>(
                  <div key={ip} style={S.ipChip}>{ip} <span style={{color:RED}}>×{cnt}</span></div>
                ))}
              </div>
            </div>
          )}

          <button style={S.reportBtn} onClick={downloadReport} disabled={repLoading}>
            {repLoading ? "Generating…" : "⬇ Download PDF Report"}
          </button>
        </div>
      )}

      {result?.error && (
        <div style={{...S.card, borderColor:RED}}>
          <p style={{color:RED}}>❌ {result.error}</p>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   HISTORY PAGE
───────────────────────────────────────────── */
function HistoryPage() {
  const history = JSON.parse(localStorage.getItem("urlHistory")||"[]");
  const malCount = history.filter(h=>h.is_malicious).length;

  return (
    <div style={S.pageContent}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20}}>
        <StatCard label="Total Scans"    value={history.length} />
        <StatCard label="Malicious"      value={malCount}       color={RED}/>
        <StatCard label="Safe"           value={history.length-malCount} color="#22cc66"/>
      </div>

      <div style={S.card}>
        <div style={S.cardLabel}>SCAN HISTORY</div>
        {history.length === 0 ? (
          <p style={{color:"#555",fontSize:"0.8rem",marginTop:12}}>No scans yet. Go to URL Scanner to start.</p>
        ) : (
          <div style={{overflowX:"auto",marginTop:10}}>
            <table style={S.table}>
              <thead>
                <tr>{["Status","URL","Attack Types","Confidence","Time"].map(h=>(
                  <th key={h} style={S.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {history.map((h,i)=>(
                  <tr key={i} style={{background:i%2?"#080818":"#06060f"}}>
                    <td style={S.td}><span style={{color:h.is_malicious?RED:"#22cc66"}}>{h.is_malicious?"⚠ MALICIOUS":"✓ SAFE"}</span></td>
                    <td style={{...S.td,maxWidth:220,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{h.url}</td>
                    <td style={S.td}>{h.attack_types?.join(", ")||"—"}</td>
                    <td style={{...S.td,color:h.is_malicious?RED:"#22cc66"}}>{h.confidence}%</td>
                    <td style={{...S.td,color:"#555",fontSize:"0.7rem"}}>{new Date(h.ts).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {history.length > 0 && (
          <button style={{...S.reportBtn,background:"#1a0000",marginTop:14,fontSize:"0.78rem"}}
            onClick={()=>{localStorage.removeItem("urlHistory");window.location.reload();}}>
            🗑 Clear History
          </button>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   ABOUT PAGE
───────────────────────────────────────────── */
function AboutPage() {
  const items = [
    ["Detection Method",   "Random Forest + Rule-Based Heuristics"],
    ["Attack Detection",   "SQL Injection, XSS, Command Injection, Path Traversal, SSRF, Open Redirect, Phishing"],
    ["PCAP Analysis",      "Scapy-based deep packet inspection"],
    ["Defense Algorithm",  "K-NN Label Flip Defense (K selected via Algorithm 2)"],
    ["ML Model",           "Random Forest — 100 estimators, max_depth=10"],
    ["Dataset",            "Merged Dataset 6 (custom)"],
    ["Backend",            "Node.js + Express + MongoDB + JWT"],
    ["ML Service",         "Python Flask on port 8000"],
    ["Frontend",           "React + React Router"],
    ["Report Export",      "ReportLab PDF generation"],
  ];
  return (
    <div style={S.pageContent}>
      <div style={S.card}>
        <div style={S.cardLabel}>SYSTEM INFORMATION</div>
        <div style={{display:"flex",flexDirection:"column",gap:0,marginTop:12}}>
          {items.map(([k,v],i)=>(
            <div key={k} style={{display:"flex",gap:16,padding:"10px 0",borderBottom:"1px solid #0e0e1e",background:i%2?"#06060f":"transparent"}}>
              <div style={{width:180,color:"#666",fontSize:"0.75rem",flexShrink:0,paddingLeft:4}}>{k}</div>
              <div style={{color:"#ccc",fontSize:"0.78rem"}}>{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SMALL COMPONENTS
───────────────────────────────────────────── */
function Badge({ children, red }) {
  return (
    <span style={{ background: red?"rgba(204,0,0,0.15)":"rgba(255,255,255,0.05)", color: red?"#ff6666":"#888", border:`1px solid ${red?"rgba(204,0,0,0.4)":"#1e1e1e"}`, borderRadius:4, padding:"2px 8px", fontSize:"0.73rem", whiteSpace:"nowrap" }}>
      {children}
    </span>
  );
}

function MetaItem({ label, value }) {
  return (
    <div style={{ background:"#08081a", border:"1px solid #1a1a2e", borderRadius:6, padding:"8px 12px" }}>
      <div style={{color:"#555",fontSize:"0.65rem",letterSpacing:1,marginBottom:3}}>{label}</div>
      <div style={{color:"#ccc",fontSize:"0.82rem"}}>{value}</div>
    </div>
  );
}

function StatCard({ label, value, color="#ccc" }) {
  return (
    <div style={{...S.card,textAlign:"center",padding:"16px"}}>
      <div style={{color,fontSize:"2rem",fontWeight:"bold"}}>{value}</div>
      <div style={{color:"#555",fontSize:"0.72rem",letterSpacing:1,marginTop:4}}>{label}</div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   STYLES
───────────────────────────────────────────── */
const S = {
  layout     : { display:"flex", minHeight:"100vh", background:DARK, color:"#fff", fontFamily:"'Share Tech Mono',monospace" },
  sidebar: {
  width: 220,
  background: "#06060f",
  borderRight: `1px solid ${BORDER}`,
  display: "flex",
  flexDirection: "column",
  padding: "0 0 20px",
  flexShrink: 0,

  position: "fixed",     // 🔥 important
  top: 0,
  left: 0,
  height: "100%",
  transform: "translateX(-100%)", // hidden by default
  transition: "0.3s ease",
  zIndex: 1000
},
  sideTop    : { padding:"20px 16px 16px" },
  brand      : { color:"#fff", fontWeight:"bold", fontSize:"1rem", letterSpacing:2, marginBottom:20 },
  userCard   : { display:"flex", alignItems:"center", gap:10, background:"rgba(204,0,0,0.08)", border:"1px solid rgba(204,0,0,0.2)", borderRadius:8, padding:"10px 12px" },
  avatar     : { width:32, height:32, borderRadius:"50%", background:RED, display:"flex", justifyContent:"center", alignItems:"center", fontSize:"0.9rem", fontWeight:"bold", flexShrink:0 },
  userName   : { color:"#ddd", fontSize:"0.78rem" },
  userEmail  : { color:"#555", fontSize:"0.65rem", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:120 },
  nav        : { flex:1, display:"flex", flexDirection:"column", gap:2, padding:"16px 10px 0" },
  navBtn     : { display:"flex", alignItems:"center", gap:10, padding:"10px 12px", background:"none", border:"none", color:"#666", cursor:"pointer", borderRadius:6, fontSize:"0.82rem", textAlign:"left", transition:"all 0.2s", borderLeft:"3px solid transparent", width:"100%" },
  navActive  : { color:"#fff", background:"rgba(204,0,0,0.12)", borderLeft:`3px solid ${RED}` },
  navIcon    : { fontSize:"1rem", width:20, textAlign:"center" },
  logoutBtn  : { margin:"0 10px", padding:"10px 12px", background:"none", border:"1px solid #1a1a1a", borderRadius:6, color:"#555", cursor:"pointer", fontSize:"0.8rem", textAlign:"left", transition:"all 0.2s" },
  main       : { flex:1, display:"flex", flexDirection:"column", overflow:"hidden",width: "100%" },
  topbar     : { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"18px 28px", borderBottom:`1px solid ${BORDER}`, background:"rgba(6,6,16,0.9)", backdropFilter:"blur(8px)" },
  pageTitle  : { color:RED, margin:0, fontSize:"1.1rem", letterSpacing:2, fontWeight:"normal" },
  statusDot  : { display:"flex", alignItems:"center", gap:6, color:"#555", fontSize:"0.72rem" },
  dot        : { width:7, height:7, borderRadius:"50%", background:"#22cc66", display:"inline-block", boxShadow:"0 0 6px #22cc66" },
  pageContent: { padding:"24px 28px", overflowY:"auto", flex:1, display:"flex", flexDirection:"column", gap:16 },
  card       : { background:CARD, border:`1px solid ${BORDER}`, borderRadius:10, padding:"18px 22px", transition:"border-color 0.3s" },
  cardLabel  : { color:"#444", fontSize:"0.68rem", letterSpacing:2, marginBottom:12 },
  scanRow    : { display:"flex", gap:10 },
  scanInput  : { flex:1, padding:"11px 14px", background:"#0c0c1a", border:`1px solid ${BORDER}`, borderRadius:6, color:"#fff", fontSize:"0.85rem", transition:"border-color 0.2s" },
  scanBtn    : { padding:"11px 24px", background:RED, color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:"0.85rem", letterSpacing:2, transition:"background 0.2s" },
  fileBtn    : { flex:1, padding:"11px 14px", background:"#0c0c1a", border:`1px solid ${BORDER}`, borderRadius:6, color:"#888", cursor:"pointer", textAlign:"left", fontSize:"0.82rem", transition:"border-color 0.2s" },
  scanning   : { marginTop:12, display:"flex", flexDirection:"column", gap:6 },
  scanBar    : { height:2, background:`linear-gradient(90deg,transparent,${RED},transparent)`, borderRadius:2, animation:"scanPulse 1.2s infinite" },
  verdictRow : { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 },
  urlPreview : { color:"#555", fontSize:"0.74rem", marginTop:4, maxWidth:400, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  confBox    : { textAlign:"center", background:"rgba(0,0,0,0.3)", border:`1px solid ${BORDER}`, borderRadius:8, padding:"10px 18px" },
  section    : { marginBottom:14 },
  sectionLabel:{ color:"#444", fontSize:"0.65rem", letterSpacing:2, marginBottom:8 },
  badgeRow   : { display:"flex", flexWrap:"wrap", gap:6 },
  metaGrid   : { display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:8, marginBottom:16 },
  reportBtn  : { width:"100%", padding:"11px", background:RED, color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:"0.85rem", letterSpacing:1, transition:"background 0.2s" },
  table      : { width:"100%", borderCollapse:"collapse", fontSize:"0.78rem" },
  th         : { padding:"8px 12px", background:"#0c0c1a", color:RED, textAlign:"left", borderBottom:`1px solid ${BORDER}`, fontSize:"0.68rem", letterSpacing:1, whiteSpace:"nowrap" },
  td         : { padding:"8px 12px", color:"#ccc", borderBottom:`1px solid #0a0a16`, verticalAlign:"middle" },
  historyRow : { display:"flex", alignItems:"center", gap:10, padding:"8px 10px", background:"#08081a", borderRadius:6, cursor:"pointer", transition:"background 0.15s" },
  ipChip     : { padding:"4px 10px", background:"#0c0c1a", border:`1px solid ${BORDER}`, borderRadius:4, fontSize:"0.75rem", color:"#888" },
};
