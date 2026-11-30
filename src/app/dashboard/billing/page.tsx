import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CreditCard, ShieldCheck, Info } from "lucide-react";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function BillingPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) redirect("/login");

  const [user, payments] = await Promise.all([
    prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { isPremium: true, premiumUntil: true },
    }),
    prisma.payment.findMany({
      where: { userId: decoded.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const razorpayConfigured = !!(
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_WEBHOOK_SECRET
  );

  return (
    <div className="space-y-8 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <CreditCard className="h-7 w-7 text-primary" />
          <span>Billing &amp; Plan Status</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          View your current entitlement status and server-verified payment transactions.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">Active Entitlement</p>
            <p className="text-xl font-bold mt-0.5">
              {user?.isPremium ? "Premium Templates Plan" : "Standard Free Workspace"}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            {user?.isPremium ? "ACTIVE" : "FREE TIER"}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-secondary/40 border border-border flex items-start gap-3 text-xs text-muted-foreground">
          {razorpayConfigured ? <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" /> : <Info className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />}
          <div>
            {razorpayConfigured
              ? "Razorpay server keys and webhook secret are configured. Payments are verified with HMAC SHA-256 before granting access."
              : "Razorpay checkout keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET) are currently unconfigured in .env. No fake payment unlocks are active."}
          </div>
        </div>

        <Link href="/dashboard/settings/integrations" className="inline-block text-xs font-semibold text-primary hover:underline">
          Inspect Integration Configuration →
        </Link>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
        <h2 className="text-base font-bold">Transaction History</h2>
        {payments.length === 0 ? (
          <p className="text-xs text-muted-foreground">No payment transactions recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-4">Order ID</th>
                  <th className="py-2 px-3">Plan</th>
                  <th className="py-2 px-3">Amount</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono">{p.razorpayOrderId || p.id}</td>
                    <td className="py-2.5 px-3">{p.plan}</td>
                    <td className="py-2.5 px-3">
                      {p.amount} {p.currency}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{p.status}</td>
                    <td className="py-2.5 pl-3 text-muted-foreground">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
