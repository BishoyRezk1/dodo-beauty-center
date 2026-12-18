import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { audit, requireOwner } from "@/lib/ledger";
import { staffDueCents } from "@/lib/staff";
import { cairoToday } from "@/lib/finance";

export const dynamic = "force-dynamic";
const r2 = (n: number) => Math.round(n * 100) / 100;
const cairoFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });

type Tx = Prisma.TransactionClient;
type W = { id: string; staffId: string; serviceName: string; amount: number; commission: number; method: string | null; ledgerEntryId: string | null; workDate: Date; status: string };

async function load(tx: Tx, id: string): Promise<W> {
  const rows = await tx.$queryRaw<W[]>`
    SELECT "id","staffId","serviceName","amount"::float8 AS "amount","commission"::float8 AS "commission",
           "method","ledgerEntryId","workDate","status"
    FROM "StaffWork" WHERE "id" = ${id}`;
  const w = rows[0];
  if (!w || w.status !== "ACTIVE") throw new Error("العملية غير موجودة");
  if (cairoFmt.format(w.workDate).slice(0, 7) !== cairoToday().slice(0, 7))
    throw new Error("لا يمكن تعديل عملية من شهر سابق (الشهر مؤرشف)");
  return w;
}

async function checkDue(tx: Tx, staffId: string) {
  const b = await staffDueCents(tx, staffId);
  if (b && b.due < 0) throw new Error("عمولة هذه العملية اتصرفت بالفعل، والمستحق هيبقى بالسالب. راجعي الصرف الأول");
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const g = await requireOwner();
  if (!g.ok) return g.res;
  let b: { staffId?: string; serviceName?: string; amount?: number; method?: string };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const amount = Number(b.amount);
  const name = String(b.serviceName || "").trim().slice(0, 120);
  const method = b.method === "vodafone_cash" ? "vodafone_cash" : "cash";
  if (!b.staffId || !name || !(amount > 0)) return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
  try {
    const out = await prisma.$transaction(async (tx) => {
      const w = await load(tx, params.id);
      const st = await tx.staff.findUnique({ where: { id: b.staffId! } });
      if (!st) throw new Error("الموظفة غير موجودة");
      const cv = Number(st.commissionValue);
      const commission = r2(st.commissionType === "PERCENT" ? (amount * cv) / 100 : cv);
      await tx.$executeRaw`UPDATE "StaffWork" SET "staffId" = ${st.id}, "serviceName" = ${name}, "amount" = ${amount}, "commission" = ${commission}, "method" = ${method} WHERE "id" = ${w.id}`;
      if (w.ledgerEntryId) {
        const acc = await tx.financeAccount.findFirst({ where: { code: method } });
        if (!acc) throw new Error("حساب الدفع غير موجود");
        await tx.ledgerEntry.updateMany({
          where: { id: w.ledgerEntryId, status: "POSTED" },
          data: { amount, accountId: acc.id, description: `${name} - ${st.name}` },
        });
      }
      await checkDue(tx, w.staffId);
      if (st.id !== w.staffId) await checkDue(tx, st.id);
      await audit(tx, {
        actor: g.actor, action: "UPDATE" as never, entity: "StaffWork", entityId: w.id,
        before: { staffId: w.staffId, name: w.serviceName, amount: w.amount, method: w.method },
        after: { staffId: st.id, name, amount, method, commission },
      });
      return { commission };
    });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر التعديل" }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const g = await requireOwner();
  if (!g.ok) return g.res;
  try {
    await prisma.$transaction(async (tx) => {
      const w = await load(tx, params.id);
      await tx.$executeRaw`UPDATE "StaffWork" SET "status" = 'CANCELLED' WHERE "id" = ${w.id}`;
      if (w.ledgerEntryId) {
        await tx.ledgerEntry.updateMany({
          where: { id: w.ledgerEntryId, status: "POSTED" },
          data: { status: "VOID", voidReason: "إلغاء شغل موظفة", voidedAt: new Date() },
        });
      }
      await checkDue(tx, w.staffId);
      await audit(tx, {
        actor: g.actor, action: "DELETE" as never, entity: "StaffWork", entityId: w.id,
        before: { staffId: w.staffId, name: w.serviceName, amount: w.amount, commission: w.commission },
        after: null,
      });
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر الإلغاء" }, { status: 400 });
  }
}
