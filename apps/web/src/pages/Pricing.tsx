import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    detail: "3 minutes / month",
    items: ["Watermarked exports", "1 language per upload", "Email sign-in"]
  },
  {
    id: "creator",
    name: "Creator",
    price: "Usage",
    detail: "120 minutes / month",
    items: ["Lip-sync + voice clone", "Script editor", "Glossaries & webhooks", "4 languages per upload"]
  },
  {
    id: "team",
    name: "Team",
    price: "Invoice",
    detail: "600 minutes / month",
    items: ["SSO-ready workspace", "Shared brand glossaries", "Priority queue", "8 languages per upload"]
  }
];

export function PricingPage() {
  const [yearly] = useState(false);
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
      <p className="section-title">Pricing</p>
      <h1 className="font-display mt-3 text-4xl font-extrabold tracking-tight text-text">Simple plans for global teams</h1>
      <p className="mt-3 max-w-2xl text-text-muted">
        Start on Free, then pay for minutes when quality, lip-sync, and review workflows matter. Live-call captions are a separate SKU.
      </p>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <Card key={plan.id} className={plan.id === "creator" ? "border-brand-500" : ""}>
            <p className="text-sm font-medium text-brand-700 dark:text-brand-300">{plan.name}</p>
            <p className="mt-2 font-display text-3xl font-extrabold text-text">{plan.price}</p>
            <p className="mt-1 text-sm text-text-muted">{plan.detail}{yearly ? "" : ""}</p>
            <ul className="mt-4 space-y-2 text-sm text-text">
              {plan.items.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
            <Link to="/register" className="mt-6 block">
              <Button className="w-full">Get started</Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
