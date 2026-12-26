import html as html_lib
import json
import re
import time

import requests
import streamlit as st

API_URL = "http://localhost:8001/process-pdf/"

st.set_page_config(
    page_title="OptimaZira AI Analyzer",
    page_icon="🧠",
    layout="wide",
)

# ── CSS ──────────────────────────────────────────────────────────────────────

st.markdown("""
<style>
/* ---- global ---- */
[data-testid="stAppViewContainer"] { background: #0f1117; }
[data-testid="stSidebar"]          { background: #161b22; border-right: 1px solid #30363d; }

/* ---- metric chips ---- */
.metric-row { display:flex; gap:12px; margin-bottom:24px; flex-wrap:wrap; }
.chip {
    padding: 8px 20px; border-radius: 20px; font-size: 14px;
    font-weight: 600; display:inline-flex; align-items:center; gap:6px;
}
.chip-epic    { background:#1e3a5f; color:#60a5fa; border:1px solid #2563eb; }
.chip-feature { background:#14332a; color:#34d399; border:1px solid #059669; }
.chip-story   { background:#2d1b4e; color:#c084fc; border:1px solid #7c3aed; }
.chip-tc      { background:#3b1f0a; color:#fb923c; border:1px solid #c2410c; }

/* ---- EPIC card ---- */
.epic-card {
    border-left: 4px solid #3b82f6;
    background: #161b22;
    border-radius: 8px;
    padding: 16px 20px 8px 20px;
    margin: 16px 0 8px 0;
}
.epic-title {
    font-size: 18px; font-weight: 700; color: #60a5fa;
    display:flex; align-items:center; gap:8px; margin-bottom:4px;
}
.epic-id { font-size:11px; background:#1e3a5f; color:#93c5fd; padding:2px 8px; border-radius:10px; }
.epic-desc { font-size:13px; color:#8b949e; margin:4px 0 12px 0; }

/* ---- FEATURE card ---- */
.feature-card {
    border-left: 3px solid #10b981;
    background: #0d1f17;
    border-radius: 6px;
    padding: 12px 16px 6px 16px;
    margin: 8px 0 4px 20px;
}
.feature-title {
    font-size:15px; font-weight:600; color:#34d399;
    display:flex; align-items:center; gap:8px; margin-bottom:4px;
}
.feature-id { font-size:11px; background:#14332a; color:#6ee7b7; padding:2px 8px; border-radius:10px; }
.feature-desc { font-size:13px; color:#8b949e; margin:4px 0 8px 0; }

/* ---- STORY card ---- */
.story-card {
    border-left: 3px solid #8b5cf6;
    background: #160d27;
    border-radius: 6px;
    padding: 12px 16px 8px 16px;
    margin: 6px 0 4px 40px;
}
.story-title {
    font-size:14px; font-weight:600; color:#c084fc;
    display:flex; align-items:center; gap:8px; margin-bottom:6px;
}
.story-id { font-size:11px; background:#2d1b4e; color:#a78bfa; padding:2px 8px; border-radius:10px; }
.priority-high   { background:#3b1212; color:#f87171; padding:2px 10px; border-radius:10px; font-size:11px; font-weight:600; }
.priority-medium { background:#3b2d0a; color:#fbbf24; padding:2px 10px; border-radius:10px; font-size:11px; font-weight:600; }
.priority-low    { background:#0f2d1a; color:#4ade80; padding:2px 10px; border-radius:10px; font-size:11px; font-weight:600; }

.story-user-line { font-size:13px; color:#cbd5e1; margin:2px 0; }
.story-user-line b { color:#e2e8f0; }

/* ---- acceptance criteria ---- */
.ac-list { margin:6px 0 4px 0; padding:0; list-style:none; }
.ac-item { font-size:12px; color:#94a3b8; padding:2px 0; display:flex; gap:6px; }
.ac-item::before { content:"✓"; color:#34d399; font-weight:700; }

/* ---- TEST CASE card ---- */
.tc-section {
    background:#1a1204; border:1px solid #451a03;
    border-radius:6px; padding:10px 14px; margin:6px 0 0 56px;
}
.tc-section-title { font-size:12px; font-weight:700; color:#f97316; margin-bottom:6px; }
.tc-card {
    background:#221508; border-left:2px solid #ea580c;
    border-radius:4px; padding:8px 12px; margin:4px 0;
}
.tc-title { font-size:13px; font-weight:600; color:#fb923c; display:flex; align-items:center; gap:8px; }
.tc-id { font-size:11px; background:#3b1f0a; color:#fdba74; padding:1px 6px; border-radius:8px; }
.tc-steps { margin:4px 0 0 0; padding:0; list-style:none; }
.tc-step { font-size:12px; color:#94a3b8; padding:1px 0; display:flex; gap:8px; }
.tc-step-num { color:#f97316; font-weight:600; min-width:20px; }
.tc-expected { font-size:12px; color:#86efac; margin-top:4px; }
.tc-expected b { color:#4ade80; }

/* ---- sprint ---- */
.sprint-card {
    border:1px solid #1e3a5f; background:#0a1628;
    border-radius:8px; padding:14px 18px; margin:8px 0;
}
.sprint-title { font-size:15px; font-weight:700; color:#60a5fa; margin-bottom:8px; }
.sprint-row { display:flex; flex-wrap:wrap; gap:6px; margin:4px 0; }
.sprint-tag { font-size:11px; background:#1e293b; color:#94a3b8; padding:3px 10px; border-radius:8px; }

/* ---- dividers ---- */
.section-header {
    font-size:16px; font-weight:700; color:#e2e8f0;
    border-bottom:1px solid #21262d; padding-bottom:6px; margin:24px 0 12px 0;
}

/* ---- progress card ---- */
.progress-wrap {
    background:#161b22; border:1px solid #30363d; border-radius:12px;
    padding:40px 32px; max-width:560px; margin:60px auto; text-align:center;
}
.progress-heading {
    font-size:20px; font-weight:700; color:#e2e8f0; margin-bottom:6px;
}
.progress-sub {
    font-size:13px; color:#8b949e; margin-bottom:28px;
}
.progress-step {
    display:flex; align-items:center; gap:14px;
    background:#0d1117; border:1px solid #21262d; border-radius:8px;
    padding:12px 18px; margin:8px 0; text-align:left;
}
.progress-step.active {
    border-color:#3b82f6; background:#0a1628;
}
.progress-step.done {
    border-color:#059669; background:#0a1f16;
}
.step-icon   { font-size:20px; min-width:28px; text-align:center; }
.step-label  { font-size:14px; color:#94a3b8; }
.step-label.active { color:#60a5fa; font-weight:600; }
.step-label.done   { color:#34d399; }
.step-check  { margin-left:auto; color:#34d399; font-size:16px; font-weight:700; }
.dots::after {
    content: '';
    animation: ellipsis 1.4s infinite;
}
@keyframes ellipsis {
    0%   { content: '.';   }
    33%  { content: '..';  }
    66%  { content: '...'; }
    100% { content: '';    }
}
</style>
""", unsafe_allow_html=True)


