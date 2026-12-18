import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit, requireOwner } from "@/lib/ledger";

export const dynamic = "force-dynamic";
const r2 = (n: number) => Math.round(n * 100) / 100;

type Row = { id: string; staffId: string; staffName: string; serviceName: string; amount: number; commission: number; method: string | null; workDate: Date };

export async function GET() {
  const g = await requireOwner();
  if (!g.ok) return g.res;
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT w."id", w."staffId", s."name" AS "staffName", w."serviceName",
           w."amount"::float8 AS "amount", w."commission"::float8 AS "commission",
           w."method", w."workDate"
    FROM "StaffWork" w JOIN "Staff" s ON s."id" = w."staffId"
    WHERE w."status" = 'ACTIVE' AND w."workDate" >= now() - interval '30 days'
    ORDER BY w."workDate" DESC LIMIT 100`;
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const g = await requireOwner();
  if (!g.ok) return g.res;
  let b: { staffId?: string; serviceName?: string; amount?: number; method?: string; recordIncome?: boolean; note?: string };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const amount = Number(b.amount);
  const name = String(b.serviceName || "").trim().slice(0, 120);
  const method = b.method === "vodafone_cash" ? "vodafone_cash" : "cash";
  if (!b.staffId || !name || !(amount > 0)) return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
  const staff = await prisma.staff.findUnique({ where: { id: b.staffId } });
  if (!staff || !staff.isActive) return NextResponse.json({ error: "الموظفة غير موجودة" }, { status: 404 });

  const cv = Number(staff.commissionValue);
  const commission = r2(staff.commissionType === "PERCENT" ? (amount * cv) / 100 : cv);
  const id = crypto.randomUUID();
  const note = b.note ? String(b.note).slice(0, 200) : null;
  try {
    await prisma.$transaction(async (tx) => {
      let ledgerId: string | null = null;
      if (b.recordIncome !== false) {
        const acc = await tx.financeAccount.findFirst({ where: { code: method } });
        if (!acc) throw new Error("حساب الدفع غير موجود");
        const le = await tx.ledgerEntry.create({
          data: {
            type: "income", category: "خدمات", accountId: acc.id, amount,
            entryDate: new Date(), description: `${name} - ${staff.name}`,
            source: "STAFF_WORK", idempotencyKey: `staffwork:${id}`,
          },
        });
        ledgerId = le.id;
      }
      await tx.$executeRaw`
        INSERT INTO "StaffWork" ("id","staffId","serviceName","amount","commission","method","ledgerEntryId","note")
        VALUES (${id}, ${staff.id}, ${name}, ${amount}, ${commission}, ${method}, ${ledgerId}, ${note})`;
      await audit(tx, {
        actor: g.actor, action: "CREATE", entity: "StaffWork", entityId: id,
        before: null, after: { staffId: staff.id, name, amount, commission, method, ledgerId },
      });
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر الحفظ" }, { status: 500 });
  }
  return NextResponse.json({ id, commission });
}
