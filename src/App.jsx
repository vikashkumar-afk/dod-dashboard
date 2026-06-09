import { useEffect, useState } from "react";
import Papa from "papaparse";
import {
    LineChart, Line, XAxis, YAxis, Tooltip,
    CartesianGrid, Legend, ResponsiveContainer
} from "recharts";

function App() {
    const [target, setTarget] = useState("SSC GD Constable");
    const [examData, setExamData] = useState({});
    const [dodData, setDodData] = useState([]);
    const [afterData, setAfterData] = useState([]);
    const [beforeData, setBeforeData] = useState([]);

    const targets = ["SSC GD Constable", "SSC CGL", "SSC CHSL"];

    // ================= EXAM DATA =================
    useEffect(() => {
        Papa.parse(
            "https://docs.google.com/spreadsheets/d/1RDvEtzXNWfObLSU5YQRJv-XDGQHM4rvahF2KkKu7gkE/gviz/tq?tqx=out:csv&sheet=Exam Date",
            {
                download: true,
                header: true,
                complete: (res) => {
                    const map = {};

                    res.data.forEach(row => {
                        if (!row.Exam) return;

                        const ann = (row["Exam Date Announcement"] || "").split("\n");
                        const start = (row["Exam Start Date"] || "").split("\n");
                        const end = (row["Exam End Date"] || "").split("\n");

                        map[row.Exam] = {
                            prev_exam: new Date(start[1]),
                            curr_exam: new Date(start[0]),
                            prev_notif: new Date(ann[1]),
                            curr_notif: new Date(ann[0]),

                            prev_exam_text: `${start[1]} - ${end[1]}`,
                            curr_exam_text: `${start[0]} - ${end[0]}`,

                            prev_notif_text: ann[1],
                            curr_notif_text: ann[0],

                            prev_gap: Math.round((new Date(start[1]) - new Date(ann[1])) / 86400000),
                            curr_gap: Math.round((new Date(start[0]) - new Date(ann[0])) / 86400000),

                            // ✅ RAW VALUES (NO LOGIC)
                            raw_vacancy: row["No. of Vacancy"] || "-",
                            raw_tam: row["TAM"] || "-"
                        };
                    });

                    setExamData(map);
                }
            }
        );
    }, []);

    // ================= DOD DATA =================
    useEffect(() => {
        if (!examData[target]) return;

        Papa.parse(
            "https://docs.google.com/spreadsheets/d/1RDvEtzXNWfObLSU5YQRJv-XDGQHM4rvahF2KkKu7gkE/gviz/tq?tqx=out:csv&sheet=DOD",
            {
                download: true,
                header: true,
                complete: (res) => {
                    const raw = res.data
                        .filter(r => r.ActivityOn && r.TotalAttempt)
                        .map(r => ({
                            date: new Date(r.ActivityOn),
                            value: Number(r.TotalAttempt),
                            target: r.search_target
                        }))
                        .filter(d => d.target === target);

                    const { prev_exam, curr_exam, prev_notif, curr_notif } = examData[target];

                    // ===== DOD LAST 30 =====
                    const today = new Date();
                    setDodData(
                        raw
                            .filter(d => (today - d.date) / 86400000 <= 30)
                            .sort((a, b) => a.date - b.date)
                            .map(d => ({
                                date: d.date.toLocaleDateString("en-GB", {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric"
                                }),
                                value: d.value
                            }))
                    );

                    // ===== AFTER ANNOUNCEMENT =====
                    const prevA = {}, currA = {};
                    raw.forEach(d => {
                        const p = Math.floor((d.date - prev_notif) / 86400000);
                        const c = Math.floor((d.date - curr_notif) / 86400000);
                        if (p >= 0 && p <= 30) prevA[p] = (prevA[p] || 0) + d.value;
                        if (c >= 0 && c <= 30) currA[c] = (currA[c] || 0) + d.value;
                    });

                    setAfterData(
                        Array.from({ length: 31 }, (_, i) => ({
                            day: `D${i}`,
                            prev: prevA[i] || 0,
                            curr: currA[i] || 0
                        }))
                    );

                    // ===== BEFORE EXAM =====
                    const prevB = {}, currB = {};
                    raw.forEach(d => {
                        const p = Math.floor((prev_exam - d.date) / 86400000);
                        const c = Math.floor((curr_exam - d.date) / 86400000);
                        if (p > 0 && p <= 30) prevB[p] = (prevB[p] || 0) + d.value;
                        if (c > 0 && c <= 30) currB[c] = (currB[c] || 0) + d.value;
                    });

                    setBeforeData(
                        Array.from({ length: 30 }, (_, i) => ({
                            day: `D-${i + 1}`,
                            prev: prevB[i + 1] || 0,
                            curr: currB[i + 1] || 0
                        }))
                    );
                }
            }
        );
    }, [target, examData]);

    // ================= INSIGHTS =================
    const totalCurr = beforeData.reduce((s, d) => s + d.curr, 0);
    const totalPrev = beforeData.reduce((s, d) => s + d.prev, 0);

    const ratio = totalPrev ? totalCurr / totalPrev : 0;

    const status =
        ratio > 1.15 ? "HIGH 📈" :
            ratio < 0.85 ? "DECREASE 📉" :
                "AS EXPECTED ⚖️";

    const reasons = [];
    if (examData[target]?.curr_gap < examData[target]?.prev_gap) {
        reasons.push("Shorter preparation window vs previous cycle");
    }
    if (ratio < 0.85) {
        reasons.push("Engagement lower than previous cycle");
    }

    const actions = [
        "Increase Full Tests",
        "Increase Live Tests",
        "Boost Quiz Frequency",
        "Run Promotions / Campaigns"
    ];

    return (
        <div style={{ padding: 20, background: "#f4f6fb", fontFamily: "Arial" }}>
            <h1>📊 DOD Analysis Dashboard</h1>

            <select value={target} onChange={(e) => setTarget(e.target.value)}>
                {targets.map(t => <option key={t}>{t}</option>)}
            </select>

            {/* ===== EXAM INFO ===== */}
            <div style={card}>
                <h2>{target}</h2>
                <p>📅 Current Exam: {examData[target]?.curr_exam_text}</p>
                <p>📅 Previous Exam: {examData[target]?.prev_exam_text}</p>
                <p>📢 Current Announcement: {examData[target]?.curr_notif_text}</p>
                <p>📢 Previous Announcement: {examData[target]?.prev_notif_text}</p>

                <p>📊 TAM:</p>
                <pre style={multiBox}>{examData[target]?.raw_tam}</pre>

                <p>🎯 Vacancy:</p>
                <pre style={multiBox}>{examData[target]?.raw_vacancy}</pre>
            </div>

            {/* ===== GRAPHS ===== */}
            <Graph title="DOD Engagement (Last 30 Days)" data={dodData} x="date" y="value" />
            <DualGraph title="Trend After Exam Date Announcement" data={afterData} />
            <DualGraph title="Trend – 30 Days Before Exam" data={beforeData} />

            {/* ===== INSIGHTS ===== */}
            <div style={card}>
                <h3>📊 Insights</h3>
                <p>Status: <b>{status}</b></p>

                <h4>Reasons:</h4>
                <ul>
                    {reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>

                <h4>Recommended Actions:</h4>
                <ul>
                    {actions.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
            </div>
        </div>
    );
}

// ===== COMPONENTS =====
const Graph = ({ title, data, x, y }) => (
    <div style={card}>
        <h3>{title}</h3>
        <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey={x} />
                <YAxis />
                <Tooltip />
                <Line dataKey={y} stroke="#00C49F" dot />
            </LineChart>
        </ResponsiveContainer>
    </div>
);

const DualGraph = ({ title, data }) => (
    <div style={card}>
        <h3>{title}</h3>
        <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line dataKey="curr" stroke="#ff7300" dot />
                <Line dataKey="prev" stroke="#8884d8" dot />
            </LineChart>
        </ResponsiveContainer>
    </div>
);

// ===== STYLES =====
const card = {
    background: "white",
    padding: 20,
    marginTop: 20,
    borderRadius: 12,
    boxShadow: "0 4px 12px rgba(0,0,0,0.08)"
};

const multiBox = {
    background: "#f9fafc",
    padding: 10,
    borderRadius: 8,
    whiteSpace: "pre-wrap",
    border: "1px solid #ddd"
};

export default App;