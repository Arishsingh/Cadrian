import type { Opportunity } from "./analyse";
import type { Area, Overview, Pitch, PlanCompany, Step } from "./chatTypes";
import { ideasFor, KINDS, type Company } from "./companies";

/** title, what it does, why it could fit, human check, percent AI could take on, effort (1 low, 2 medium, 3 high) */
type Idea = [string, string, string, string, number, 1 | 2 | 3];

/** Written by hand for each type of business. Used when the AI can't answer. The first match wins. */
const IDEAS: { kind: "finance" | "software"; match: RegExp; ideas: Idea[] }[] = [
  { kind: "finance", match: /mortgage|home loan/i, ideas: [
    ["Loan file checker", "Read each loan file and list missing or expired documents", "Mortgage files often go back and forth because a document is missing", "Loan processor confirms the list before asking the borrower", 65, 2],
    ["Borrower update assistant", "Draft status updates for borrowers and brokers from the loan stage", "Borrowers often call to ask where their loan is", "Staff approve messages about problems or delays", 60, 1],
    ["Income document reader", "Pull income and employer details from payslips and tax forms", "Teams usually copy these numbers by hand", "Underwriter checks every number used in the decision", 60, 2],
    ["Guideline search", "Answer staff questions about lending rules with a link to the exact page", "Lending rules are usually long and change often", "Underwriter confirms the rule applies", 50, 2],
    ["Closing checklist", "Track closing steps and remind each person about their next task", "Closings usually need several companies to finish on time", "Closing team handles late or disputed items", 50, 2],
  ] },
  { kind: "finance", match: /insur|assurance|versicherung/i, ideas: [
    ["Claim intake assistant", "Read new claims, sort them by type and list missing evidence", "Claims often arrive incomplete and in many formats", "Claims handler makes every claim decision", 55, 2],
    ["Policy question helper", "Find the answer in the policy wording and show the exact clause", "Staff and customers often ask what is covered", "Agent confirms before telling the customer", 50, 2],
    ["Renewal reminder", "Send renewal messages and collect changed details", "Renewals usually repeat the same steps each year", "Agent handles price questions and changes", 65, 1],
    ["Broker email sorter", "Sort broker emails and send each one to the right team", "Brokers often send many requests to shared inboxes", "Staff check urgent and unclear emails", 60, 1],
    ["Claim file summary", "Turn a long claim file into a one-page timeline", "Handlers usually read many pages before a decision", "Handler checks the summary against the file", 55, 2],
  ] },
  { kind: "finance", match: /payment|fintech|financial technology|money transfer|lending|loan/i, ideas: [
    ["Merchant signup checker", "Read signup documents and list what is missing", "New business customers usually have to send many documents", "Compliance team approves every account", 60, 2],
    ["Dispute evidence builder", "Collect order and delivery records into a dispute response", "Payment disputes often have short deadlines", "Staff review before it is sent", 60, 2],
    ["Failed payment helper", "Explain why a payment failed and suggest the next step", "Failed payments often cause support tickets", "Support handles blocked accounts and refunds", 55, 1],
    ["Alert summary", "Put the facts behind each fraud alert on one page", "Fraud teams often look at several systems for one alert", "Analyst makes every fraud decision", 45, 3],
    ["Rule change tracker", "Summarise new payment rules and list the teams affected", "Payment companies usually follow rules in several countries", "Legal team confirms what must change", 40, 2],
  ] },
  { kind: "finance", match: /asset manage|invest|wealth|private equity|hedge fund|venture|\bfunds?\b|capital/i, ideas: [
    ["Investor report drafter", "Draft regular client reports from approved numbers", "Client reports usually follow the same format each quarter", "Portfolio team checks every number and comment", 60, 2],
    ["Questionnaire assistant", "Draft answers to investor questionnaires from past answers", "Large investors often send long, similar questionnaires", "Investor relations approves each answer", 65, 2],
    ["Research summary", "Summarise filings and research with links to the source", "Analysts usually read far more than they can use", "Analyst checks the source before using it", 55, 1],
    ["Client signup helper", "Check new client documents and list what is missing", "New accounts often wait for one missing form", "Compliance approves every client", 55, 2],
    ["Meeting brief", "Prepare a short brief from client notes before each meeting", "Advisers often look in several places before a call", "Adviser checks it before the meeting", 60, 1],
  ] },
  { kind: "finance", match: /broker|trading|exchange|\bmarkets\b|securities/i, ideas: [
    ["Client signup checker", "Check identity documents and list what is missing", "Trading accounts usually need several checks before opening", "Compliance approves every account", 55, 2],
    ["Trade query helper", "Collect the records needed to answer a client's trade question", "Trade questions often need data from several systems", "Operations confirms the answer", 50, 2],
    ["Mismatch finder", "Compare trade records and group the differences by cause", "Teams often compare records by hand each day", "Operations fixes and signs off each difference", 55, 3],
    ["Marketing rule checker", "Flag risky claims in adverts before they go live", "Financial adverts usually have strict rules", "Compliance approves every advert", 45, 2],
    ["Rule change tracker", "Summarise new market rules and list the teams affected", "Market rules often change in many countries", "Legal team confirms what must change", 40, 2],
  ] },
  { kind: "finance", match: /bank|credit (institution|union)|sparkasse/i, ideas: [
    ["Account opening checker", "Read new customer documents and list what is missing", "Account opening often stops because of missing papers", "Bank staff approve every account", 60, 2],
    ["Branch policy search", "Answer staff questions from bank policies and show the source", "Branch staff often call head office for policy answers", "Staff confirm unusual cases with head office", 50, 2],
    ["Complaint sorter", "Sort complaints by topic and draft a first reply", "Banks usually have deadlines for answering complaints", "Complaints team approves every reply", 55, 2],
    ["Credit file summary", "Put a business loan file into a short, sourced summary", "Business loan files are often long and slow to read", "Credit officer makes the decision", 45, 3],
    ["Alert case notes", "Collect facts and draft case notes for money laundering alerts", "Alert reviews usually need a lot of writing", "Investigator makes every decision", 45, 3],
  ] },
  { kind: "software", match: /security|antivirus|cyber|password|backup/i, ideas: [
    ["Ticket sorter", "Sort support tickets by product, urgency and known fixes", "Security products often bring many similar questions", "Support engineer handles possible attacks", 60, 1],
    ["Incident report drafter", "Turn incident notes into a clear customer report", "Customers usually want a written report quickly", "Security lead approves every report", 50, 2],
    ["Security form assistant", "Draft answers to customer security questionnaires", "Large buyers often send long security questionnaires", "Security team approves each answer", 65, 2],
    ["Threat news brief", "Summarise new threats and match them to products", "Researchers usually follow many sources each day", "Researcher confirms before anything is published", 50, 2],
    ["Renewal risk finder", "List customers with open problems before their renewal", "Renewals often depend on support history", "Account manager decides what to do", 50, 2],
  ] },
  { kind: "software", match: /consult|outsourc|IT services|managed services|services company|custom software|integrator|software development|e-?commerce development/i, ideas: [
    ["Proposal drafter", "Draft proposals from past projects and the client's request", "Service companies often write similar proposals again", "Sales lead checks scope and price", 60, 2],
    ["Requirements interviewer", "Interview the client's staff and draft clear requirements", "Projects often go wrong when requirements are missing", "Analyst confirms them with the client", 45, 3],
    ["Skill matcher", "Suggest available people for each project from their skills", "Staffing usually depends on spreadsheets and memory", "Delivery manager chooses the team", 50, 2],
    ["Project status report", "Draft weekly client reports from tickets and time sheets", "Project managers usually write these by hand", "Project manager edits before sending", 65, 1],
    ["Past project search", "Find similar past work, code and lessons", "Useful work is often hard to find in old projects", "Engineer checks it can be reused", 50, 2],
  ] },
  { kind: "software", match: /accounting|procurement|\btax\b|ERP|invoice|spend|payroll|business software|enterprise/i, ideas: [
    ["Setup data checker", "Check customer data for mistakes before it is moved in", "Moving to a new business system often fails on messy data", "Setup consultant approves the final data", 55, 2],
    ["Support answer helper", "Draft replies from help pages and past tickets", "Business software often brings many how-to questions", "Support agent approves each reply", 60, 1],
    ["Rule change tracker", "Summarise tax and reporting changes that affect the product", "Business software usually has to follow changing rules", "Product expert confirms each change", 45, 2],
    ["Tender response drafter", "Draft answers to customer tenders from approved text", "Large customers often buy through long tenders", "Sales team approves every answer", 60, 2],
    ["Feedback grouper", "Group customer requests and link them to the original messages", "Requests often sit in tickets, calls and emails", "Product manager decides what to build", 60, 1],
  ] },
  { kind: "software", match: /analytic|data|\bAI\b|artificial intelligence|machine learning|cloud|map|geospatial/i, ideas: [
    ["Technical ticket helper", "Suggest fixes from documents, past tickets and logs", "Technical products often bring complex support tickets", "Engineer confirms before the customer changes anything", 45, 2],
    ["Usage change alert", "Explain sudden changes in a customer's use of the product", "Changes in use often come before a cancellation", "Account manager decides what to do", 50, 2],
    ["Security form assistant", "Draft answers to customer security and privacy questions", "Data companies usually get many of these from buyers", "Security team approves each answer", 65, 2],
    ["Help page updater", "Find help pages that no longer match the product", "Help pages often fall behind new releases", "Product team approves each change", 55, 2],
    ["Onboarding planner", "Draft a setup plan from the customer's goals and systems", "Setup often needs several teams and handoffs", "Onboarding manager agrees it with the customer", 50, 1],
  ] },
  { kind: "software", match: /software|technolog|platform|SaaS|app\b|online|internet|IT\b/i, ideas: [
    ["Escalation helper", "Collect case history and missing details before a ticket goes to engineering", "Tickets often come back because information is missing", "Support lead decides what is escalated", 55, 2],
    ["Onboarding tracker", "List what each new customer still has to do and remind them", "New customers often wait on several teams", "Onboarding manager handles delays", 60, 1],
    ["Renewal brief", "Put support history and product use on one page before a renewal", "Account teams usually collect this by hand", "Account manager checks it before the call", 60, 1],
    ["Feedback grouper", "Group customer requests and link them to the original messages", "Requests often sit in tickets, calls and emails", "Product manager decides what to build", 60, 1],
    ["Release note drafter", "Draft release notes from finished work items", "Release notes are often written in a rush", "Product team approves the final text", 65, 1],
  ] },
  { kind: "finance", match: /financ/i, ideas: [
    ["Client document checker", "Read client documents and list what is missing", "Financial teams often chase missing papers", "Staff approve each client file", 60, 2],
    ["Policy search", "Answer staff questions from company policies and show the source", "Policies are often long and hard to search", "Compliance confirms unusual cases", 50, 2],
    ["Client email sorter", "Sort client emails and draft replies to simple ones", "Shared inboxes often fill up with similar questions", "Staff approve each reply", 55, 1],
    ["Monthly report drafter", "Draft regular reports from approved numbers", "Monthly reports usually follow the same format", "Finance team checks every number", 60, 1],
    ["Rule change tracker", "Summarise new rules and list the teams affected", "Financial companies usually follow many rules", "Legal team confirms what must change", 40, 2],
  ] },
];