# ── helpers ───────────────────────────────────────────────────────────────────

def try_parse_json(raw):
    if isinstance(raw, (dict, list)):
        return raw
    if not isinstance(raw, str):
        return None
    cleaned = re.sub(r"```(?:json)?", "", raw).strip().rstrip("`").strip()
    start = next((i for i, c in enumerate(cleaned) if c in "{["), None)
    if start is None:
        return None
    try:
        return json.loads(cleaned[start:])
    except json.JSONDecodeError:
        pass
    # Try trimming to last valid bracket
    for end in range(len(cleaned), start, -1):
        try:
            return json.loads(cleaned[start:end])
        except json.JSONDecodeError:
            continue
    return None


def priority_badge(p):
    p = (p or "").capitalize()
    cls = {"High": "priority-high", "Medium": "priority-medium", "Low": "priority-low"}.get(p, "priority-low")
    return f'<span class="{cls}">{p}</span>'


def e(text):
    """Escape LLM-generated text before inserting into HTML."""
    return html_lib.escape(str(text)) if text else ""


def render_test_cases_native(story_id, all_cases):
    """Render test cases using native Streamlit components — no HTML strings."""
    matching = [c for c in all_cases if c.get("story_id") == story_id]
    if not matching:
        return
    st.markdown(
        f'<div style="margin-left:56px;margin-top:4px;margin-bottom:8px;'
        f'font-size:12px;font-weight:700;color:#f97316;">🧪 Test Cases ({len(matching)})</div>',
        unsafe_allow_html=True,
    )
    for tc in matching:
        tc_id    = tc.get("id", "TC")
        title    = tc.get("title", "Untitled test case")
        steps    = tc.get("steps", [])
        expected = tc.get("expected_result", "")
        p        = (tc.get("priority") or "").capitalize()
        p_colour = {"High": "🔴", "Medium": "🟡", "Low": "🟢"}.get(p, "⚪")

        label = f"{p_colour} **{tc_id}** — {title}"
        with st.expander(label, expanded=False):
            if steps:
                st.markdown("**Steps**")
                for i, step in enumerate(steps, 1):
                    st.markdown(f"{i}. {step}")
            if expected:
                st.markdown(f"**Expected result:** {expected}")
            tags = tc.get("tags", [])
            if tags:
                st.markdown("**Tags:** " + "  ".join(f"`{t}`" for t in tags))


