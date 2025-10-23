import React, { useMemo, useState, useEffect } from "react";

/**
 * ZERO-dependency version for online compilers
 * -------------------------------------------------
 * - No shadcn/ui, no path aliases ("@/...")
 * - Pure React + tiny inline styles
 * - Plain JS (no TypeScript)
 *
 * Features:
 * - Filter by situation, coverage, tags, game tab
 * - Search
 * - Click a play → modal with Setups & Routes
 * - Quick Add, Import/Export (localStorage persists)
 */

// ---------------------------------------------
// Seed Data (edit freely — or Import/Export JSON)
// ---------------------------------------------
const SEED = [
  {
    id: "play-verts-hb-under",
    game: "CFB26",
    name: "Verts HB Under",
    formation: "Gun Trips TE",
    concept: "Four Verticals",
    hash: "Any",
    situations: ["1st & 10", "2nd & Long", "2-Minute"],
    coverBeaters: ["Cover 3", "Match", "Cover 4"],
    tags: ["Trips", "Pass", "Shot"],
    setups: [
      { label: "Base", steps: [
        "Hot route HB to an under/angle if available; keep RB check release",
        "Smart route inside seam vs. short yardage",
        "ID Mike if pressure look"
      ]},
      { label: "vs Press Man", steps: [
        "Motion outside WR in a step for free release",
        "RB on option/angle as quick answer",
        "Snap before DB adjusts"
      ]}
    ],
    routes: {
      QB: ["Read field-side seam → boundary seam → HB under/angle → checkdown"],
      HB: ["Under/Angle: settle vs zone, run away vs man"],
      TE: ["Bender vs 2-high; settle between safeties"],
      Slot: ["Inside seam; lean away from post safety"],
      X: ["Outside seam/go; win outside release"],
      Z: ["Clear/go to occupy corner"],
    },
    notes: "Great vs Cover 3 & Match. Take the seam if hook defenders don’t carry verticals."
  },
  {
    id: "play-flood",
    game: "Madden",
    name: "Flood",
    formation: "Gun Bunch",
    concept: "Flood/Hi-Lo Sail",
    hash: "Any",
    situations: ["1st & 10", "Red Zone", "3rd & Medium"],
    coverBeaters: ["Cover 3", "Cover 2"],
    tags: ["Bunch", "Pass", "Sideline"],
    setups: [
      { label: "Standard", steps: [
        "Streak the point man to clear",
        "Corner route as primary; drag underneath",
        "Block HB or put on check swing vs blitz"
      ]}
    ],
    routes: {
      QB: ["Corner (primary) → Flat/Drag → Streak if no deep third"],
      HB: ["Block or swing left as hot"],
      TE: ["Corner; snap off vs cloud corner"],
      Slot: ["Flat/Quick out for hi–low"],
      X: ["Go/Clear"],
    },
    notes: "Classic Cover 3 beater: hi–low the curl/flat defender."
  },
  {
    id: "play-mesh",
    game: "CFB26",
    name: "Mesh",
    formation: "Gun Trips Open",
    concept: "Mesh/Y-Sit",
    hash: "Any",
    situations: ["3rd & Short", "1st & 10"],
    coverBeaters: ["Man", "Blitz"],
    tags: ["Trips", "Pass", "Crossers"],
    setups: [
      { label: "Base", steps: [
        "Streak the outside to clear",
        "Smart Route Y sit to sticks on 3rd & Short",
        "RB on swing opposite mesh" 
      ]}
    ],
    routes: {
      QB: ["Shallow cross → Mesh sit → Swing/Checkdown"],
      Y: ["Hook/sit at hole; settle vs zone"],
      Slot: ["Drag under at 4–5 yds"],
      X: ["Drag opposite; rub vs man"],
      HB: ["Swing opposite mesh; hot vs pressure"],
    },
    notes: "Answers man and pressure. Don’t force the sit if MLB walls it."
  },
  {
    id: "play-power-o",
    game: "CFB26",
    name: "Power O (HB Lead)",
    formation: "Pistol Strong I Flex",
    concept: "Gap — Power O",
    hash: "Any",
    situations: ["1st & 10", "2nd & Medium", "Red Zone"],
    coverBeaters: ["Light Box"],
    tags: ["Run", "Power", "Under Center/Pistol"],
    setups: [
      { label: "Standard", steps: [
        "ID force player; double at POA → puller to play-side LB",
        "Motion Z to crack safety if they spin down",
        "Alert RPO bubble if apex widens"
      ]}
    ],
    routes: {
      QB: ["Hand off; keep alert vs unblocked edge"],
      HB: ["Ride; press double then bounce/cutback based on spill/box"],
      TE: ["Down block; climb if shade crosses face"],
      Z: ["Crack/arc to safety depending on call"],
    },
    notes: "Your bread-and-butter run vs Over/Even fronts."
  },
  {
    id: "play-smash-return",
    game: "Madden",
    name: "Smash Return",
    formation: "Gun Tight Slots",
    concept: "Smash/Return",
    hash: "Any",
    situations: ["Red Zone", "3rd & Medium"],
    coverBeaters: ["Cover 2", "Man"],
    tags: ["Tight", "Pass", "Sideline"],
    setups: [
      { label: "Cloud 2", steps: [
        "Put outside WR on hitch/return",
        "Corner by slot; flat control under",
        "Peek hole shot vs half safety slow to widen"
      ]}
    ],
    routes: {
      QB: ["Corner vs 2 → Return/Hitch → Flat"],
      Slot: ["Corner; win leverage to numbers"],
      X: ["Return: sit vs zone, snap vs man"],
      HB: ["Flat/arrow as quick throw"],
    },
    notes: "Stress the cloud corner; alert hole vs late half safety."
  }
];