/** Ideas for one company when the AI can't answer. Local businesses use the common tasks for their type. */
export function writtenIdeas({ name, kind, type, about = "" }: Pick<Company, "name" | "kind" | "type" | "about">): Opportunity[] {
  if (kind !== "finance" && kind !== "software") return ideasFor(kind).map((o) => ({ ...o, source: `${KINDS[kind].label} businesses often spend time on this` }));
  // What the company does says more than its industry, so that is checked first.
  const mine = IDEAS.filter((i) => i.kind === kind);
  const found = [`${about} ${name}`, type].flatMap((text) => mine.find((i) => i.match.test(text)) ?? [])[0] ?? mine[mine.length - 1];
  return found.ideas.map(([title, solution, source, humanCheck, automation, effort]) => ({ title, solution, source, humanCheck, automation, effort, hours: null }));
}

/** The usual way to bring AI into a company, using the plan's own ideas. */
export function writtenSteps(items: Opportunity[]): Step[] {
  const [first, second] = items.map((o) => o.title.toLowerCase());
  return [
    { title: "Learn how the work happens", detail: `Interview the people who do the work today, starting with the tasks behind the ${first}${second ? ` and the ${second}` : ""}. Write down each step, handoff and exception before choosing a tool.` },
    { title: "Connect systems safely", detail: `Give AI read-only access to the few systems the first tool needs${items[0].worksWith ? `, such as ${items[0].worksWith.toLowerCase()}` : ""}. Agree with the security team what it may see and what stays private.` },
    { title: "Try one tool with one team", detail: `Start with the ${first}, because it takes over the most work for the least effort to build. Let a small team use it beside their normal way of working. A person still does this: ${items[0].humanCheck.charAt(0).toLowerCase()}${items[0].humanCheck.slice(1)}.` },
    { title: "Measure, then grow", detail: `Compare the time and mistakes before and after the trial. If it helps, bring it to more teams${second ? ` and build the ${second} next` : ""}.` },
  ];
}

