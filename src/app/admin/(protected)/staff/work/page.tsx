"use client";

import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";

type S = { id: string; name: string; isActive: boolean; commissionType: "PERCENT" | "FIXED"; commissionValue: number };
type Svc = { id: string; name: string; price: number };
type W = { id: string; staffId: string; staffName: string; serviceName: string; amount: number; commission: number; method: string | null; workDate: string };

const PINK = "#c2185b";
const fmt = (n: number) => n.toLocaleString("ar-EG", { maximumFractionDigits: 2 }) + " ج";
const inp: CSSProperties = { width: "100%", height: 46, border: "1px solid #f3c4d5", borderRadius: 12, padding: "0 12px", fontSize: 15, background: "#fff", boxSizing: "border-box", fontFamily: "inherit" };
const btn: CSSProperties = { height: 48, border: 0, borderRadius: 14, background: PINK, color: "#fff", fontWeight: 800, fontSize: 16, padding: "0 18px", fontFamily: "inherit", width: "100%" };
const lbl: CSSProperties = { fontSize: 13, fontWeight: 700, color: "#7a5a68", margin: "12px 0 4px", display: "block" };
const card: CSSProperties = { background: "#fff", border: "1px solid #f3c4d5", borderRadius: 16, padding: 14, marginBottom: 10 };