const SITUATION_PRESETS = [
  "1st & 10",
  "2nd & Long",
  "2nd & Medium",
  "3rd & Short",
  "3rd & Medium",
  "Red Zone",
  "2-Minute",
];

const COVER_PRESETS = ["Cover 0", "Man", "Cover 2", "Cover 3", "Cover 4", "Match", "Blitz", "Light Box"];

function uniq(arr) { return Array.from(new Set(arr)); }
function loadPlays() {
  try { const raw = localStorage.getItem("playcall.plays"); return raw ? JSON.parse(raw) : SEED; } catch { return SEED; }
}
function savePlays(plays) { localStorage.setItem("playcall.plays", JSON.stringify(plays)); }

export default function PlaycallSheetApp() {
  const [plays, setPlays] = useState([]);
  const [query, setQuery] = useState("");
  const [gameTab, setGameTab] = useState("All"); // "All" | "CFB26" | "Madden"
  const [sitFilters, setSitFilters] = useState([]);
  const [covFilters, setCovFilters] = useState([]);
  const [tagFilters, setTagFilters] = useState([]);
  const [selected, setSelected] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  useEffect(() => { setPlays(loadPlays()); }, []);
  useEffect(() => { savePlays(plays); }, [plays]);

  const allTags = useMemo(() => uniq(plays.flatMap(p => p.tags)).sort(), [plays]);

  const filtered = useMemo(() => {
    return plays.filter(p => {
      if (gameTab !== "All" && p.game !== gameTab) return false;
      if (query) {
        const blob = `${p.name} ${p.formation} ${p.concept} ${(p.tags||[]).join(" ")}`.toLowerCase();
        if (!blob.includes(query.toLowerCase())) return false;
      }
      if (sitFilters.length && !p.situations.some(s => sitFilters.includes(s))) return false;
      if (covFilters.length && !p.coverBeaters.some(c => covFilters.includes(c))) return false;
      if (tagFilters.length && !p.tags.some(t => tagFilters.includes(t))) return false;
      return true;
    });
  }, [plays, query, gameTab, sitFilters, covFilters, tagFilters]);

  function toggle(arr, value) {
    return arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value];
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(plays, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "plays.json"; a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON() {
    try {
      const data = JSON.parse(importText);
      if (!Array.isArray(data)) throw new Error("Expected an array of plays");
      setPlays(data);
      setImportOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      alert("Import failed: " + msg);
    }
  }

  function addQuickPlay() {
    const base = {
      id: `play-${Date.now()}`,
      game: "CFB26",
      name: "New Play",
      formation: "",
      concept: "",
      hash: "Any",
      situations: [],
      coverBeaters: [],
      tags: [],
      setups: [{ label: "Base", steps: ["Describe steps here…"] }],
      routes: { QB: ["Progression notes here…"] },
      notes: "",
    };
    setPlays([base, ...plays]);
  }

  function removePlay(id) {
    if (confirm("Delete this play?")) setPlays(plays.filter(p => p.id !== id));
  }

  return (
    <div style={styles.app}>
      <div style={styles.headerRow}>
        <div>
          <h1 style={{margin: 0}}>Playcall Sheet</h1>
          <div style={styles.subtle}>Tap a situation (e.g., “1st & 10” or “Cover 3”) then pick a play → see setups & routes.</div>
        </div>
        <div style={{display:"flex", gap:8}}>
          <button style={styles.btn} onClick={addQuickPlay}>＋ Quick Add</button>
          <button style={styles.btn} onClick={exportJSON}>⭳ Export</button>
          <button style={styles.btn} onClick={() => setImportOpen(true)}>⭱ Import</button>
        </div>
      </div>

      {/* Filters */}
      <div style={styles.grid}>
        <aside style={styles.sidebar}>
          <div style={styles.card}>
            <div style={styles.cardTitle}>Filters</div>
            <div style={{marginTop:8}}>
              <div style={styles.label}>Search</div>
              <div style={{position:"relative"}}>
                <input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Play, formation, concept…" style={styles.input}/>
              </div>
            </div>

            <div style={{marginTop:12}}>
              <div style={styles.label}>Game</div>
              <div style={{display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6}}>
                {['All','CFB26','Madden'].map(g => (
                  <button key={g} style={gameTab===g?styles.pillOn:styles.pillOff} onClick={()=>setGameTab(g)}>{g}</button>
                ))}
              </div>
            </div>

            <div style={{marginTop:12}}>
              <div style={styles.label}>Situations</div>
              <div style={styles.pillWrap}>
                {SITUATION_PRESETS.map(s => (
                  <button key={s} style={sitFilters.includes(s)?styles.pillOn:styles.pillOff} onClick={()=>setSitFilters(toggle(sitFilters,s))}>{s}</button>
                ))}
              </div>
            </div>

            <div style={{marginTop:12}}>
              <div style={styles.label}>Coverage / Look</div>
              <div style={styles.pillWrap}>
                {COVER_PRESETS.map(c => (
                  <button key={c} style={covFilters.includes(c)?styles.pillOn:styles.pillOff} onClick={()=>setCovFilters(toggle(covFilters,c))}>{c}</button>
                ))}
              </div>
            </div>

            <div style={{marginTop:12}}>
              <div style={styles.label}>Tags</div>
              <div style={styles.pillWrap}>
                {allTags.length===0 && <div style={styles.subtle}>No tags yet — add plays to see tags.</div>}
                {allTags.map(t => (
                  <button key={t} style={tagFilters.includes(t)?styles.pillOn:styles.pillOff} onClick={()=>setTagFilters(toggle(tagFilters,t))}>{t}</button>
                ))}
              </div>
            </div>

            {(sitFilters.length||covFilters.length||tagFilters.length||query) && (
              <div style={{marginTop:12}}>
                <button style={styles.btnGhost} onClick={()=>{setSitFilters([]); setCovFilters([]); setTagFilters([]); setQuery("");}}>Clear all</button>
              </div>
            )}
          </div>
        </aside>

        {/* Results */}
        <section style={styles.results}>
          <div style={styles.cardsGrid}>
            {filtered.map(p => (
              <div key={p.id} style={styles.card} onClick={()=>setSelected(p)}>
                <div style={styles.cardHeader}>
                  <div style={{fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap"}}>{p.name}</div>
                  <span style={styles.badge}>{p.game}</span>
                </div>
                <div style={styles.meta}>{p.formation} • {p.concept}{p.hash?` • Hash: ${p.hash}`:""}</div>
                <div style={styles.badgeRow}>{p.situations.slice(0,3).map(s => <span key={s} style={styles.tag}>{s}</span>)}</div>
                <div style={styles.badgeRow}>{p.coverBeaters.slice(0,3).map(c => <span key={c} style={styles.badge}>{c}</span>)}</div>
                <div style={styles.badgeRow}>{p.tags.slice(0,4).map(t => <span key={t} style={styles.tag}>#{t}</span>)}</div>
                {p.notes && <div style={styles.subtle}>{p.notes}</div>}
                <div style={styles.subtle}>Click for setups & routes</div>
              </div>
            ))}
          </div>
          {filtered.length===0 && (
            <div style={{textAlign:"center", color:"#666", padding:"48px 0"}}>No plays match. Adjust filters or add some!</div>
          )}
        </section>
      </div>

      {/* Import Modal */}
      {importOpen && (
        <Modal title="Import Plays JSON" onClose={()=>setImportOpen(false)}>
          <textarea
            value={importText}
            onChange={e=>setImportText(e.target.value)}
            placeholder="Paste JSON array of plays here…"
            style={{width:"100%", minHeight:200, padding:8, borderRadius:12, border:"1px solid #ddd"}}
          />
          <div style={{display:"flex", justifyContent:"flex-end", gap:8, marginTop:8}}>
            <button style={styles.btnGhost} onClick={()=>setImportOpen(false)}>Cancel</button>
            <button style={styles.btn} onClick={importJSON}>Import</button>
          </div>
        </Modal>
      )}

      {/* Details Modal */}
      {selected && (
        <Modal title={`${selected.name} — ${selected.game}`} onClose={()=>setSelected(null)}>
          <div style={styles.subtle}>{selected.formation} • {selected.concept}{selected.hash?` • Hash: ${selected.hash}`:""}</div>
          <div style={{display:"grid", gap:12, gridTemplateColumns:"1fr 1fr", marginTop:12}}>
            <div style={styles.cardSoft}>
              <div style={styles.cardTitle}>Setups</div>
              <div>
                {selected.setups.map((s,i)=> (
                  <div key={i} style={{marginBottom:8}}>
                    <div style={{fontSize:12, fontWeight:600, marginBottom:4}}>{s.label || `Setup ${i+1}`}</div>
                    <ol style={{margin:0, paddingLeft:18}}>
                      {s.steps.map((st,j)=>(<li key={j} style={{marginBottom:4}}>{st}</li>))}
                    </ol>
                  </div>
                ))}
              </div>
            </div>
            <div style={styles.cardSoft}>
              <div style={styles.cardTitle}>Routes / Reads</div>
              <div>
                {Object.entries(selected.routes).map(([pos, lines])=> (
                  <div key={pos} style={{marginBottom:8}}>
                    <div style={{fontSize:12, fontWeight:600, marginBottom:4}}>{pos}</div>
                    <ul style={{margin:0, paddingLeft:18}}>
                      {(lines||[]).map((ln,i)=>(<li key={i} style={{marginBottom:4}}>{ln}</li>))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            <div style={{gridColumn:"1 / -1", display:"flex", flexWrap:"wrap", gap:6}}>
              {selected.situations.map(s => <span key={s} style={styles.tag}>{s}</span>)}
              {selected.coverBeaters.map(c => <span key={c} style={styles.badge}>{c}</span>)}
              {selected.tags.map(t => <span key={t} style={styles.tag}>#{t}</span>)}
            </div>
            {selected.notes && (
              <div style={{gridColumn:"1 / -1", ...styles.cardSoft}}>
                <strong>Notes: </strong>{selected.notes}
              </div>
            )}
            <div style={{gridColumn:"1 / -1", display:"flex", justifyContent:"space-between"}}>
              <button style={styles.btnDanger} onClick={()=>{removePlay(selected.id); setSelected(null);}}>Delete Play</button>
              <button style={styles.btn} onClick={()=>setSelected(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------
// Tiny UI primitives (inline styles)
// ---------------------------------------------
const styles = {
  app: { minHeight:"100vh", background:"#fafafa", color:"#111", padding:16, maxWidth:1200, margin:"0 auto" },
  headerRow: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 },
  subtle: { color:"#666", fontSize:12, marginTop:4 },
  grid: { display:"grid", gridTemplateColumns:"280px 1fr", gap:16 },
  sidebar: {},
  results: {},
  card: { background:"#fff", border:"1px solid #e5e5e5", borderRadius:16, padding:12, boxShadow:"0 1px 2px rgba(0,0,0,0.03)", cursor:"pointer" },
  cardSoft: { background:"#fff", border:"1px solid #eee", borderRadius:16, padding:12 },
  cardHeader: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6 },
  cardTitle: { fontWeight:600, fontSize:14 },
  meta: { fontSize:12, color:"#555", marginBottom:6 },
  badge: { background:"#eef2ff", color:"#3730a3", padding:"2px 8px", borderRadius:999, fontSize:12, border:"1px solid #c7d2fe" },
  tag: { background:"#f1f5f9", color:"#0f172a", padding:"2px 8px", borderRadius:999, fontSize:12, border:"1px solid #e2e8f0" },
  badgeRow: { display:"flex", gap:6, flexWrap:"wrap", margin:"4px 0" },
  cardsGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px, 1fr))", gap:12 },
  pillWrap: { display:"flex", flexWrap:"wrap", gap:6 },
  pillOn: { padding:"6px 10px", borderRadius:999, border:"1px solid #111", background:"#111", color:"#fff", cursor:"pointer" },
  pillOff: { padding:"6px 10px", borderRadius:999, border:"1px solid #ddd", background:"#fff", color:"#111", cursor:"pointer" },
  btn: { padding:"8px 12px", borderRadius:12, border:"1px solid #111", background:"#111", color:"#fff", cursor:"pointer" },
  btnGhost: { padding:"8px 12px", borderRadius:12, border:"1px solid #ddd", background:"#fff", color:"#111", cursor:"pointer" },
  btnDanger: { padding:"8px 12px", borderRadius:12, border:"1px solid #dc2626", background:"#ef4444", color:"#fff", cursor:"pointer" },
  input: { width:"100%", padding:"8px 10px", borderRadius:12, border:"1px solid #ddd" },
};

function Modal({ title, children, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.35)", display:"grid", placeItems:"center", padding:16}}>
      <div style={{background:"#fff", borderRadius:16, border:"1px solid #e5e5e5", maxWidth:800, width:"100%", padding:16}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8}}>
          <div style={{fontWeight:700}}>{title}</div>
          <button onClick={onClose} style={styles.btnGhost}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}