def render_hierarchy(epics, all_cases):
    for epic in epics:
        epic_id    = e(epic.get("id", ""))
        epic_title = e(epic.get("title", "Unnamed Epic"))
        epic_desc  = e(epic.get("description", ""))
        features   = epic.get("features", [])

        # ── Epic header ──
        st.markdown(f"""
        <div class="epic-card">
            <div class="epic-title">
                <span>🏔️</span>
                <span class="epic-id">{epic_id}</span>
                {epic_title}
            </div>
            <div class="epic-desc">{epic_desc}</div>
        </div>""", unsafe_allow_html=True)

        for feat in features:
            feat_id    = e(feat.get("id", ""))
            feat_title = e(feat.get("title", "Unnamed Feature"))
            feat_desc  = e(feat.get("description", ""))
            stories    = feat.get("stories", [])

            # ── Feature header ──
            st.markdown(f"""
            <div class="feature-card">
                <div class="feature-title">
                    <span>🔧</span>
                    <span class="feature-id">{feat_id}</span>
                    {feat_title}
                </div>
                <div class="feature-desc">{feat_desc}</div>
            </div>""", unsafe_allow_html=True)

            for story in stories:
                s_id    = e(story.get("id", ""))
                s_title = e(story.get("title", "Unnamed Story"))
                as_a    = e(story.get("as_a", ""))
                i_want  = e(story.get("i_want", ""))
                so_that = e(story.get("so_that", ""))
                acs     = story.get("acceptance_criteria", [])
                prio    = story.get("priority", "")

                user_lines = ""
                if as_a:
                    user_lines += f'<div class="story-user-line">As a <b>{as_a}</b></div>'
                if i_want:
                    user_lines += f'<div class="story-user-line">I want to <b>{i_want}</b></div>'
                if so_that:
                    user_lines += f'<div class="story-user-line">So that <b>{so_that}</b></div>'

                ac_items = "".join(f'<li class="ac-item">{e(ac)}</li>' for ac in acs)
                ac_html  = f'<ul class="ac-list">{ac_items}</ul>' if acs else ""

                # ── Story card (HTML only, no nested tc HTML) ──
                st.markdown(f"""
                <div class="story-card">
                    <div class="story-title">
                        <span>📖</span>
                        <span class="story-id">{s_id}</span>
                        {s_title}
                        {priority_badge(prio)}
                    </div>
                    {user_lines}
                    {ac_html}
                </div>""", unsafe_allow_html=True)

                # ── Test cases — native Streamlit, no HTML strings ──
                render_test_cases_native(story.get("id", ""), all_cases)


def render_sprint_plan(raw):
    parsed = try_parse_json(raw)
    if not parsed:
        st.markdown(raw if isinstance(raw, str) else str(raw))
        return

    sprints = parsed if isinstance(parsed, list) else parsed.get("sprints", [parsed])
    for sprint in sprints:
        if not isinstance(sprint, dict):
            st.write(sprint)
            continue
        name = e(sprint.get("sprint") or sprint.get("name") or sprint.get("sprint_number") or "Sprint")
        html = f'<div class="sprint-card"><div class="sprint-title">🏃 {name}</div>'
        for k, v in sprint.items():
            if k in ("sprint", "name", "sprint_number"):
                continue
            label = e(k.replace("_", " ").title())
            if isinstance(v, list):
                tags = "".join(f'<span class="sprint-tag">{e(item)}</span>' for item in v)
                html += f'<div style="margin:4px 0"><span style="color:#8b949e;font-size:12px">{label}: </span><div class="sprint-row">{tags}</div></div>'
            else:
                html += f'<div style="font-size:13px;color:#94a3b8;margin:2px 0"><b style="color:#cbd5e1">{label}:</b> {e(v)}</div>'
        html += "</div>"
        st.markdown(html, unsafe_allow_html=True)


# ── sidebar ───────────────────────────────────────────────────────────────────

