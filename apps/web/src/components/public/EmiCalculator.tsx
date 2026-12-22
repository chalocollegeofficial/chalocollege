"use client";

import { useState } from "react";

export function EmiCalculator() {
  const [amount, setAmount] = useState(500000);
  const [rate, setRate] = useState(10);
  const [years, setYears] = useState(5);
  const monthly = rate / 1200;
  const count = years * 12;
  const emi = monthly
    ? (amount * monthly * (1 + monthly) ** count) / ((1 + monthly) ** count - 1)
    : amount / count;
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number.isFinite(value) ? value : 0);
  return (
    <section className="calculator panel">
      <div>
        <h2>Plan an estimated monthly repayment</h2>
        <label>
          Loan amount (₹)
          <input
            type="number"
            value={amount}
            min={1000}
            max={100000000}
            onChange={(event) =>
              setAmount(Math.min(100000000, Math.max(1000, Number(event.target.value))))
            }
          />
        </label>
        <label>
          Annual interest (%)
          <input
            type="number"
            value={rate}
            min={0}
            max={40}
            step={0.1}
            onChange={(event) =>
              setRate(Math.min(40, Math.max(0, Number(event.target.value))))
            }
          />
        </label>
        <label>
          Repayment period (years)
          <input
            type="number"
            value={years}
            min={1}
            max={30}
            onChange={(event) =>
              setYears(Math.min(30, Math.max(1, Number(event.target.value))))
            }
          />
        </label>
      </div>
      <div className="calculator-result">
        <span>Estimated monthly EMI</span>
        <strong>{money(emi)}</strong>
        <dl>
          <div>
            <dt>Total repayment</dt>
            <dd>{money(emi * count)}</dd>
          </div>
          <div>
            <dt>Estimated interest</dt>
            <dd>{money(emi * count - amount)}</dd>
          </div>
        </dl>
        <p>
          This estimate excludes moratorium interest, processing charges,
          insurance, and lender-specific terms. Confirm the full repayment
          schedule with the lender.
        </p>
      </div>
    </section>
  );
}
