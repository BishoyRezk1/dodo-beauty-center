import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit, requireOwner } from "@/lib/ledger";
import { staffDueCents } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const g = await requireOwner();
  if (!g.ok) return g.res;
  try {
    const out = await prisma.$transaction(async (tx) => {
      const st = await tx.staff.findUnique({ where: { id: params.id } });
      if (!st) throw new Error("الموظفة غير موجودة");

      const bal = await staffDueCents(tx, st.id);
      if (bal && bal.due !== 0) throw new Error("المستحق لازم يبقى صفر قبل الحذف. اصرفي العمولة أو راجعي العمليات");

      const [payouts, items, w] = await Promise.all([
        tx.staffPayout.count({ where: { staffId: st.id } }),
        tx.invoiceItem.count({ where: { staffId: st.id } }),
        tx.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "StaffWork" WHERE "staffId" = ${st.id} AND "status" = 'ACTIVE'`,
      ]);
      const hasHistory = payouts > 0 || items > 0 || (w[0]?.n || 0) > 0;

      if (hasHistory) {
        const notes = (st.notes || "").startsWith("[محذوفة]") ? st.notes : "[محذوفة] " + (st.notes || "");
        await tx.staff.update({ where: { id: st.id }, data: { isActive: false, notes } });
        await audit(tx, { actor: g.actor, action: "UPDATE" as never, entity: "Staff", entityId: st.id, before: { isActive: st.isActive }, after: { archived: true } });
        return { archived: true };
      }

      await tx.booking.updateMany({ where: { staffId: st.id }, data: { staffId: null } });
      await tx.staffService.deleteMany({ where: { staffId: st.id } });
      await tx.$executeRaw`DELETE FROM "StaffWork" WHERE "staffId" = ${st.id}`;
      await tx.staff.delete({ where: { id: st.id } });
      await audit(tx, { actor: g.actor, action: "DELETE" as never, entity: "Staff", entityId: st.id, before: { name: st.name }, after: null });
      return { archived: false };
    });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "تعذر الحذف" }, { status: 400 });
  }
}