with st.sidebar:
    st.markdown("## 🧠 OptimaZira AI")
    st.markdown("---")
    uploaded = st.file_uploader("Upload a BRD / Requirements PDF", type=["pdf"])
    run_btn  = st.button("🚀  Analyze Document", disabled=uploaded is None, use_container_width=True)
    st.markdown("---")
    st.markdown("""
**Pipeline steps**
1. 📄 Parse PDF
2. ✂️ Chunk text
3. 🧩 Extract hierarchy
4. 🏃 Sprint planning
5. ✅ Generate test cases
6. 📊 Test strategy
7. 🤖 Automation candidates
""")
    if "result" in st.session_state:
        r = st.session_state["result"]
        reqs = try_parse_json(r.get("requirements", {}).get("raw", "")) or {}
        epics    = reqs.get("epics", [])
        features = [f for e in epics for f in e.get("features", [])]
        stories  = [s for f in features for s in f.get("stories", [])]
        tcs_raw  = try_parse_json(r.get("test_cases", "")) or {}
        tcs      = tcs_raw.get("cases", [])

        st.markdown("---")
        st.markdown("**Summary**")
        st.markdown(f"""
<div class="metric-row">
  <span class="chip chip-epic">🏔️ {len(epics)} Epics</span>
  <span class="chip chip-feature">🔧 {len(features)} Features</span>
  <span class="chip chip-story">📖 {len(stories)} Stories</span>
  <span class="chip chip-tc">✅ {len(tcs)} Test Cases</span>
</div>
""", unsafe_allow_html=True)

# ── trigger analysis ──────────────────────────────────────────────────────────

STEPS = [
    ("📄", "Parsing PDF text"),
    ("✂️",  "Chunking document"),
    ("🧩", "Extracting epics & features"),
    ("📖", "Mapping user stories"),
    ("🏃", "Building sprint plan"),
    ("✅", "Generating test cases"),
    ("📊", "Writing test strategy"),
    ("🤖", "Identifying automation candidates"),
    ("🔄", "Finalizing results"),
]

def _build_progress_html(active_idx):
    rows = ""
    for i, (icon, label) in enumerate(STEPS):
        if i < active_idx:
            rows += (
                f'<div class="progress-step done">'
                f'  <span class="step-icon">{icon}</span>'
                f'  <span class="step-label done">{label}</span>'
                f'  <span class="step-check">✓</span>'
                f'</div>'
            )
        elif i == active_idx:
            rows += (
                f'<div class="progress-step active">'
                f'  <span class="step-icon">{icon}</span>'
                f'  <span class="step-label active">{label}<span class="dots"></span></span>'
                f'</div>'
            )
        else:
            rows += (
                f'<div class="progress-step">'
                f'  <span class="step-icon" style="opacity:.35">{icon}</span>'
                f'  <span class="step-label" style="opacity:.4">{label}</span>'
                f'</div>'
            )
    return f"""
    <div class="progress-wrap">
        <div class="progress-heading">🧠 Analyzing your document</div>
        <div class="progress-sub">The AI pipeline is running — this usually takes 1–3 minutes.</div>
        {rows}
    </div>
    """

STEP_KEYWORDS = [
    "Parsing PDF",
    "Chunking",
    "Extracting requirements",
    "Generating sprint",
    "Generating test cases",
    "Generating test strategy",
    "Identifying automation",
    "Done",
]

def _step_index_from_server(step_text: str) -> int:
    step_lower = step_text.lower()
    for i, kw in enumerate(STEP_KEYWORDS):
        if kw.lower() in step_lower:
            return i
    return 0


if run_btn and uploaded:
    placeholder = st.empty()

    # ── Submit job ──
    try:
        submit = requests.post(
            API_URL,
            files={"file": (uploaded.name, uploaded.getvalue(), "application/pdf")},
            timeout=30,
        )
        submit.raise_for_status()
        job_id = submit.json()["job_id"]
    except requests.exceptions.ConnectionError:
        st.error(
            "Cannot reach the AI agent at `localhost:8001`. Start it with:\n"
            "```\ncd backend/ai_agent\nuvicorn main:app --port 8001 --reload\n```"
        )
        st.stop()
    except Exception as exc:
        st.error(f"Failed to submit job: {exc}")
        st.stop()

    # ── Poll until done ──
    poll_url = f"http://localhost:8001/job/{job_id}"
    while True:
        time.sleep(2)
        try:
            poll = requests.get(poll_url, timeout=10)
            poll.raise_for_status()
            data = poll.json()
        except Exception as exc:
            placeholder.empty()
            st.error(f"Lost contact with the AI agent while polling: {exc}")
            st.stop()

        status    = data.get("status", "running")
        step_text = data.get("step", "")
        step_idx  = _step_index_from_server(step_text)

        if status == "error":
            placeholder.empty()
            st.error(f"Pipeline failed: {data.get('error', 'Unknown error')}")
            st.stop()

        if status == "done":
            placeholder.markdown(_build_progress_html(len(STEPS)), unsafe_allow_html=True)
            time.sleep(0.6)
            placeholder.empty()
            st.session_state["result"] = data["result"]
            st.rerun()

        placeholder.markdown(_build_progress_html(step_idx), unsafe_allow_html=True)

