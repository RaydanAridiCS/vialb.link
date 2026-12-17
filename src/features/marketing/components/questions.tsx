import { Plus } from "lucide-react";
import type { ReactNode } from "react";

const LINK = "underline underline-offset-4 hover:decoration-2";

export interface Question {
  question: string;
  answer: ReactNode;
}

const QUESTIONS: Question[] = [
  {
    question: "What does it cost?",
    answer:
      "Nothing. There is no paid plan and no trial that ends. The code is open source, so the same thing can also run on your own server.",
  },
  {
    question: "Do my links stop working one day?",
    answer:
      "Links you make with an account stay until you delete them or give them an end date. Links made without an account have an end date, which is shown when you make them. Sign up in the same browser and they are added to your account.",
  },
  {
    question: "Can I change where a link goes after I shared or printed it?",
    answer:
      "Yes, at any time. The short address and its QR code stay the same, so nothing has to be printed again.",
  },
  {
    question: "What is recorded about the people who click?",
    answer:
      "The time, the site they came from, the country and city, and the kind of device. Their IP address is never stored. There are no ad tags unless you add your own, and then visitors are asked first.",
  },
  {
    question: "Can I move here from Linktree?",
    answer:
      "Yes. Create a bio page, choose Import from Linktree and pick the links you want. Pictures and colours are not copied.",
  },
  {
    question: "What is missing?",
    answer: (
      <>
        Your own domain, a shop and payments, and a phone app. What comes next is written down{" "}
        <a
          className={LINK}
          href="https://github.com/RaydanAridiCS/vialb.link/blob/main/ROADMAP.md"
          target="_blank"
          rel="noreferrer"
        >
          in the open
        </a>
        .
      </>
    ),
  },
];

export function Questions({ items = QUESTIONS }: { items?: readonly Question[] }) {
  return (
    <div className="border-t">
      {items.map(({ question, answer }) => (
        <details key={question} className="group border-b">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-5 text-lg font-medium outline-none focus-visible:ring-4 focus-visible:ring-ring/25 [&::-webkit-details-marker]:hidden">
            {question}
            <Plus
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
            />
          </summary>
          <p className="max-w-2xl pb-6 leading-relaxed text-muted-foreground">{answer}</p>
        </details>
      ))}
    </div>
  );
}