export default function StaffWorkPage() {
  const [staff, setStaff] = useState<S[]>([]);
  const [svcs, setSvcs] = useState<Svc[]>([]);
  const [works, setWorks] = useState<W[]>([]);
  const [staffId, setStaffId] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "vodafone_cash">("cash");
  const [income, setIncome] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [editId, setEditId] = useState("");

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 3000); };

  const loadWorks = useCallback(async () => {
    const r = await fetch("/api/admin/staff/work");
    if (r.ok) setWorks(await r.json());
  }, []);

  useEffect(() => {
    fetch("/api/admin/staff").then((r) => r.json()).then((l: S[]) => Array.isArray(l) && setStaff(l.filter((x) => x.isActive)));
    fetch("/api/admin/invoices/lookups").then((r) => r.json()).then((j) => setSvcs(j.services ?? [])).catch(() => {});
    loadWorks();
  }, [loadWorks]);

  const st = staff.find((x) => x.id === staffId);
  const a = Number(amount);
  const preview = st && a > 0 ? (st.commissionType === "PERCENT" ? (a * st.commissionValue) / 100 : st.commissionValue) : 0;

  const pickService = (id: string) => {
    const s = svcs.find((x) => x.id === id);
    if (s) { setName(s.name); if (s.price) setAmount(String(s.price)); }
  };

  const save = async () => {
    if (busy) return;
    if (!staffId) return flash("اختاري الموظفة");
    if (!name.trim()) return flash("اكتبي الخدمة");
    if (!(a > 0)) return flash("اكتبي المبلغ");
    setBusy(true);
    const r = await fetch(editId ? `/api/admin/staff/work/${editId}` : "/api/admin/staff/work", {
      method: editId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId, serviceName: name.trim(), amount: a, method, recordIncome: income }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return flash(j.error || "تعذر الحفظ");
    flash(`تم التسجيل - العمولة ${fmt(j.commission)}`);
    setName(""); setAmount(""); setEditId("");
    loadWorks();
  };

  const startEdit = (w: W) => {
    setEditId(w.id); setStaffId(w.staffId); setName(w.serviceName); setAmount(String(w.amount));
    setMethod(w.method === "vodafone_cash" ? "vodafone_cash" : "cash");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cancelWork = async (w: W) => {
    if (!confirm(`إلغاء ${w.serviceName} (${w.staffName})؟ هيتشال الإيراد والعمولة.`)) return;
    const r = await fetch(`/api/admin/staff/work/${w.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return flash(j.error || "تعذر الإلغاء");
    flash("تم الإلغاء");
    loadWorks();
  };

  return (
    <div dir="rtl" style={{ padding: 16, maxWidth: 560, margin: "0 auto", fontFamily: "inherit" }}>
      <a href="/admin/staff" style={{ color: PINK, fontWeight: 700, textDecoration: "none" }}>← الموظفات</a>
      <h1 style={{ fontSize: 22, color: PINK, margin: "8px 0 12px" }}>تسجيل شغل</h1>
      {msg && <div style={{ background: "#fde4ee", color: PINK, padding: 10, borderRadius: 12, marginBottom: 10, fontWeight: 700 }}>{msg}</div>}

      <div style={card}>
        <label style={lbl}>الموظفة</label>
        <select style={inp} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
          <option value="">اختاري</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>

        <label style={lbl}>الخدمة</label>
        <select style={inp} defaultValue="" onChange={(e) => pickService(e.target.value)}>
          <option value="">اختاري من القائمة (أو اكتبي تحت)</option>
          {svcs.map((s) => <option key={s.id} value={s.id}>{s.name}{s.price ? ` - ${s.price}` : ""}</option>)}
        </select>
        <input style={{ ...inp, marginTop: 8 }} placeholder="اسم الخدمة" value={name} onChange={(e) => setName(e.target.value)} />

        <label style={lbl}>المبلغ المدفوع</label>
        <input style={inp} inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />

        <label style={lbl}>طريقة الدفع</label>
        <div style={{ display: "flex", gap: 8 }}>
          {(["cash", "vodafone_cash"] as const).map((m) => (
            <button key={m} onClick={() => setMethod(m)} style={{ ...inp, cursor: "pointer", fontWeight: 800, background: method === m ? PINK : "#fff", color: method === m ? "#fff" : PINK }}>
              {m === "cash" ? "كاش" : "فودافون كاش"}
            </button>
          ))}
        </div>

        <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "14px 0", fontWeight: 700, color: "#7a5a68" }}>
          <input type="checkbox" checked={income} onChange={(e) => setIncome(e.target.checked)} />
          سجّليها كإيراد في الخزينة (شيليها لو الإيراد متسجل قبل كده)
        </label>

        {preview > 0 && <div style={{ fontWeight: 800, marginBottom: 10 }}>عمولة {st?.name}: <span style={{ color: PINK }}>{fmt(preview)}</span> · للصالون: {fmt(a - preview)}</div>}
        <button style={btn} disabled={busy} onClick={save}>{busy ? "..." : editId ? "حفظ التعديل" : "حفظ"}</button>
        {editId && <button style={{ ...btn, background: "#fff", color: PINK, border: "1px solid " + PINK, marginTop: 8 }} onClick={() => { setEditId(""); setName(""); setAmount(""); }}>إلغاء التعديل</button>}
      </div>

      <h2 style={{ fontSize: 17, margin: "18px 0 8px" }}>آخر 30 يوم</h2>
      {works.length === 0 && <div style={{ color: "#8a6a78" }}>مفيش شغل متسجل.</div>}
      {works.map((w) => (
        <div key={w.id} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800 }}>
            <span>{w.staffName} · {w.serviceName}</span><span>{fmt(w.amount)}</span>
          </div>
          <div style={{ fontSize: 13, color: "#8a6a78", marginTop: 4 }}>
            {new Date(w.workDate).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Cairo" })} · عمولة {fmt(w.commission)}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button onClick={() => startEdit(w)} style={{ flex: 1, height: 38, borderRadius: 10, border: "1px solid " + PINK, background: "#fff", color: PINK, fontWeight: 800, fontFamily: "inherit" }}>تعديل</button>
            <button onClick={() => cancelWork(w)} style={{ flex: 1, height: 38, borderRadius: 10, border: 0, background: "#fde4ee", color: "#b71c1c", fontWeight: 800, fontFamily: "inherit" }}>إلغاء</button>
          </div>
        </div>
      ))}
    </div>
  );
}