# ── main display ──────────────────────────────────────────────────────────────

if "result" not in st.session_state:
    st.markdown("""
    <div style="text-align:center; padding:80px 20px; color:#8b949e;">
        <div style="font-size:64px; margin-bottom:16px;">🧠</div>
        <div style="font-size:22px; font-weight:600; color:#e2e8f0; margin-bottom:8px;">
            OptimaZira AI Document Analyzer
        </div>
        <div style="font-size:15px;">
            Upload a requirements PDF in the sidebar and click <b style="color:#60a5fa">Analyze Document</b>
        </div>
    </div>
    """, unsafe_allow_html=True)
    st.stop()

result = st.session_state["result"]
if not isinstance(result, dict):
    del st.session_state["result"]
    st.rerun()

reqs_raw   = (result.get("requirements") or {}).get("raw", "") if isinstance(result.get("requirements"), dict) else str(result.get("requirements", ""))
reqs       = try_parse_json(reqs_raw) or {}
epics      = reqs.get("epics", []) if isinstance(reqs, dict) else []
tcs_raw    = try_parse_json(result.get("test_cases", "")) or {}
all_cases  = tcs_raw.get("cases", []) if isinstance(tcs_raw, dict) else []
candidates = result.get("automation_candidates") or []
candidates = candidates if isinstance(candidates, list) else []

tab1, tab2, tab3, tab4, tab5 = st.tabs([
    "📋 Requirements",
    "✅ Test Cases",
    "📄 Test Strategy",
    "🏃 Sprint Plan",
    "🤖 Automation",
])

# ── TAB 1 : REQUIREMENTS ─────────────────────────────────────────────────────
with tab1:
    if epics:
        render_hierarchy(epics, all_cases)
    else:
        st.warning("Could not parse a structured hierarchy from the LLM response.")
        st.text(reqs_raw)

# ── TAB 2 : TEST CASES ───────────────────────────────────────────────────────
with tab2:
    if not all_cases:
        st.info("No test cases were generated, or the LLM response could not be parsed.")
        raw_tc = result.get("test_cases", "")
        if raw_tc:
            st.text(raw_tc if isinstance(raw_tc, str) else str(raw_tc))
    else:
        st.markdown(f"**{len(all_cases)} test case(s) generated**")
        for tc in all_cases:
            tc_id    = tc.get("id", "TC")
            title    = tc.get("title", "Untitled")
            steps    = tc.get("steps", [])
            expected = tc.get("expected_result", "")
            p        = (tc.get("priority") or "").capitalize()
            story_id = tc.get("story_id", "")
            tags     = tc.get("tags", [])
            p_colour = {"High": "🔴", "Medium": "🟡", "Low": "🟢"}.get(p, "⚪")

            with st.expander(f"{p_colour} **{tc_id}** — {title}"):
                if story_id:
                    st.caption(f"Story: {story_id}")
                if steps:
                    st.markdown("**Steps**")
                    for i, step in enumerate(steps, 1):
                        st.markdown(f"{i}. {step}")
                if expected:
                    st.markdown(f"**Expected result:** {expected}")
                if tags:
                    st.markdown("**Tags:** " + "  ".join(f"`{t}`" for t in tags))

# ── TAB 3 : TEST STRATEGY ────────────────────────────────────────────────────
with tab3:
    strategy = result.get("strategy", "")
    if strategy:
        st.markdown(strategy if isinstance(strategy, str) else str(strategy))
    else:
        st.info("No test strategy was generated.")

# ── TAB 4 : SPRINT PLAN ──────────────────────────────────────────────────────
with tab4:
    render_sprint_plan(result.get("sprint_plan", ""))

# ── TAB 5 : AUTOMATION ───────────────────────────────────────────────────────
with tab5:
    if not candidates:
        st.info("No automation candidates identified.")
    else:
        st.markdown(f"**{len(candidates)} automation candidate(s)**")
        for c in candidates:
            label = c.get("title") or c.get("name") or "Candidate"
            with st.expander(f"🤖 {label}"):
                for k, v in c.items():
                    st.markdown(f"**{k.replace('_',' ').title()}:** {v}")
