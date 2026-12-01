import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import { LearnShell, BackToClasses } from "../../catalog";
import LockedDetail from "../../locked-detail";
import { billingAccess, isAdminMember, isFreeClass, learnMember, ownsClass } from "../../access";
import WorkshopRoom from "./room";
export const dynamic="force-dynamic";
export default async function WorkshopPage({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const {user,member}=await learnMember();if(!user)redirect("/learn/login");const {data:cls}=await admin.from("classes").select("*").eq("slug",slug).maybeSingle();if(!cls)return <LearnShell><h1>Workshop tidak ditemukan</h1></LearnShell>;const [{data:orders},{data:pre},{data:decks}]=await Promise.all([admin.from("orders").select("class_id,product,status").eq("email", user.email ?? ""),admin.from("workshop_pre_sessions").select("*").eq("class_id",cls.id).order("sort_order"),admin.from("workshop_decks").select("*").eq("class_id",cls.id).order("sort_order")]);if(!((billingAccess(member)!=="none"&&ownsClass(member,cls,orders??[]))||(ownsClass(member,cls,orders??[])&&isFreeClass(cls))||await isAdminMember()))return <LearnShell><LockedDetail cls={cls} kind="workshop" /></LearnShell>;return <LearnShell><div className="mb-6"><BackToClasses/></div><p className="font-mono text-xs uppercase tracking-[.25em] text-[#00ff88]">Interactive Workshop Room</p><h1 className="mt-3 text-4xl font-bold">{cls.title}</h1><WorkshopRoom cls={cls} preSessions={pre??[]} decks={decks??[]} memberId={member?.id}/></LearnShell>}
