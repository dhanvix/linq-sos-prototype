import { LinQSosDashboard } from "@/components/LinQSosDashboard";
import { getWhatsAppConfigStatus } from "@/lib/sendWhatsApp";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const configStatus = getWhatsAppConfigStatus();
  return <LinQSosDashboard configStatus={configStatus} />;
}
