import type { OtherToolId } from "./data";

/**
 * The words on each comparison page. Facts about the other tool come from the pages named in `data.ts`, read on the day
 * given there; what they do better is said as plainly as what they leave out.
 */
export interface ComparisonPage {
  /** One sentence for the overview: who should pick which. */
  verdict: string;
  lead: string;
  pickUs: readonly string[];
  pickThem: readonly string[];
  better: readonly { title: string; body: string }[];
  moving: { intro: string; steps: readonly { title: string; body: string }[] };
  questions: readonly { question: string; answer: string }[];
}

const importSteps = (first: { title: string; body: string }) =>
  [
    first,
    {
      title: "Import the file",
      body: "In your dashboard open Links and choose Import CSV. It takes up to 1,000 links at a time, finds the columns by itself and shows every row before anything is created.",
    },
    {
      title: "Swap the addresses that matter",
      body: "Start with your profiles, your website and your email signature. What is already printed keeps pointing at the old service.",
    },
  ] as const;

const SAME_NAMES = {
  question: "Can my links keep their names?",
  answer:
    "The part after the slash can stay the same, as long as nobody has it here yet. The part before it changes to this site's address.",
} as const;

export const COMPARISON_PAGES: Record<OtherToolId, ComparisonPage> = {
  linktree: {
    verdict: "Linktree sells and schedules for you. Vialb gives away the page, the looks and the reports.",
    lead: "Both give you one page for all your links. Linktree also sells and posts for you. Vialb adds short links and QR codes, and keeps nothing behind a plan.",
    pickUs: [
      "You want your own colours and no logo under your page, without paying.",
      "You want to look back further than 28 days.",
      "You also need short links and QR codes, with one report for all of it.",
      "You may want to run it on your own server one day.",
    ],
    pickThem: [
      "You sell downloads, courses or sponsored links on the page itself.",
      "One tool should also schedule your posts and answer Instagram messages.",
      "You want to manage your page in a phone app.",
    ],
    better: [
      {
        title: "Selling",
        body: "Digital products, courses and sponsored links are built in, with no seller fee from Pro, $17 a month. Here you can only link to your shop.",
      },
      {
        title: "Social media work",
        body: "Premium, $35 a month, schedules posts and sends automatic replies on Instagram. Vialb does neither.",
      },
      {
        title: "Newsletter tools",
        body: "Pro passes sign-ups on to mailing list services. Here you download the list as a file.",
      },
      {
        title: "A company behind it",
        body: "There is a phone app and a plan for agencies and enterprises. Vialb is a small open source project.",
      },
    ],
    moving: {
      intro:
        "Your links come over by themselves. Pictures and colours do not, so you pick a look here instead.",
      steps: [
        {
          title: "Create your page",
          body: "Pick your name and one of twelve looks. Nobody sees the page until you publish it.",
        },
        {
          title: "Import from Linktree",
          body: "In the editor choose Import from Linktree and type your name there. Keep the links you want and leave the rest.",
        },
        {
          title: "Change the link in your profiles",
          body: "Publish, then paste the new address into Instagram, TikTok and everywhere else. The steps for each app are in the editor.",
        },
      ],
    },
    questions: [
      {
        question: "Does my old Linktree address lead to the new page?",
        answer:
          "Not by itself, because that address belongs to Linktree. Leave your old page online for a few weeks with a single link to the new one.",
      },
      {
        question: "What about the people who signed up on my Linktree?",
        answer:
          "Linktree lists a download of your subscribers from Pro. Vialb has no import for addresses, so take that file straight to your newsletter tool.",
      },
      {
        question: "Why is this free when Linktree costs money?",
        answer:
          "Vialb is an open source project without staff to pay. That is also the catch: there is no support team, only the people who work on the code.",
      },
    ],
  },
  bitly: {
    verdict: "Bitly is built for companies. Its free plan stops at five links a month; Vialb's does not.",
    lead: "Bitly is the name everybody knows, and a strong choice for a company with a budget. On the free plan you get five links a month, with ads.",
    pickUs: [
      "You make more than five links or two QR codes a month.",
      "You want to change where a link goes without paying.",
      "You want to see your clicks from last month too.",
      "You do not want ads around your links.",
    ],
    pickThem: [
      "Your links have to be on your own domain today.",
      "You work in Shopify, Canva or HubSpot and want it built in.",
      "Your company needs single sign-on and priority support.",
    ],
    better: [
      {
        title: "Your own domain",
        body: "Included from Core, $10 a month paid by the year. Vialb does not have this yet, unless you run your own copy.",
      },
      {
        title: "Ready connections",
        body: "Shopify, Canva and HubSpot, and apps for iPhone and Android. Vialb has a REST API and nothing ready-made.",
      },
      {
        title: "Large companies",
        body: "Enterprise adds single sign-on, webhooks and priority support.",
      },
      {
        title: "A familiar address",
        body: "People have seen bit.ly for years. A newer address has to earn that trust.",
      },
    ],
    moving: {
      intro: "Links come over as a list. Their clicks stay with Bitly.",
      steps: importSteps({
        title: "Get your links out of Bitly",
        body: "Export them as a CSV file if your plan offers it. A spreadsheet with one address per row works just as well.",
      }),
    },
    questions: [
      {
        question: "What happens to my bit.ly links?",
        answer:
          "They stay with Bitly and keep working under its rules. Do not close that account while printed codes still point there.",
      },
      SAME_NAMES,
      {
        question: "Is there a limit here as well?",
        answer:
          "There is no monthly limit. To keep spam out, one account can make 60 links an hour, and an import may bring up to 1,000 at once.",
      },
    ],
  },
  tinyurl: {
    verdict:
      "TinyURL makes links that never expire without an account. Vialb lets you change them and see the clicks.",
    lead: "TinyURL is the quickest way to a link that just stays. What it keeps for paying customers is changing the link later and seeing who opened it.",
    pickUs: [
      "You want to change where a link goes, without paying.",
      "You want to know how many people clicked, and from where.",
      "You want a password or an end date on a link.",
      "You want a bio page in the same place.",
    ],
    pickThem: [
      "You want a link that never expires and no account at all.",
      "You need very large numbers of links on your own domain.",
    ],
    better: [
      {
        title: "Forever, without an account",
        body: "TinyURL says its free links never expire, and you need no account to make one. Here, links made without an account have an end date.",
      },
      {
        title: "Your own domain",
        body: "Available in its paid plans. Vialb does not have this yet, unless you run your own copy.",
      },
      {
        title: "Very large numbers",
        body: "There is a plan made for creating links in bulk. Vialb takes 1,000 rows per file.",
      },
      {
        title: "A familiar address",
        body: "Almost everybody has opened a tinyurl.com link before. A newer address has to earn that trust.",
      },
    ],
    moving: {
      intro: "Make a list of the links you still use, and leave the rest where they are.",
      steps: importSteps({
        title: "List your links",
        body: "Put the long addresses in a spreadsheet, one per row, with the name you want next to each. Save it as CSV.",
      }),
    },
    questions: [
      {
        question: "What happens to my tinyurl.com links?",
        answer:
          "They stay with TinyURL and keep working. Nothing changes until you replace them somewhere yourself.",
      },
      SAME_NAMES,
      {
        question: "Why are there no TinyURL prices here?",
        answer: "The pages we read describe what each plan includes but name no price, so we do not either.",
      },
    ],
  },
  "short-io": {
    verdict:
      "Short.io connects your own domains for free. Vialb has passwords, end dates and teams for free.",
    lead: "Short.io is made for links on your own domain, and gives you five domains for free. Passwords, end dates and a second person cost money there.",
    pickUs: [
      "You want passwords and end dates without paying.",
      "More than one person works on the links.",
      "You do not want to run into a total of 1,000 links.",
      "You want a bio page in the same place.",
    ],
    pickThem: [
      "Your links have to be on your own domain today.",
      "You need a written promise about uptime.",
      "You want ready connections to Zapier or Slack.",
    ],
    better: [
      {
        title: "Your own domain",
        body: "Five domains on the free plan. Vialb does not have this yet, unless you run your own copy.",
      },
      {
        title: "Promised uptime",
        body: "99.9 percent from Team, $48 a month. Vialb promises nothing of the kind.",
      },
      {
        title: "Connections",
        body: "Its pricing page lists Zapier, Slack, browser extensions and phone apps. Vialb has a REST API and nothing ready-made.",
      },
      {
        title: "Large companies",
        body: "Enterprise, $148 a month, adds single sign-on and a raw export of every click.",
      },
    ],
    moving: {
      intro: "Links come over as a list. Their clicks stay with Short.io.",
      steps: importSteps({
        title: "Get your links out of Short.io",
        body: "Export them as a CSV file if your plan offers it. A spreadsheet with one address per row works just as well.",
      }),
    },
    questions: [
      {
        question: "Can I bring my domain with me?",
        answer:
          "Not to this site, not yet. If the domain matters to you, stay with Short.io or run your own copy of Vialb on that domain.",
      },
      SAME_NAMES,
      {
        question: "Which prices are these?",
        answer:
          "The monthly figures on its pricing page. The page does not say whether they assume paying by the year.",
      },
    ],
  },
  dub: {
    verdict:
      "Dub is for marketing teams and partner programmes. Vialb has no monthly limit and includes a bio page.",
    lead: "Dub is the most modern of the paid tools, and its code is open as well. Its free plan holds 25 new links a month and shows 30 days of clicks.",
    pickUs: [
      "You make more than 25 links a month.",
      "You want to look back further than 30 days.",
      "You want passwords, end dates and links by device or country without paying.",
      "You want a bio page in the same place.",
    ],
    pickThem: [
      "Your links have to be on your own domain today.",
      "You run a partner or referral programme.",
      "Your systems need to be told about every click as it happens.",
    ],
    better: [
      {
        title: "Your own domain",
        body: "Three domains on the free plan. Vialb does not have this yet, unless you run your own copy.",
      },
      {
        title: "Partner programmes",
        body: "Dub Partners is a product of its own for referrals and payouts. Vialb has nothing like it.",
      },
      {
        title: "Messages to your systems",
        body: "Webhooks for events from Business, $90 a month. In Vialb you ask the API, it does not call you.",
      },
      {
        title: "Large companies",
        body: "Enterprise adds single sign-on, audit logs and a support promise.",
      },
    ],
    moving: {
      intro: "Links come over as a list. Their clicks stay with Dub.",
      steps: importSteps({
        title: "Get your links out of Dub",
        body: "Export them as a CSV file if your plan offers it. A spreadsheet with one address per row works just as well.",
      }),
    },
    questions: [
      {
        question: "Is Dub open source too?",
        answer:
          "Yes. Its repository says the core is under AGPLv3 and a small part under a commercial licence, and that you can host it yourself. Vialb is under the MIT licence, all of it.",
      },
      SAME_NAMES,
      {
        question: "Does Vialb have A/B tests and conversions?",
        answer:
          "Yes, both, at no cost. Split the visitors of a link between several pages, and count what they do after the click.",
      },
    ],
  },
  rebrandly: {
    verdict: "Rebrandly is about links on your brand's domain. Vialb has no monthly limit and no watermark.",
    lead: "Rebrandly is made for brands with a domain of their own, and the free plan includes one. It stops at ten links a month, and its QR codes carry a watermark.",
    pickUs: [
      "You make more than ten links or QR codes a month.",
      "You want QR codes without a watermark.",
      "You want to change where a link goes without paying.",
      "You want passwords and end dates without paying.",
    ],
    pickThem: [
      "Your links have to be on your own domain today.",
      "Your company asks for SOC 2 or HIPAA papers.",
    ],
    better: [
      {
        title: "Your own domain",
        body: "One domain on the free plan. Vialb does not have this yet, unless you run your own copy.",
      },
      {
        title: "Papers for large companies",
        body: "Enterprise lists SOC 2 Type II, HIPAA, single sign-on and 99.99 percent uptime. Vialb has none of these.",
      },
    ],
    moving: {
      intro: "Links come over as a list. Their clicks stay with Rebrandly.",
      steps: importSteps({
        title: "Get your links out of Rebrandly",
        body: "Export them as a CSV file if your plan offers it. A spreadsheet with one address per row works just as well.",
      }),
    },
    questions: [
      {
        question: "Can I bring my domain with me?",
        answer:
          "Not to this site, not yet. If the domain matters to you, stay with Rebrandly or run your own copy of Vialb on that domain.",
      },
      SAME_NAMES,
      {
        question: "Why do some Rebrandly rows name a plan but no price?",
        answer:
          "Its pricing page shows several figures per plan without saying which one is paid monthly. We would rather leave it out than guess.",
      },
    ],
  },
};
