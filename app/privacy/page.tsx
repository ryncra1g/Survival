import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 space-y-4 leading-relaxed">
      <h1 className="text-2xl font-bold">Privacy policy</h1>
      <p className="text-sm text-muted">Template — have counsel review before launch.</p>
      <h2 className="text-lg font-semibold">What we collect</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Your email address, if you choose to give it, and when you consented and confirmed it.</li>
        <li>Clicks on Buy links: which item, and your account if you are signed in, so we know which recommendations help.</li>
        <li>Your questionnaire answers: ZIP code, household size and ages, pets, home features, heat and water, vehicles and bike, how you would leave (by car or not, a ride or transit, how far, and the kind of place), and yes/no answers about prescriptions, powered medical devices and limited mobility. We never ask for diagnoses, ID numbers, or a street address to build your plan.</li>
        <li>What you do on your plan: the land add-on and your confirmation, what you already own and how much, your spending level, the water filter and space settings, which list you view (3 days, 2 weeks or Go further), and your checklist check-offs.</li>
        <li>What you type into the communications plan on your plan: contact names and phone numbers, meeting places and school or daycare pickup. It is stored here, encrypted with your plan, and deleted with the plan after 30 days if you don&apos;t confirm an email, or when you delete your account. It is printed on the PDF and fridge sheet you download, and never put in an email, sent to an AI model or used for marketing.</li>
        <li>If you answer yes to the prescription, powered medical device or mobility questions, we ask for your consent first. Those answers are used only to build your plan. They are encrypted, never sold, never shared for advertising, never used to choose marketing emails and never sent to an AI model.</li>
        <li>Email delivery events (delivered, opened, bounced, marked as spam) so we can measure whether plans arrive.</li>
        <li>Your IP address, used briefly to limit abuse. We don&apos;t keep it with your plan.</li>
      </ul>
      <h2 className="text-lg font-semibold">How we protect it</h2>
      <p>Answers and plans are encrypted in our database with AES-256-GCM, on top of our provider&apos;s encryption at rest. Answers never appear in web addresses. Only our servers can read the database.</p>
      <h2 className="text-lg font-semibold">Addresses</h2>
      <p>We never ask for a street address to build your plan. The optional printable page for places you could go lets you type an address to print. It stays in your browser and is not sent to us. The meeting places you type into the communications plan are saved with your plan, as described above. If you tap a map link, the address you typed is sent to Google Maps.</p>
      <h2 className="text-lg font-semibold">Cookies and storage on your device</h2>
      <p>We use one cookie to keep your plan open in this browser. It lasts 30 days and holds a random id, signed by us. We don&apos;t use advertising or analytics cookies. Your unfinished answers and checklist check-offs are also kept in this browser&apos;s storage; clearing site data removes them.</p>
      <h2 className="text-lg font-semibold">How we use it</h2>
      <p>Email is optional. If you give it, we use it to send your plan. If you check the reminders box and confirm your email, we send a few follow-ups in your first month and seasonal checks for your area. If you give your email but don&apos;t confirm it, we send one reminder. We don&apos;t sell your data. When an AI model helps word your plan, it receives a short description of your home and area, never your email, ZIP code or health answers, and it is never allowed to set quantities.</p>
      <h2 className="text-lg font-semibold">Who helps us run this</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Our hosting and database provider (Supabase).</li>
        <li>Email delivery (Resend).</li>
        <li>An AI model to word your plan (Anthropic), as described above.</li>
        <li>A spam check on the email form (Cloudflare Turnstile), which may set its own cookie.</li>
        <li>The stores you go to through Buy links. Their own privacy policies apply once you leave {BRAND.name}.</li>
      </ul>
      <h2 className="text-lg font-semibold">How long we keep it</h2>
      <p>If you don&apos;t confirm an email, we delete your plan 30 days after you last used it. If you confirm one, we keep your plan until you delete it. You can delete everything from My plan. Email delivery records are kept 12 months.</p>
      <h2 className="text-lg font-semibold">Your choices</h2>
      <p>Unsubscribe from any email in one click. If you gave your email and confirmed it, sign in at <a href="/account" className="underline">My plan</a> to export your data as JSON or delete it permanently (GDPR/CCPA). If you didn&apos;t, there is nothing to export: your plan is deleted automatically after 30 days.</p>
      <h2 className="text-lg font-semibold">Contact</h2>
      <p>Write to the mailing address in the footer of any {BRAND.name} email.</p>
    </div>
  );
}
