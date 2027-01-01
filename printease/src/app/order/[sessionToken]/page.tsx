import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function OrderSessionRedirectPage({
  params,
}: {
  params: Promise<{ sessionToken: string }>;
}) {
  const { sessionToken } = await params;

  const session = await prisma.orderSession.findUnique({
    where: { sessionToken },
    include: { shop: { select: { slug: true } } },
  });

  if (!session || session.expiresAt < new Date()) {
    notFound();
  }

  redirect(`/shop/${session.shop.slug}?session=${encodeURIComponent(session.sessionToken)}`);
}
