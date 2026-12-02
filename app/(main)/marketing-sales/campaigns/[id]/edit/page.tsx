"use client";

import { useParams } from "next/navigation";
import CampaignForm from "../../_components/CampaignForm";

export default function EditCampaignPage() {
  const params = useParams<{ id: string }>();
  return <CampaignForm campaignId={params.id} />;
}