export const pitchBody = (name: string, ...parts: string[]) => [`Hello ${name} team,`, ...parts].join("\n\n");

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const CUSTOMERS: Record<Company["kind"], string> = {
  health: "Patients", hotel: "Guests and business travellers", food: "Diners", legal: "People and companies that need legal help", property: "Buyers, sellers and tenants",
  finance: "People and businesses that need financial services", education: "Students and their families", shop: "Shoppers", software: "Businesses that use its software or IT services", office: "Its clients",
};

/** Simple text for the parts around the tools, used when the AI didn't write them. */
export function writtenParts({ name, kind, type, about, place, employees }: PlanCompany, items: Opportunity[]): { overview: Overview; areas: Area[]; pitch: Pitch } {
  const [first] = items;
  const end = (text: string) => `${text.replace(/[.\s]+$/, "")}.`;
  const facts = [place && `It is based in ${place}`, employees && `has about ${employees.toLocaleString("en-US")} people`].filter(Boolean).join(" and ");
  return {
    overview: { summary: [end(about ?? KINDS[kind].does), facts && end(facts.charAt(0).toUpperCase() + facts.slice(1))].filter(Boolean).join(" "), customers: CUSTOMERS[kind] },
    areas: items.slice(0, 3).map((o) => ({ name: o.title, today: end(o.source), withAI: end(o.solution) })),
    pitch: {
      subject: `An idea for ${name}: ${lower(first.title)}`,
      body: pitchBody(
        name,
        `We have been looking at how AI could help companies like yours (${lower(type)}). ${end(first.source)}`,
        `We could build a ${lower(first.title)} for your staff. It would ${lower(end(first.solution))} Your people stay in control: ${lower(end(first.humanCheck))}`,
        "Could we have a 20-minute call to look at one process together?",
      ),
    },
  };
}
