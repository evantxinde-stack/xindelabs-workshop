import { admin } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin-auth";
import { memberInsight, maskEmail } from "@/lib/insights";
import { billingAccess } from "@/lib/membership-access";
import { renewalWindow } from "@/lib/billing";
import MembersClient, { type BillingState, type UnifiedMemberRow } from "./members-client";

export const dynamic = "force-dynamic";

function billingStateOf(member: any): BillingState {
  if (member.billing_status === "revoked") return "revoked";
  if (member.tier === "lifetime") return "lifetime";
  const access = billingAccess(member);
  if (access === "none") return "expired";
  const win = renewalWindow(member.paid_until);
  if (win.state === "grace") return "grace";
  if (win.state === "due") return "due";
  return "active";
}

export default async function MembersPage() {
  await requireAdmin();
  const [
    { data: members },
    { data: classes },
    { data: lessons },
    { data: progress },
    { data: certificates },
    { data: orders },
  ] = await Promise.all([
    admin.from("members").select("*").order("email"),
    admin.from("classes").select("id,slug,title"),
    admin.from("lessons").select("id,class_id"),
    admin.from("lesson_progress").select("email,class_id,lesson_id,completed"),
    admin.from("certificates").select("email,class_id"),
    admin.from("orders").select("email,status,amount,product"),
  ]);

  const rows: UnifiedMemberRow[] = (members ?? []).map((member: any) => {
    const insight = memberInsight({
      member,
      classes: classes ?? [],
      lessons: lessons ?? [],
      progress: progress ?? [],
      certificates: certificates ?? [],
      orders: orders ?? [],
    });
    return {
      email: String(member.email || ""),
      maskedEmail: maskEmail(member.email),
      name: String(member.name || ""),
      tier: String(member.tier ?? "—"),
      paymentOption: String(member.payment_option ?? "—"),
      paidUntil: member.paid_until ?? null,
      graceUntil: member.grace_until ?? null,
      product: String(member.product ?? "—"),
      billingState: billingStateOf(member),
      access: insight.access,
      ownedClassesCount: insight.ownedClasses.length,
      lessonsDone: insight.lessonsDone,
      lessonsTotal: insight.lessonsTotal,
      progressPct: insight.progressPct,
      certificates: insight.certificates,
      paidRevenue: insight.paidRevenue,
    };
  });

  const totalRevenue = rows.reduce((sum, r) => sum + r.paidRevenue, 0);
  const totalCertificates = rows.reduce((sum, r) => sum + r.certificates, 0);

  return (
    <>
      <header className="mb-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#00FF88]">
          // member hub
        </p>
        <h1 className="mt-1 text-2xl font-bold">Members</h1>
        <p className="mt-0.5 text-sm text-white/45">
          Pantau akses kelas, progress belajar, sertifikat, dan status tagihan renewal dalam satu tempat.
        </p>
      </header>
      <MembersClient
        rows={rows}
        totalRevenue={totalRevenue}
        totalCertificates={totalCertificates}
      />
    </>
  );
}
