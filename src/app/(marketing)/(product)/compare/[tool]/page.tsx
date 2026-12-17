import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ComparisonSources, ComparisonTable } from "@/features/compare/components/comparison-table";
import { isOtherToolId, OTHERS, VIALB, type OtherToolId } from "@/features/compare/data";
import { COMPARISON_PAGES } from "@/features/compare/pages";
import {
  Closing,
  Facts,
  PageHero,
  PageSection,
  QuestionsSection,
  Steps,
  Trail,
  TwoSides,
  WIDTH,
} from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { pageMetadata } from "@/lib/page-metadata";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ tool: string }>;
}

async function toolId(params: Props["params"]): Promise<OtherToolId> {
  const { tool } = await params;
  return isOtherToolId(tool) ? tool : notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return pageMetadata(`/compare/${await toolId(params)}`);
}

function Reasons({ items, own = false }: { items: readonly string[]; own?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check
            className={cn("mt-1.5 size-4.5 shrink-0", own ? "text-leaf" : "text-muted-foreground")}
            aria-hidden
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default async function ComparisonToolPage({ params }: Props) {
  const id = await toolId(params);
  const tool = OTHERS.find((other) => other.id === id);
  if (!tool) notFound();
  const { signedIn, siteUrl } = await visitor();
  const page = COMPARISON_PAGES[id];
  return (
    <>
      <PageHero
        trail={
          <Trail
            siteUrl={siteUrl}
            steps={[
              { name: "Compare", path: "/compare" },
              { name: tool.name, path: `/compare/${id}` },
            ]}
          />
        }
        title={`${VIALB.name} or ${tool.name}?`}
        lead={page.lead}
      />
      <section className={cn(WIDTH, "mt-10 sm:mt-14")} aria-label="The short answer">
        <TwoSides
          heading="h2"
          ours={{ title: `Pick ${VIALB.name} if`, children: <Reasons items={page.pickUs} own /> }}
          other={{ title: `Pick ${tool.name} if`, children: <Reasons items={page.pickThem} /> }}
        />
      </section>

      <PageSection
        id="table"
        title="Point by point"
        intro={`${tool.name}'s free plan, and everything in ${VIALB.name}, which has no other plan.`}
      >
        <ComparisonTable tools={[tool]} detailed />
        <ComparisonSources tools={[tool]} className="mt-4" />
      </PageSection>

      <PageSection id="better" title={`What ${tool.name} does better`}>
        <Facts items={page.better} />
      </PageSection>

      <PageSection id="moving" title={`Moving from ${tool.name}`} intro={page.moving.intro}>
        <Steps items={page.moving.steps} across />
        {id === "linktree" ? (
          <Link
            href="/guides/move-from-linktree"
            className="mt-8 inline-flex items-center gap-2 font-medium underline-offset-4 hover:underline"
          >
            The whole move, step by step <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </PageSection>

      <QuestionsSection items={page.questions} />

      <PageSection id="others" title={`${VIALB.name} and the others`}>
        <ul className="flex flex-wrap gap-3">
          {OTHERS.filter((other) => other.id !== id).map((other) => (
            <li key={other.id}>
              <Link
                href={`/compare/${other.id}`}
                className="block rounded-lg border bg-card px-5 py-3 font-medium outline-none hover:border-primary focus-visible:ring-4 focus-visible:ring-ring/25"
              >
                {other.name}
              </Link>
            </li>
          ))}
        </ul>
      </PageSection>
      <Closing
        title="Try it next to yours"
        body={`Make a few links here and keep ${tool.name} until you are sure.`}
        signedIn={signedIn}
      />
    </>
  );
}
